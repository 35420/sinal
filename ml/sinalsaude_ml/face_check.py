"""Vale a pena o rosto? Compara o pré-processamento 1 (corpo + mãos) com o 2 (+ rosto).

Só com a MINDS-Libras (12 pessoas, 20 sinais): validação cruzada por pessoa (4
rodadas; quem está no teste nunca aparece no treino), Transformer, as MESMAS
sementes nas duas versões. `--espelho` testa também a mão espelhada no treino. Mede tudo e, separado, os "sinais do rosto":
sinais em que a ponta do indicador passa boa parte do tempo perto do rosto (medido
nos próprios dados, não escolhido à mão).

    ml/.venv/Scripts/python -m sinalsaude_ml.face_check --version 1
    ml/.venv/Scripts/python -m sinalsaude_ml.face_check --version 2
    ml/.venv/Scripts/python -m sinalsaude_ml.face_check --version 2 --espelho 0.15 --marca -e15
    ml/.venv/Scripts/python -m sinalsaude_ml.face_check --resumo --comparar "" -e15
"""

from __future__ import annotations

import argparse
import json
import sys
import time

import numpy as np
import torch

from .dataset import LABELS, NONE_LABEL, build
from .train import ARTIFACTS, SEED, person_folds, predict, train_model

KIND = "transformer"
EPOCHS = 80
NEAR_FACE = 1.0  # ponta do indicador a menos de 1 "largura do rosto" do nariz
FACE_SIGN = 0.25  # sinal do rosto: perto do rosto em pelo menos 25% do tempo


def run(version: int, mirror_rate: float, tag: str) -> None:
    data = build(version=version)
    X, y, signers = data["X"], data["y"], data["signer"]
    pred = np.zeros(len(y), dtype=np.int64)
    for fold, test_people in enumerate(person_folds(signers)):
        test = np.isin(signers, test_people)
        started = time.perf_counter()
        model = train_model(KIND, X[~test], y[~test], epochs=EPOCHS, seed=SEED + fold, mirror_rate=mirror_rate)
        pred[test] = predict(model, X[test]).argmax(1)
        acc = float((pred[test] == y[test]).mean())
        print(f"v{version}{tag} rodada {fold + 1} {test_people}: {acc:.1%} ({time.perf_counter() - started:.0f} s)", flush=True)
    out = {"version": version, "mirror_rate": mirror_rate, "y": y.tolist(), "pred": pred.tolist(), "signer": signers.astype(str).tolist()}
    (ARTIFACTS / f"face-check-v{version}{tag}.json").write_text(json.dumps(out), encoding="utf-8")
    print(f"v{version}{tag}: {float((pred == y).mean()):.1%} no total", flush=True)


def face_share() -> np.ndarray:
    """Por sinal: fração dos quadros com a ponta do indicador perto do nariz."""
    data = build(version=2)
    X, y = data["X"], data["y"]
    near = X[..., -18:-2].reshape(len(y), X.shape[1], 2, 4, 2)  # mão × (punho, polegar, indicador, médio) × xy
    flags = X[..., -2:] > 0.5
    tip = np.linalg.norm(near[:, :, :, 2], axis=-1)  # indicador
    close = ((tip < NEAR_FACE) & flags).any(-1).mean(-1)  # por amostra
    return np.array([close[y == c].mean() if (y == c).any() else 0.0 for c in range(len(LABELS))])


def summary(tags: tuple[str, str]) -> None:
    runs = {v: json.loads((ARTIFACTS / f"face-check-v{v}{tag}.json").read_text(encoding="utf-8"))
            for v, tag in zip((1, 2), tags)}
    y = np.array(runs[1]["y"])
    assert runs[2]["y"] == runs[1]["y"]
    share = face_share()
    face = [c for c in range(len(LABELS)) if LABELS[c] != NONE_LABEL and share[c] >= FACE_SIGN]
    acc = {v: np.array(r["pred"]) == y for v, r in runs.items()}
    print(f"{'sinal':<14}{'perto do rosto':>15}{'sem rosto':>11}{'com rosto':>11}")
    for c in np.argsort(-share):
        m = y == c
        mark = " *" if c in face else ""
        print(f"{LABELS[c]:<14}{share[c]:>15.0%}{acc[1][m].mean():>11.1%}{acc[2][m].mean():>11.1%}{mark}")
    in_face = np.isin(y, face)
    result = {
        "face_signs": [LABELS[c] for c in face],
        "all": {v: round(float(a.mean()), 4) for v, a in acc.items()},
        "face_signs_accuracy": {v: round(float(a[in_face].mean()), 4) for v, a in acc.items()},
        "other_signs_accuracy": {v: round(float(a[~in_face].mean()), 4) for v, a in acc.items()},
    }
    print(json.dumps(result, ensure_ascii=False, indent=1))
    (ARTIFACTS / "face-check.json").write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8")


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser()
    parser.add_argument("--version", type=int, choices=(1, 2))
    parser.add_argument("--resumo", action="store_true")
    parser.add_argument("--threads", type=int, default=4)
    parser.add_argument("--espelho", type=float, default=0.0, help="fração espelhada no treino (0 a 1)")
    parser.add_argument("--marca", default="", help="sufixo do arquivo de resultado")
    parser.add_argument("--comparar", nargs=2, default=("", ""), metavar=("MARCA_V1", "MARCA_V2"))
    args = parser.parse_args()
    torch.set_num_threads(args.threads)
    if args.resumo:
        summary(tuple(args.comparar))
    elif args.version:
        run(args.version, args.espelho, args.marca)
    else:
        parser.error("use --version 1, --version 2 ou --resumo")


if __name__ == "__main__":
    main()
