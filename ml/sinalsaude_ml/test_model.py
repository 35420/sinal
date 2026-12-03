"""Modelo de TESTE do app: os 20 sinais da MINDS + os sinais de saúde (INES, SignBank e,
quando houver, V-LIBRASIL). Só para testar no próprio celular.

Sai em public/models/teste/ e só é usado no APK de teste (npm run build:teste). Em 2026-12-03 o
responsável informou que os donos das bases autorizaram publicar o APK. Só os números do modelo são
publicados: vídeos e pontos das bases ficam no disco E:. A licença é CC BY-NC-SA 4.0, a mesma do INES e do SignBank.

O que é medido (PROOFS), sempre com gente que o treino não viu:
- sinais de saúde: uma fonte INTEIRA fica fora do treino e vira a prova (o SignBank, depois
  o INES). Cada sinal só foi visto com uma ou duas outras pessoas: é um teste duro, e a
  outra fonte pode usar outra variante do sinal. Nada da fonte de prova entra no treino,
  nem os trechos parados;
- os 20 sinais antigos: 3 pessoas da MINDS também ficam fora, para ver se continuam bons
  com tanta classe nova. "Nenhum sinal" é contado à parte, para não inflar o número.

As fontes descansam as mãos de jeitos diferentes; sign_net.py explica e resolve isso.

    ml/.venv/Scripts/python -m sinalsaude_ml.test_model             # mede, treina e exporta
    ml/.venv/Scripts/python -m sinalsaude_ml.test_model --so-medir
"""

from __future__ import annotations

import json
import random
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import onnxruntime as ort
import torch

from . import recorded
from .dataset import MIN_REST_FRAMES, NONE_LABEL, REST_FRACTION, _aspect
from .ines import NEW_SIGNS
from .ines import OUT as INES_OUT
from .ines import SIGNER as INES
from .landmarks import to_frames
from .minds import OUT as MINDS_OUT
from .minds import SIGNS as MINDS_SIGNS
from .preprocess import FRAMES, features_for, preprocess_sequence, shoulder_frame
from .sign_net import FullModel, canonical, fit
from .signbank import OUT as SIGNBANK_OUT
from .signbank import SIGNER as SIGNBANK
from .signbank import SIGNS as SIGNBANK_SIGNS
from .train import ARTIFACTS, SEED, person_folds
from .vlibrasil import OUT as VLIBRASIL_OUT
from .vlibrasil import wanted_signs

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "public" / "models" / "teste"
EPOCHS = 30
# Treinos com sorteios diferentes; a resposta é a média deles.
NETS = 3
OPTIONS = {"strong": False, "batch": 32}  # comparação de 2026-12-03 (docs/SIGN_RECOGNITION.md)
# Os 20 sinais da MINDS têm ~50 vídeos cada, e os de saúde, 1 a 3. Sem este desconto, 39% dos
# sinais de saúde eram lidos como um dos 20. Escolhido na prova SignBank; a prova INES confere.
MINDS_BIAS = 1.0
# Classe com poucos vídeos é repetida até ter pelo menos isto (cada repetição sai
# diferente por causa das variações do treino: escala, rotação, velocidade…).
MIN_PER_CLASS = 24
# Só vale para os 20 sinais antigos (trustedLabels). Na prova: 90% respondidos, todos certos.
THRESHOLD = 0.4
VERSION = 2  # pré-processamento com rosto (face_check.py compara)
# Parados da MINDS: cerca de 3 vezes uma classe de sinal (há um trecho por vídeo).
MAX_MINDS_REST = 174
# Fontes em que a pessoa descansa com as mãos na barriga: não dão "Nenhum sinal".
ONLY_SIGNS = {SIGNBANK}
# Mão com o punho abaixo disto (larguras de ombro abaixo dos ombros) está abaixada.
ARM_DOWN = 1.2
# Cada prova: a fonte que fica fora, e qual grupo de 3 pessoas da MINDS fica fora junto.
PROOFS = ((SIGNBANK, 0), (INES, 2))


def labels() -> list[str]:
    names = list(MINDS_SIGNS)
    for name in [*wanted_signs(), *NEW_SIGNS, *SIGNBANK_SIGNS]:
        if name not in names:
            names.append(name)
    return [*names, NONE_LABEL]


def hands_down(frame: dict, aspect: float, reference) -> bool:
    """Nenhum braço levantado (a mão; se o MediaPipe a perdeu, o punho do corpo)."""
    (_, center_y), scale = reference
    for hand, wrist in ((frame["leftHand"], 15), (frame["rightHand"], 16)):
        y = hand[0][1] if hand else frame["pose"][wrist][1] if frame["pose"] else None
        if y is not None and (y - center_y) / scale < ARM_DOWN:
            return False
    return True


def rest_segment(frames: list[dict], aspect: float, rng: random.Random) -> list[dict] | None:
    """Trecho parado do começo ou do fim, SÓ com as mãos abaixadas; None se o vídeo não tem."""
    reference, down = None, []
    for frame in frames:
        reference = shoulder_frame(frame["pose"], aspect) or reference
        down.append(reference is not None and hands_down(frame, aspect, reference))
    if all(down):
        return None  # vídeo sem sinal nenhum: não dá para confiar nele
    first, last = down.index(False), len(down) - 1 - down[::-1].index(False)
    size = max(MIN_REST_FRAMES, round(len(frames) * REST_FRACTION))
    ends = [e for e in (frames[: min(first, size)], frames[max(last + 1, len(frames) - size) :]) if len(e) >= MIN_REST_FRAMES]
    return rng.choice(ends) if ends else None


def held_out(signer: np.ndarray, people: list[str]) -> tuple[np.ndarray, np.ndarray]:
    """Posições de treino e de prova: tudo o que for destas pessoas ou fontes vai para a prova."""
    test = np.isin(signer, people)
    return np.flatnonzero(~test), np.flatnonzero(test)


def examples():
    """(quadros, proporção, sinal, pessoa) de todas as fontes."""
    for folder, pattern in ((MINDS_OUT, "Sinalizador*/*.npz"), (INES_OUT, "*.npz"), (SIGNBANK_OUT, "*.npz"),
                            (VLIBRASIL_OUT, "*.npz")):
        for path in sorted(folder.glob(pattern)):
            data = np.load(path, allow_pickle=False)
            yield to_frames(data), _aspect(data), str(data["sign"]), str(data["signer"])
    # Exemplos gravados no app (modo "gravar exemplos"): cada código vira uma pessoa.
    for ex in recorded.load():
        yield ex["frames"], ex["aspect"], ex["sinal"], "grav-" + ex["pessoa"]


def dataset(names: list[str], seed: int = SEED) -> dict[str, np.ndarray]:
    """X já canônico (sign_net.Canonical), y e signer. "Nenhum sinal" leva a pessoa do vídeo."""
    rng = random.Random(seed)
    X, y, signer = [], [], []
    minds_rest: list[int] = []
    for frames, aspect, sign, person in examples():
        if sign not in names:
            continue
        sequence = preprocess_sequence(frames, aspect, version=VERSION)
        if sequence is None:
            continue
        X.append(sequence), y.append(names.index(sign)), signer.append(person)
        rest = None if person in ONLY_SIGNS else rest_segment(frames, aspect, rng)
        sequence = preprocess_sequence(rest, aspect, version=VERSION) if rest else None
        if sequence is not None:
            if person.isdigit():
                minds_rest.append(len(X))
            X.append(sequence), y.append(names.index(NONE_LABEL)), signer.append(person)
    extra = set(rng.sample(minds_rest, max(0, len(minds_rest) - MAX_MINDS_REST)))
    keep = [i for i in range(len(X)) if i not in extra]
    return {
        "X": canonical(torch.tensor(np.asarray(X, dtype=np.float32)[keep])).numpy(),
        "y": np.asarray(y, dtype=np.int64)[keep],
        "signer": np.asarray(signer)[keep],
    }


def oversample(y: np.ndarray, index: np.ndarray, seed: int = SEED) -> np.ndarray:
    """Repete os vídeos das classes com poucos, até MIN_PER_CLASS."""
    rng = np.random.default_rng(seed)
    out = [index]
    for c in np.unique(y[index]):
        members = index[y[index] == c]
        if len(members) < MIN_PER_CLASS:
            out.append(rng.choice(members, MIN_PER_CLASS - len(members), replace=True))
    return np.concatenate(out)


def _fit(args: tuple) -> torch.nn.Module:
    X, y, classes, seed = args
    torch.set_num_threads(3)
    return fit(torch.tensor(X), torch.tensor(y), classes, EPOCHS, seed, **OPTIONS)


def train(data: dict, index: np.ndarray, names: list[str]) -> FullModel:
    chosen = oversample(data["y"], index)
    with ProcessPoolExecutor(NETS) as pool:
        nets = list(pool.map(_fit, [(data["X"][chosen], data["y"][chosen], len(names), SEED + k) for k in range(NETS)]))
    return FullModel(nets, torch.tensor([MINDS_BIAS if n in MINDS_SIGNS else 0.0 for n in names])).eval()


@torch.no_grad()
def probabilities(model: FullModel, X: np.ndarray) -> np.ndarray:
    """O mesmo que o app calcula com a saída do ONNX; aqui X já é canônico."""
    return torch.cat([model.answer(part).softmax(-1) for part in torch.tensor(X).split(256)]).numpy()


def rate(hits: np.ndarray) -> float | None:
    return round(float(np.mean(hits)), 4) if len(hits) else None


def prove(data: dict, names: list[str], source: str, fold: int) -> dict:
    signer, y, none = data["signer"], data["y"], names.index(NONE_LABEL)
    minds_people = person_folds(np.array(sorted({s for s in signer if s.isdigit()})))[fold]
    started = time.perf_counter()
    index, test = held_out(signer, [source, *minds_people])
    model = train(data, index, names)
    probs, truth, person = probabilities(model, data["X"][test]), y[test], signer[test]
    no_bias = probabilities(FullModel(list(model.nets), torch.zeros(len(names))), data["X"][test])
    rank = (np.argsort(-probs, axis=1) == truth[:, None]).argmax(1)
    sure = probs.max(1) >= THRESHOLD
    old_sign = np.array([names[c] in MINDS_SIGNS for c in truth])
    still, seen = truth == none, np.isin(truth, y[index])
    minds = np.isin(person, minds_people)
    # Sinal de saúde que o treino só viu com OUTRA pessoa.
    health = ~minds & ~still & ~old_sign & seen
    by_sign = {names[c]: int(rank[health & (truth == c)].min()) for c in sorted(set(truth[health].tolist()))}
    result = {
        "source_out": source, "minds_people_out": list(minds_people),
        "minds_videos": int((minds & ~still).sum()), "minds_top1": rate(rank[minds & ~still] == 0),
        "minds_answered": rate(sure[minds & ~still]), "minds_right_when_sure": rate(rank[minds & ~still & sure] == 0),
        "still_videos": int(still.sum()), "still_right": rate(rank[still] == 0),
        "health_videos": int(health.sum()), "health_signs": len(by_sign),
        "health_top1": rate(rank[health] == 0), "health_top3": rate(rank[health] < 3),
        "health_answered": rate(sure[health]), "health_right_when_sure": rate(rank[health & sure] == 0),
        "health_top1_no_bias": rate((no_bias.argmax(1) == truth)[health]),
        "minds_top1_no_bias": rate((no_bias.argmax(1) == truth)[minds & ~still]),
        "signs_top1": sorted(n for n, r in by_sign.items() if r == 0),
        "signs_top3": sorted(n for n, r in by_sign.items() if 0 < r < 3),
        "signs_missed": sorted(n for n, r in by_sign.items() if r >= 3),
        "seconds": round(time.perf_counter() - started),
    }
    print(json.dumps(result, ensure_ascii=False), flush=True)
    return result


def pooled(proofs: list[dict], rate_key: str, count_key: str) -> float:
    """Média das provas, cada uma pesando o seu número de vídeos."""
    return round(sum(p[rate_key] * p[count_key] for p in proofs) / sum(p[count_key] for p in proofs), 4)


def export(model: FullModel, data: dict, names: list[str], proofs: list[dict], counts: dict) -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    onnx_path = OUT_DIR / "libras_signs.onnx"
    model.eval()
    torch.onnx.export(model, (torch.zeros(2, FRAMES, features_for(VERSION)),), str(onnx_path), input_names=["sequence"],
                      output_names=["logits"], dynamic_axes={"sequence": {0: "batch"}, "logits": {0: "batch"}},
                      opset_version=17, dynamo=False)
    # Sinais de verdade, e também deslocados e sem mão nenhuma (os casos do Canonical).
    inputs = np.concatenate([data["X"][:: max(1, len(data["X"]) // 60)], np.zeros_like(data["X"][:1])])
    inputs = np.concatenate([inputs, inputs + np.random.default_rng(11).normal(0, 0.2, inputs.shape).astype(np.float32)])
    with torch.no_grad():
        expected = model(torch.tensor(inputs)).softmax(-1).numpy()
    got = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"]).run(["logits"], {"sequence": inputs})[0]
    got = np.exp(got - got.max(1, keepdims=True))
    got /= got.sum(1, keepdims=True)
    difference = float(np.abs(expected - got).max())
    assert difference < 1e-3, f"ONNX diferente do PyTorch: {difference}"
    sources = "MINDS-Libras (CC BY 4.0); Libras SignBank, UFSC (CC BY-NC-SA 4.0); dicionário de Libras do INES (CC BY-NC-SA 4.0)"
    if counts.get("vlibrasil"):
        sources += "; V-LIBRASIL (UFPE)"
    meta = {
        "model": f"{len(model.nets)} transformers", "labels": names, "noneLabel": NONE_LABEL, "threshold": THRESHOLD,
        "frames": FRAMES, "features": features_for(VERSION), "preprocessVersion": VERSION,
        # Um número só enganaria: os sinais antigos e os de saúde têm acertos muito diferentes.
        "accuracyUnseenPeople": None,
        "accuracyByGroup": {
            "known": {"signs": len(MINDS_SIGNS), "top1": min(p["minds_top1"] for p in proofs)},
            "health": {"signs": len(names) - 1 - len(MINDS_SIGNS), "top1": pooled(proofs, "health_top1", "health_videos"),
                       "top3": pooled(proofs, "health_top3", "health_videos")},
        },
        # Só nestes a certeza do modelo vale alguma coisa; nos outros o app sempre pergunta.
        "trustedLabels": list(MINDS_SIGNS),
        "experimental": True, "trainedAt": time.strftime("%Y-%m-%d"),
        "dataset": f"{sources} — versão de teste", "samples": counts,
    }
    (OUT_DIR / "libras_signs.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    (ARTIFACTS / "test_model_report.json").write_text(json.dumps(proofs, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"exportado: {onnx_path} ({onnx_path.stat().st_size / 1024:.0f} KB), {len(names) - 1} sinais; "
          f"diferença ONNX {difference:.1e}; {meta['accuracyByGroup']}", flush=True)


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    names = labels()
    data = dataset(names)
    present = set(data["y"].tolist())
    missing = [n for i, n in enumerate(names) if i not in present]
    if missing:  # sinal sem nenhum vídeo: tira da lista
        keep = [n for n in names if n not in missing]
        data["y"] = np.array([keep.index(names[i]) for i in data["y"]])
        names = keep
        print(f"sem vídeo, fora do modelo: {missing}", flush=True)
    signer = data["signer"]
    counts = {
        "total": len(signer),
        "minds": sum(s.isdigit() for s in signer),
        "ines": int((signer == INES).sum()),
        "signbank": int((signer == SIGNBANK).sum()),
        "vlibrasil": sum(s.startswith("Articulador") for s in signer),
        "gravados": sum(s.startswith("grav-") for s in signer),
    }
    print(f"{len(names) - 1} sinais; amostras {counts}", flush=True)
    proofs = [prove(data, names, source, fold) for source, fold in PROOFS]
    if "--so-medir" in sys.argv:
        return
    export(train(data, np.arange(len(signer)), names), data, names, proofs, counts)


if __name__ == "__main__":
    main()
