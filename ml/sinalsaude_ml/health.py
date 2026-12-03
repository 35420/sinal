"""EXPERIMENTO: reconhecer os sinais de saúde da V-LIBRASIL (117 sinais).

Não mexe no modelo do app (public/models). Tudo sai em ml/artifacts/health/, que
fica fora do git, e o modelo NÃO vai para o app até os autores da V-LIBRASIL
autorizarem.

Cada sinal tem só 3 vídeos na V-LIBRASIL (um por pessoa) e, em 87 deles, mais um
do dicionário do INES (quarta pessoa). Avaliação honesta: uma rodada por pessoa;
em cada uma o modelo treina com as outras e é testado com ela, que ele nunca viu.
Além do acerto direto (top-1), mede se o sinal certo está entre as 3 e as 5
primeiras opções: com poucos exemplos, o app poderia mostrar 3 sugestões para a
pessoa confirmar, em vez de "adivinhar" uma só.

    ml/.venv/Scripts/python -m sinalsaude_ml.health
"""

from __future__ import annotations

import json
import random
import sys
import time
from pathlib import Path

import numpy as np

from .dataset import NONE_LABEL, _aspect, _rest_segment
from .landmarks import to_frames
from .preprocess import FEATURES, FRAMES, PREPROCESS_VERSION, preprocess_sequence
from .train import MODELS, SEED, choose_threshold, predict, train_model
from .ines import OUT as INES_OUT
from .vlibrasil import OUT, wanted_signs

ROOT = Path(__file__).resolve().parents[2]
ARTIFACTS = ROOT / "ml" / "artifacts" / "health"
CACHE = OUT.parent / f"vlibrasil-features-v{PREPROCESS_VERSION}.npz"
# Poucos exemplos por sinal: mais épocas (cada época é bem curta).
EPOCHS = 300


def labels() -> list[str]:
    return [*wanted_signs(), NONE_LABEL]


def build(force: bool = False, seed: int = SEED) -> dict[str, np.ndarray]:
    """X (N, 40, FEATURES), y (N,), signer (N,), video (N,). Guarda em cache."""
    if CACHE.exists() and not force:
        cached = np.load(CACHE, allow_pickle=False)
        return {k: cached[k] for k in cached.files}
    names = labels()
    rng = random.Random(seed)
    xs, ys, signers, videos, rests = [], [], [], [], []
    # V-LIBRASIL (3 pessoas) + INES como quarta pessoa nos sinais com o mesmo nome.
    files = sorted(OUT.glob("*.npz")) + sorted(INES_OUT.glob("*.npz"))
    if not files:
        raise FileNotFoundError(f"nenhum .npz em {OUT}; rode `python -m sinalsaude_ml.vlibrasil` antes")
    for path in files:
        data = np.load(path, allow_pickle=False)
        sign = str(data["sign"])
        if sign not in names:
            continue
        frames = to_frames(data)
        sample = preprocess_sequence(frames, _aspect(data))
        if sample is None:
            continue
        xs.append(sample)
        ys.append(names.index(sign))
        signers.append(str(data["signer"]))
        videos.append(path.stem)
        rest = preprocess_sequence(_rest_segment(frames, rng), _aspect(data))
        if rest is not None:
            rests.append((np.asarray(rest, dtype=np.float32), str(data["signer"]), path.stem))
    # "Nenhum sinal": cerca de 3 vezes o tamanho médio de uma classe.
    rng.shuffle(rests)
    for rest, signer, video in rests[: round(3 * len(xs) / (len(names) - 1))]:
        xs.append(rest)
        ys.append(names.index(NONE_LABEL))
        signers.append(signer)
        videos.append(f"{video}#parado")
    out = {
        "X": np.asarray(xs, dtype=np.float32),
        "y": np.asarray(ys, dtype=np.int64),
        "signer": np.asarray(signers),
        "video": np.asarray(videos),
    }
    assert out["X"].shape[1:] == (FRAMES, FEATURES)
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(CACHE, **out)
    return out


def top_k(probs: np.ndarray, y: np.ndarray, k: int) -> float:
    best = np.argsort(-probs, axis=1)[:, :k]
    return float((best == y[:, None]).any(axis=1).mean())


def evaluate(kind: str, data: dict, epochs: int = EPOCHS) -> dict:
    names = labels()
    X, y, signers = data["X"], data["y"], data["signer"]
    probs = np.zeros((len(y), len(names)), dtype=np.float32)
    folds = []
    for fold, person in enumerate(sorted(set(signers))):
        test = signers == person
        started = time.perf_counter()
        model = train_model(kind, X[~test], y[~test], epochs=epochs, seed=SEED + fold, classes=len(names))
        probs[test] = predict(model, X[test])
        acc = float((probs[test].argmax(1) == y[test]).mean())
        folds.append({"test_person": str(person), "top1": round(acc, 4),
                      "seconds": round(time.perf_counter() - started, 1)})
        print(f"  {kind}: teste com {person} → top-1 {acc:.3f}", flush=True)
    signs = y != names.index(NONE_LABEL)
    pred = probs.argmax(1)
    per_sign = {}
    for i, name in enumerate(names[:-1]):
        mask = y == i
        if mask.any():
            per_sign[name] = round(float((pred[mask] == i).mean()), 3)
    return {
        "model": kind,
        "top1_signs": round(float((pred[signs] == y[signs]).mean()), 4),
        "top3_signs": round(top_k(probs[signs], y[signs], 3), 4),
        "top5_signs": round(top_k(probs[signs], y[signs], 5), 4),
        "none_recall": round(float((pred[~signs] == y[~signs]).mean()), 4) if (~signs).any() else None,
        "folds": folds,
        "per_sign_top1": per_sign,
        "threshold": choose_threshold(probs, y),
    }


def main(epochs: int = EPOCHS) -> dict:
    sys.stdout.reconfigure(encoding="utf-8")  # console do Windows: acentos e setas
    data = build()
    people = sorted({str(p) for p in data["signer"]})
    print(f"{len(data['y'])} amostras, {len(labels())} classes, pessoas: {people}", flush=True)
    results = {kind: evaluate(kind, data, epochs) for kind in MODELS}
    best = max(results.values(), key=lambda r: r["top1_signs"])["model"]
    report = {
        "experimental": True,
        "dataset": "V-LIBRASIL (UFPE) + dicionário do INES, sinais de saúde; uso só local até autorização",
        "labels": labels(),
        "samples": int(len(data["y"])),
        "people": people,
        "evaluation": "uma rodada por pessoa: treina com as outras, testa com ela (nunca vista)",
        "best_model": best,
        "results": results,
    }
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    (ARTIFACTS / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    for kind, r in results.items():
        print(f"{kind}: top-1 {r['top1_signs']:.1%} · top-3 {r['top3_signs']:.1%} · top-5 {r['top5_signs']:.1%}")
    return report


if __name__ == "__main__":
    main()
