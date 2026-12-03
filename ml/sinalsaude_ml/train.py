"""Treina e compara BiLSTM × Transformer pequeno, avaliando em pessoas NÃO vistas.

Validação cruzada por pessoa: em cada rodada, algumas pessoas ficam só no teste
(nunca aparecem no treino). Relatório em ml/artifacts/report.json e matriz de
confusão em docs/images/. O melhor modelo é treinado de novo com todas as pessoas
e exportado para ONNX (export.py).

    ml/.venv/Scripts/python -m sinalsaude_ml.train
"""

from __future__ import annotations

import json
import math
import time
from pathlib import Path

import numpy as np
import torch
from sklearn.metrics import confusion_matrix
from torch import nn

from .dataset import LABELS, NONE_LABEL, build
from .preprocess import FEATURES, FRAMES

ROOT = Path(__file__).resolve().parents[2]
ARTIFACTS = ROOT / "ml" / "artifacts"
SEED = 7
FLAG_COLUMNS = 2  # as duas últimas colunas: mão esquerda/direita presente (não aumentar)


class BiLSTM(nn.Module):
    def __init__(self, classes: int, hidden: int = 96, features: int = FEATURES):
        super().__init__()
        self.inp = nn.Sequential(nn.Linear(features, 128), nn.GELU(), nn.Dropout(0.2))
        self.lstm = nn.LSTM(128, hidden, batch_first=True, bidirectional=True)
        self.out = nn.Sequential(nn.Dropout(0.3), nn.Linear(4 * hidden, classes))

    def forward(self, x):
        h, _ = self.lstm(self.inp(x))
        pooled = torch.cat([h.mean(dim=1), h.amax(dim=1)], dim=-1)
        return self.out(pooled)


class SmallTransformer(nn.Module):
    def __init__(self, classes: int, dim: int = 96, layers: int = 2, heads: int = 4, features: int = FEATURES):
        super().__init__()
        self.inp = nn.Linear(features, dim)
        self.pos = nn.Parameter(torch.zeros(1, FRAMES, dim))
        layer = nn.TransformerEncoderLayer(dim, heads, 2 * dim, dropout=0.2, batch_first=True, activation="gelu")
        self.encoder = nn.TransformerEncoder(layer, layers, enable_nested_tensor=False)
        self.out = nn.Sequential(nn.LayerNorm(dim), nn.Dropout(0.3), nn.Linear(dim, classes))
        nn.init.normal_(self.pos, std=0.02)

    def forward(self, x):
        h = self.encoder(self.inp(x) + self.pos)
        return self.out(h.mean(dim=1))


MODELS = {"bilstm": BiLSTM, "transformer": SmallTransformer}


# Ordem das colunas (ver preprocess.py): 7 pontos do corpo (nariz, ombro esq./dir.,
# cotovelo esq./dir., punho esq./dir.), mão esquerda (21), mão direita (21), 2 flags.
# Versão 2 (rosto), antes das flags: 6 pontos do rosto (olho, orelha e boca, esq./dir.)
# e 4 pontos de cada mão em relação ao nariz.
_POSE = 7
_HAND = 21
_BODY_PAIRS = _POSE + 2 * _HAND  # 49 pares no sistema dos ombros (versão 1)
_FACE = 6
_NEAR = 4


def mirror(x: torch.Tensor) -> torch.Tensor:
    """O mesmo sinal feito com a outra mão (pessoa canhota, ou quem copia um vídeo
    como num espelho): inverte o lado (x → -x, já centrado nos ombros) e troca
    esquerda ↔ direita no corpo, nas mãos e nas flags de mão presente."""
    n = x.shape[0]
    coords = x[..., :-FLAG_COLUMNS].reshape(n, FRAMES, -1, 2).clone()
    coords[..., 0] = -coords[..., 0]
    pose = coords[:, :, :_POSE][:, :, [0, 2, 1, 4, 3, 6, 5]]
    left = coords[:, :, _POSE : _POSE + _HAND]
    right = coords[:, :, _POSE + _HAND : _BODY_PAIRS]
    parts = [pose, right, left]
    if coords.shape[2] > _BODY_PAIRS:  # versão 2: rosto
        face = coords[:, :, _BODY_PAIRS : _BODY_PAIRS + _FACE][:, :, [1, 0, 3, 2, 5, 4]]
        near_left = coords[:, :, _BODY_PAIRS + _FACE : _BODY_PAIRS + _FACE + _NEAR]
        near_right = coords[:, :, _BODY_PAIRS + _FACE + _NEAR :]
        parts += [face, near_right, near_left]
    flags = x[..., -FLAG_COLUMNS:].flip(-1)
    swapped = torch.cat(parts, dim=2)
    return torch.cat([swapped.reshape(n, FRAMES, -1), flags], dim=-1)


def augment(x: torch.Tensor, mirror_rate: float = 0.0) -> torch.Tensor:
    """Pequenas variações: escala, rotação, deslocamento, ruído e velocidade.
    `mirror_rate`: fração das amostras que vira o sinal feito com a outra mão."""
    n = x.shape[0]
    if mirror_rate > 0:
        flip = torch.rand(n) < mirror_rate
        if flip.any():
            x = x.clone()
            x[flip] = mirror(x[flip])
    coords = x[..., :-FLAG_COLUMNS].reshape(n, FRAMES, -1, 2)
    flags = x[..., -FLAG_COLUMNS:]
    angle = (torch.rand(n, 1, 1) - 0.5) * math.radians(20)
    cos, sin = torch.cos(angle), torch.sin(angle)
    xr = coords[..., 0] * cos - coords[..., 1] * sin
    yr = coords[..., 0] * sin + coords[..., 1] * cos
    coords = torch.stack([xr, yr], dim=-1)
    # Deslocamento só nos pontos do sistema dos ombros; os pontos "mão × nariz"
    # (versão 2) já são relativos e não se deslocam.
    shift = (torch.rand(n, 1, 1, 2) - 0.5) * 0.2
    pairs = coords.shape[2]
    if pairs > _BODY_PAIRS + _FACE:
        relative = torch.zeros(1, 1, pairs, 1)
        relative[:, :, _BODY_PAIRS + _FACE :] = 1
        shift = shift * (1 - relative)
    coords = coords * (0.9 + 0.2 * torch.rand(n, 1, 1, 1)) + shift
    zero = (x[..., :-FLAG_COLUMNS].reshape(n, FRAMES, -1, 2) == 0).all(dim=-1, keepdim=True)
    coords = torch.where(zero, torch.zeros_like(coords), coords + torch.randn_like(coords) * 0.02)
    out = torch.cat([coords.reshape(n, FRAMES, -1), flags], dim=-1)
    # Velocidade: recorta 80–100% do tempo e estica de volta para 40 quadros.
    keep = int(FRAMES * (0.8 + 0.2 * torch.rand(1).item()))
    start = int(torch.randint(0, FRAMES - keep + 1, (1,)).item())
    idx = torch.linspace(start, start + keep - 1, FRAMES).round().long()
    return out[:, idx]


def train_model(
    kind: str,
    X: np.ndarray,
    y: np.ndarray,
    epochs: int = 80,
    seed: int = SEED,
    classes: int | None = None,
    mirror_rate: float = 0.0,
) -> nn.Module:
    torch.manual_seed(seed)
    model = MODELS[kind](classes or len(LABELS), features=X.shape[-1])
    optimizer = torch.optim.AdamW(model.parameters(), lr=2e-3, weight_decay=1e-2)
    scheduler = torch.optim.lr_scheduler.OneCycleLR(optimizer, max_lr=2e-3, total_steps=epochs * math.ceil(len(y) / 32))
    xt, yt = torch.tensor(X), torch.tensor(y)
    loss_fn = nn.CrossEntropyLoss(label_smoothing=0.05)
    for _ in range(epochs):
        model.train()
        order = torch.randperm(len(yt))
        for i in range(0, len(yt), 32):
            batch = order[i : i + 32]
            optimizer.zero_grad()
            loss = loss_fn(model(augment(xt[batch], mirror_rate)), yt[batch])
            loss.backward()
            optimizer.step()
            scheduler.step()
    model.eval()
    return model


@torch.no_grad()
def predict(model: nn.Module, X: np.ndarray) -> np.ndarray:
    return torch.softmax(model(torch.tensor(X)), dim=-1).numpy()


def person_folds(signers: np.ndarray, folds: int = 4) -> list[list[str]]:
    """Divide as pessoas em grupos de teste (cada pessoa fica no teste uma vez)."""
    people = sorted({str(p) for p in signers})
    folds = max(2, min(folds, len(people)))
    return [people[i::folds] for i in range(folds)]


MIN_THRESHOLD = 0.5
TARGET_ACCURACY = 0.975


def threshold_from_curve(curve: list[dict], target: float = TARGET_ACCURACY) -> float:
    """Menor limite ≥ MIN_THRESHOLD em que ≥ target das respostas dadas estão certas.

    Conservador de propósito: a validação usa vídeos com fundo verde; na câmera real
    o modelo erra mais com a mesma confiança, e o app não deve "chutar".
    """
    good = [c for c in curve if c["threshold"] >= MIN_THRESHOLD and c["accuracy_answered"] >= target and c["coverage"] > 0]
    return good[0]["threshold"] if good else curve[-1]["threshold"]


def choose_threshold(probs: np.ndarray, y: np.ndarray, target: float = TARGET_ACCURACY) -> dict:
    """Curva limite × (cobertura, acurácia das respostas) e o limite escolhido."""
    conf, pred = probs.max(axis=1), probs.argmax(axis=1)
    curve = []
    for t in np.round(np.arange(0.3, 0.96, 0.05), 2):
        accepted = conf >= t
        coverage = float(accepted.mean())
        acc = float((pred[accepted] == y[accepted]).mean()) if accepted.any() else 0.0
        curve.append({"threshold": float(t), "coverage": round(coverage, 3), "accuracy_answered": round(acc, 3)})
    return {"threshold": threshold_from_curve(curve, target), "target_accuracy": target,
            "min_threshold": MIN_THRESHOLD, "curve": curve}


def evaluate(kind: str, data: dict) -> dict:
    X, y, signers = data["X"], data["y"], data["signer"]
    all_probs = np.zeros((len(y), len(LABELS)), dtype=np.float32)
    per_fold = []
    for fold, test_people in enumerate(person_folds(signers)):
        test = np.isin(signers, test_people)
        started = time.perf_counter()
        model = train_model(kind, X[~test], y[~test], seed=SEED + fold)
        probs = predict(model, X[test])
        all_probs[test] = probs
        acc = float((probs.argmax(1) == y[test]).mean())
        per_fold.append({"test_people": test_people, "accuracy": round(acc, 4),
                         "train_seconds": round(time.perf_counter() - started, 1)})
        print(f"  {kind} rodada {fold + 1}: pessoas de teste {test_people} → acurácia {acc:.3f}", flush=True)
    pred = all_probs.argmax(1)
    sign_mask = y != LABELS.index(NONE_LABEL)
    cm = confusion_matrix(y, pred, labels=list(range(len(LABELS))))
    confused = []
    for i in range(len(LABELS)):
        for j in range(len(LABELS)):
            if i != j and cm[i, j] > 0:
                confused.append({"true": LABELS[i], "predicted": LABELS[j], "count": int(cm[i, j])})
    confused.sort(key=lambda c: -c["count"])
    per_person = {str(p): round(float((pred[signers == p] == y[signers == p]).mean()), 4) for p in sorted(set(signers))}
    return {
        "model": kind,
        "accuracy_unseen_people": round(float((pred == y).mean()), 4),
        "accuracy_signs_only": round(float((pred[sign_mask] == y[sign_mask]).mean()), 4),
        "accuracy_by_fold": per_fold,
        "accuracy_by_person": per_person,
        "most_confused": confused[:10],
        "confusion_matrix": cm.tolist(),
        "threshold": choose_threshold(all_probs, y),
    }


def plot_confusion(result: dict, path: Path) -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    cm = np.array(result["confusion_matrix"], dtype=float)
    norm = cm / np.maximum(cm.sum(axis=1, keepdims=True), 1)
    fig, ax = plt.subplots(figsize=(9, 8))
    ax.imshow(norm, cmap="Blues", vmin=0, vmax=1)
    ax.set_xticks(range(len(LABELS)), LABELS, rotation=70, fontsize=8)
    ax.set_yticks(range(len(LABELS)), LABELS, fontsize=8)
    ax.set_xlabel("Previsto")
    ax.set_ylabel("Verdadeiro")
    ax.set_title(f"{result['model']}: acurácia em pessoas não vistas = {result['accuracy_unseen_people']:.1%}")
    for i in range(len(LABELS)):
        for j in range(len(LABELS)):
            if cm[i, j]:
                ax.text(j, i, int(cm[i, j]), ha="center", va="center", fontsize=6,
                        color="white" if norm[i, j] > 0.5 else "black")
    fig.tight_layout()
    path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(path, dpi=120)
    plt.close(fig)


def main() -> None:
    torch.set_num_threads(max(1, torch.get_num_threads()))
    data = build()
    people = sorted({str(p) for p in data["signer"]})
    print(f"{len(data['y'])} amostras, {len(people)} pessoas: {people}", flush=True)
    results = {kind: evaluate(kind, data) for kind in MODELS}
    best = max(results.values(), key=lambda r: r["accuracy_unseen_people"])["model"]
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    for kind, result in results.items():
        plot_confusion(result, ROOT / "docs" / "images" / f"confusion-{kind}.png")
    report = {"labels": LABELS, "samples": int(len(data["y"])), "people": people,
              "best_model": best, "results": results}
    (ARTIFACTS / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Melhor: {best}", flush=True)
    final = train_model(best, data["X"], data["y"])
    torch.save({"kind": best, "state": final.state_dict()}, ARTIFACTS / "final.pt")
    print("Modelo final (todas as pessoas) salvo em ml/artifacts/final.pt", flush=True)


if __name__ == "__main__":
    main()
