"""Letras com movimento (H, J, K, X, Z): compara o caminho da mão com um modelo de cada uma.

O app só SUGERE a letra para a pessoa tocar; nunca coloca sozinho (src/features/signs/
letterMotion.ts faz a MESMA conta; a fixture letter_motion_cases.json confere as duas).

HONESTIDADE: os modelos vêm de UM vídeo por letra, de UMA pessoa (INES). Não temos uma
segunda pessoa fazendo estas letras em vídeo, então o acerto com outras pessoas NÃO foi
medido. O que dá para medir é o alarme falso nas letras paradas, e é isso que o
programa imprime. Como são PONTOS tirados dos
vídeos do INES, e não números de um modelo, o arquivo fica no disco E: e não é publicado. Sem ele, o app
pede essas letras por toque. Para usar só neste computador, copie para public/models/teste/ (fora do git).

    ml/.venv/Scripts/python -m sinalsaude_ml.letter_motion
"""

from __future__ import annotations

import json
import sys

import numpy as np

from .alphabet_train import ROOT
from .ines import BASE

POINTS = BASE / "letras-pontos"
FIXTURE = ROOT / "tests" / "fixtures" / "inference" / "letter_motion_cases.json"
# Quadros do movimento em cada vídeo (sem a subida da mão e sem a descida), vistos a olho.
STROKE = {"H": (9, 21), "J": (13, 22), "K": (11, 16), "X": (11, 20), "Z": (7, 18)}
STILL = "ABCDEFGILMNOPQRSTUVW"
WINDOW_S = 1.5
ARM_DOWN = 1.2
# Abaixo disto o app sugere. Menor custo medido sem movimento de letra: 0,31.
THRESHOLD = 0.3
MOVE_WEIGHT = 0.5  # 1 tamanho de mão de caminho pesa metade de 1 de mudança na forma
DEPTH_WEIGHT = 0.5  # mão maior = mais perto da câmera (o X puxa para trás)

Hand = np.ndarray  # (21, 2): x × proporção da imagem, y


def describe(hand: Hand) -> tuple[np.ndarray, float, np.ndarray]:
    """Punho, tamanho e forma da mão (a mesma conta de `describeHand` em spelling.ts)."""
    reach = np.hypot(*(hand - hand[0]).T)
    size = max(float(reach[[5, 9, 13, 17]].mean()), 0.4 * float(reach.max()), 1e-6)
    return hand[0], size, (hand - hand[0]) / size


def features(hands: list[Hand]) -> np.ndarray:
    """Cada quadro: forma da mão, onde o punho está em relação ao fim, e se está mais perto."""
    poses = [describe(h) for h in hands]
    size = float(np.median([p[1] for p in poses]))
    end, end_size, _ = poses[-1]
    return np.array([
        np.concatenate([shape.ravel() / np.sqrt(42), (wrist - end) / size * MOVE_WEIGHT,
                        [np.log(s / end_size) * DEPTH_WEIGHT]])
        for wrist, s, shape in poses
    ])


def flip(f: np.ndarray) -> np.ndarray:
    """A mesma coisa feita com a outra mão."""
    out = f.copy()
    out[:, 0:42:2] *= -1
    out[:, 42] *= -1
    return out


def dtw(seen: np.ndarray, model: np.ndarray) -> float:
    """Distância média no melhor alinhamento. O começo do que foi visto pode sobrar."""
    cost = np.linalg.norm(seen[:, None] - model[None], axis=-1)
    total = np.full((len(seen) + 1, len(model) + 1), np.inf)
    total[:, 0] = 0
    steps = np.zeros_like(total)
    for i in range(1, len(seen) + 1):
        for j in range(1, len(model) + 1):
            before = min(((i - 1, j - 1), (i - 1, j), (i, j - 1)), key=lambda at: total[at])
            total[i, j] = total[before] + cost[i - 1, j - 1]
            steps[i, j] = steps[before] + 1
    return float(total[-1, -1] / steps[-1, -1])


def motion_costs(hands: list[Hand], models: dict[str, list[Hand]]) -> dict[str, float]:
    seen = features(hands)
    return {
        letter: min(dtw(seen, f), dtw(flip(seen), f))
        for letter, f in ((letter, features(m)) for letter, m in models.items())
    }


def load(letter: str) -> tuple[list[Hand | None], float]:
    """A mão levantada em cada quadro do vídeo (ou None), e quantos quadros por segundo."""
    d = np.load(POINTS / f"{letter}.npz")
    aspect = np.array([float(d["width"]) / float(d["height"]), 1.0])
    shoulders = d["pose"][:, [11, 12], :2] * aspect
    center = shoulders.mean(1)
    width = np.hypot(*(shoulders[:, 0] - shoulders[:, 1]).T)
    hands: list[Hand | None] = []
    for i in range(len(d["pose"])):
        up = [h[i, :, :2] * aspect for h in (d["left"], d["right"])
              if np.isfinite(h[i]).all() and (h[i, 0, 1] - center[i, 1]) / width[i] < ARM_DOWN]
        hands.append(min(up, key=lambda h: h[0, 1]) if up else None)
    return hands, float(d["fps"])


def between(hands: list[Hand | None], first: int, last: int) -> list[Hand]:
    return [h for h in hands[max(0, first):last + 1] if h is not None]


def _difference(a: Hand, b: Hand) -> float:
    (wa, sa, pa), (wb, _, pb) = describe(a), describe(b)
    return float(np.abs(pa - pb).mean() + 0.2 * np.hypot(*(wa - wb)) / sa)


def stillest(hands: list[Hand | None], size: int = 4) -> int:
    """Quadro onde começa o trecho mais parado: é aí que o app leria a letra."""
    spans = [i for i in range(len(hands) - size + 1) if all(h is not None for h in hands[i:i + size])]
    return min(spans, key=lambda i: max(_difference(hands[i], h) for h in hands[i:i + size]))


def false_alarms(models: dict[str, list[Hand]], seed: int = 3) -> dict:
    """Menor custo nas letras paradas: nos vídeos, e passando de uma letra para outra."""
    videos, shapes = {}, {}
    for letter in STILL:
        hands, fps = load(letter)
        start = stillest(hands)
        costs = motion_costs(between(hands, start - round(WINDOW_S * fps), start), models)
        videos[letter] = min(costs.values())
        shapes[letter] = np.mean(hands[start:start + 4], 0)
    rng, changes = np.random.default_rng(seed), []
    for a in shapes.values():
        for b in shapes.values():
            (_, _, pa), (wrist, size, _) = describe(a), describe(b)
            begin = pa * size + wrist + rng.normal(0, 0.6, 2) * size
            t = np.linspace(0, 1, rng.integers(5, 9))[:, None, None]
            path = begin * (1 - t) + b * t + np.sin(np.pi * t) * rng.normal(0, 0.4, 2) * size
            seen = np.concatenate([np.repeat(begin[None], rng.integers(4, 8), 0), path])
            seen = seen + rng.normal(0, 0.02 * size, seen.shape)
            changes.append(min(motion_costs(list(seen), models).values()))
    return {
        "videos": len(videos), "videosAlarm": sum(c < THRESHOLD for c in videos.values()),
        "videosLowest": round(min(videos.values()), 3),
        "changes": len(changes), "changesAlarm": int(np.sum(np.array(changes) < THRESHOLD)),
        "changesLowest": round(min(changes), 3),
    }


def write_fixture() -> None:
    """Mãos sintéticas (nada do INES): a conta do app tem de dar o mesmo número."""
    rng = np.random.default_rng(5)

    def walk(frames: int) -> list[Hand]:
        base = np.cumsum(rng.normal(0, 0.03, (21, 2)), 0) + 0.5
        return list((base + np.cumsum(rng.normal(0, 0.01, (frames, 21, 2)), 0)).round(4))

    models = {"H": walk(6), "J": walk(9)}
    seen = [walk(n) for n in (3, 8, 15)]
    cases = [{"hands": [h.tolist() for h in s], "costs": motion_costs(s, models)} for s in seen]
    data = {"letters": {k: [h.tolist() for h in m] for k, m in models.items()}, "cases": cases}
    FIXTURE.write_text(json.dumps(data), encoding="utf-8", newline="\n")


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    models = {}
    for letter, span in STROKE.items():
        models[letter] = between(load(letter)[0], *span)
    report = false_alarms(models)
    print("alarme falso:", report)
    meta = {
        "threshold": THRESHOLD, "windowMs": round(WINDOW_S * 1000), "source": "INES, um vídeo por letra",
        "report": report, "letters": {k: [h.round(4).tolist() for h in m] for k, m in models.items()},
    }
    path = BASE / "libras_letter_motion.json"
    path.write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8", newline="\n")
    write_fixture()
    print(path, f"{path.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
