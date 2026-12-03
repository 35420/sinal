"""Treina, mede e exporta o modelo das letras paradas do alfabeto manual de Libras.

H, J, K, X e Z têm MOVIMENTO. As bases só têm a forma da mão e discordam entre si (o H
de uma parece o K da outra). Por isso viram uma classe só, "Letra com movimento", e a
pessoa toca em qual foi.

LICENÇAS: treina SÓ com TRAIN_BASES (MIT e ODbL). As outras duas bases ficam de PROVA,
nunca no treino: as fotos de larissadesouzacosta são cópias idênticas de
lucaaslb/cnn-libras (GitHub), que não tem licença, e heitorccf é GPL 3. Treinar também
com elas não melhorou o acerto (docs/SIGN_RECOGNITION.md, "Alfabeto").

    ml/.venv/Scripts/python -m sinalsaude_ml.alphabet         # antes: fotos → pontos.npz
    ml/.venv/Scripts/python -m sinalsaude_ml.alphabet_train
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import numpy as np
import torch
from torch import nn

from .alphabet import LETTERS, MOVING, OUT

ROOT = Path(__file__).resolve().parents[2]
EXPORT_DIR = ROOT / "public" / "models" / "teste"
FIXTURE = ROOT / "tests" / "fixtures" / "inference" / "alphabet_cases.json"
MOVING_LABEL = "Letra com movimento"
LABELS = [letter for letter in LETTERS if letter not in MOVING] + [MOVING_LABEL]
TRAIN_BASES = ("gabiru420", "gabrielbraga2536")  # MIT e ODbL
THRESHOLD = 0.7
STEPS = 2500
SEED = 7

FINGERTIPS = [4, 8, 12, 16, 20]
PARENT = [0, 1, 2, 3, 0, 5, 6, 7, 0, 9, 10, 11, 0, 13, 14, 15, 0, 17, 18, 19]
PAIR_A = [a for a in range(5) for b in range(a + 1, 5)]
PAIR_B = [b for a in range(5) for b in range(a + 1, 5)]


def _length(v: torch.Tensor) -> torch.Tensor:
    return (v * v).sum(-1).clamp_min(1e-12).sqrt()


class AlphabetNet(nn.Module):
    """Entrada: 21 pontos da mão (x * proporção da imagem, y), como saem do MediaPipe.

    Toda a normalização fica AQUI dentro, então o app não repete a conta. A média com a
    mão espelhada faz a mão esquerda e a direita darem o mesmo resultado.
    """

    def __init__(self, hidden: int = 128):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(42 + 40 + 10, hidden), nn.GELU(), nn.Dropout(0.3),
            nn.Linear(hidden, hidden), nn.GELU(), nn.Dropout(0.3),
            nn.Linear(hidden, len(LABELS)),
        )
        self.register_buffer("flip", torch.tensor([-1.0, 1.0]))

    def features(self, p: torch.Tensor) -> torch.Tensor:
        p = p - p[:, :1]
        palm = _length(p[:, [5, 9, 13, 17]]).mean(1)
        size = torch.maximum(palm, 0.4 * _length(p).amax(1)).clamp_min(1e-6)
        p = p / size[:, None, None]
        bones = p[:, 1:] - p[:, PARENT]
        bones = bones / _length(bones).clamp_min(1e-6)[..., None]
        tips = p[:, FINGERTIPS]
        return torch.cat([p.flatten(1), bones.flatten(1), _length(tips[:, PAIR_A] - tips[:, PAIR_B])], 1)

    def forward(self, p: torch.Tensor) -> torch.Tensor:
        return (self.net(self.features(p)) + self.net(self.features(p * self.flip))) / 2


def augment(p: torch.Tensor) -> torch.Tensor:
    """Outro ângulo da câmera (gira a mão no espaço, com o z do MediaPipe), rotação, proporção e ruído."""
    n, p = len(p), p - p[:, :1]
    a, b = ((torch.rand(2, n, 1) - 0.5) * 2 * np.radians(35)).unbind(0)
    r = (torch.rand(n, 1) - 0.5) * 2 * np.radians(25)
    x, y, z = p.unbind(-1)
    x, z = x * a.cos() + z * a.sin(), -x * a.sin() + z * a.cos()
    y = y * b.cos() - z * b.sin()
    q = torch.stack([x * r.cos() - y * r.sin(), x * r.sin() + y * r.cos()], -1)
    size = _length(q[:, 9])[:, None, None].clamp_min(1e-3)
    return q * (1 + (torch.rand(n, 1, 2) - 0.5) * 0.2) + torch.randn_like(q) * 0.03 * size


def load() -> dict[str, np.ndarray]:
    d = np.load(OUT)
    letter = d["letter"].astype(str)
    session = d["source"].astype(str)
    return {
        "points": d["points"].astype(np.float32),
        "session": session,
        "base": np.array(["gabrielbraga2536" if s.startswith("gabrielbraga") else s for s in session]),
        "y": np.array([LABELS.index(MOVING_LABEL if c in MOVING else c) for c in letter]),
    }


def balanced_weights(data: dict, mask: np.ndarray) -> torch.Tensor:
    """Cada letra pesa igual; dentro dela, cada base; dentro da base, cada gravação."""
    y, base, session = (data[k][mask].astype(str) for k in ("y", "base", "session"))
    weight = np.ones(int(mask.sum()))
    for key in (np.char.add(session, y), np.char.add(base, y), y):
        _, index = np.unique(key, return_inverse=True)
        weight = weight / np.bincount(index, weight)[index]
    return torch.tensor(weight)


def fit(data: dict, mask: np.ndarray, seed: int = SEED) -> AlphabetNet:
    torch.manual_seed(seed)
    X, Y = torch.tensor(data["points"][mask]), torch.tensor(data["y"][mask])
    weight = balanced_weights(data, mask)
    model = AlphabetNet()
    optimizer = torch.optim.AdamW(model.parameters(), lr=2e-3, weight_decay=1e-2)
    scheduler = torch.optim.lr_scheduler.OneCycleLR(optimizer, 2e-3, total_steps=STEPS)
    loss_fn = nn.CrossEntropyLoss(label_smoothing=0.05)
    model.train()
    for _ in range(STEPS):
        batch = torch.multinomial(weight, 256, replacement=True)
        optimizer.zero_grad()
        loss_fn(model(augment(X[batch])), Y[batch]).backward()
        optimizer.step()
        scheduler.step()
    return model.eval()


@torch.no_grad()
def probabilities(model: AlphabetNet, points: np.ndarray) -> np.ndarray:
    return torch.softmax(model(torch.tensor(points[..., :2])), 1).numpy()


def score(data: dict, train: np.ndarray, test_base: str) -> dict:
    """Acerto nas letras paradas de uma base que ficou TODA fora do treino (média por letra)."""
    test = data["base"] == test_base
    assert not (train & test).any()
    probs, y = probabilities(fit(data, train), data["points"][test]), data["y"][test]
    classes = [c for c in np.unique(y) if LABELS[c] != MOVING_LABEL]
    right, sure = probs.argmax(1) == y, probs.max(1) >= THRESHOLD
    by_letter = {LABELS[c]: round(float(right[y == c].mean()), 3) for c in classes}
    return {
        "accuracy": round(float(np.mean(list(by_letter.values()))), 4),
        "answered": round(float(np.mean([sure[y == c].mean() for c in classes])), 4),
        "worst": dict(sorted(by_letter.items(), key=lambda item: item[1])[:4]),
    }


def export(model: AlphabetNet, data: dict, meta: dict) -> Path:
    import onnxruntime as ort

    EXPORT_DIR.mkdir(parents=True, exist_ok=True)
    path = EXPORT_DIR / "libras_alphabet.onnx"
    torch.onnx.export(model, (torch.zeros(1, 21, 2),), str(path), input_names=["hand"], output_names=["logits"],
                      dynamic_axes={"hand": {0: "batch"}, "logits": {0: "batch"}}, opset_version=17, dynamo=False)
    sample = data["points"][:: max(1, len(data["y"]) // 500), :, :2].copy()
    got = ort.InferenceSession(str(path), providers=["CPUExecutionProvider"]).run(["logits"], {"hand": sample})[0]
    with torch.no_grad():
        assert float(np.abs(model(torch.tensor(sample)).numpy() - got).max()) < 1e-3, "ONNX diferente do PyTorch"
    (EXPORT_DIR / "libras_alphabet.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    # Mãos sintéticas + probabilidades, para o teste do app conferir a mesma conta.
    rng = np.random.default_rng(11)
    hands = (np.cumsum(rng.normal(0, 0.03, size=(8, 21, 2)), axis=1) + 0.5).round(5).astype(np.float32)
    cases = {"hands": hands.tolist(), "probabilities": probabilities(model, hands).tolist()}
    FIXTURE.write_text(json.dumps(cases), encoding="utf-8")
    return path


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    data = load()
    clean = np.isin(data["base"], TRAIN_BASES)
    proof, rotation = {}, {}
    for base in sorted(set(data["base"]) - set(TRAIN_BASES)):
        proof[base] = score(data, clean, base)
        print("prova (nunca no treino):", base, proof[base], flush=True)
    for base in sorted(set(data["base"])):  # para comparar: treinar com todas menos uma
        rotation[base] = score(data, data["base"] != base, base)
        print("treino com as outras 3, teste em", base, rotation[base], flush=True)
    # O pior dos dois testes, para não prometer demais.
    accuracy = min(r["accuracy"] for r in proof.values())
    meta = {
        "labels": LABELS, "movingLabel": MOVING_LABEL, "movingLetters": MOVING, "threshold": THRESHOLD,
        "accuracyUnseenPeople": accuracy, "trainedAt": time.strftime("%Y-%m-%d"),
        "dataset": "Brazilian Sign Language - Alphabet Landmarks (gabiru420, MIT) e "
                   "Libras - Brazilian Sign Language (Gabriel Braga, ODbL), no Kaggle",
        "report": {"prova": proof, "uma_base_fora": rotation},
    }
    path = export(fit(data, clean), data, meta)
    print(f"acerto (pior prova): {accuracy:.1%}; {path} ({path.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
