"""Modelo de sinais que junta fontes gravadas de jeitos diferentes (usado em test_model.py).

Problema medido: no SignBank a pessoa descansa com as duas mãos na barriga (e a mão que não
sinaliza fica parada ali); no INES e na MINDS os braços ficam ao lado do corpo. No INES, 27%
dos sinais são feitos com a mão esquerda. Para o modelo antigo, o mesmo sinal em duas fontes
parecia outra coisa: 6% de acerto em sinais vistos só com outra pessoa.

`Canonical` deixa tudo igual antes de o modelo ver. Ela vai DENTRO do ONNX, então o app
não repete a conta:
1. mão em descanso (punho mais de REST_Y larguras de ombro abaixo dos ombros) = ausente;
2. se quem trabalha é a mão esquerda, espelha: o modelo só vê sinais de mão direita;
3. corta os quadros sem nenhuma mão levantada no começo e no fim, e estica de novo.

Entrada: (lote, quadros, 128), pré-processamento versão 2 (preprocess.py).
"""

from __future__ import annotations

import math

import torch
from torch import nn

from .preprocess import FRAMES, features_for
from .train import augment

# Medido nos vídeos (altura do punho, em larguras de ombro abaixo dos ombros): em descanso,
# 0,77 a 1,0 no SignBank e mais de 1,3 na MINDS; no ponto mais alto do sinal, 99% dos vídeos
# ficam acima de 0,54 (MINDS) a 0,91 (INES).
REST_Y = 0.8
# Sinal feito todo na barriga (menos que MIN_ACTIVE quadros acima de REST_Y): usa este.
REST_Y_LOW = 1.2
MIN_ACTIVE = 4
# A mão esquerda precisa trabalhar este tanto a mais para o sinal ser espelhado.
LEFT_RATIO = 1.3

FEATURES = features_for(2)
# Colunas de cada lado (esquerdo, direito), na ordem de preprocess.py.
HAND = (14, 56)  # 21 pontos × 2
ELBOW, WRIST = (6, 8), (10, 12)
NEAR = (110, 118)  # 4 pontos × 2, em relação ao nariz
FLAG = (126, 127)


def mirrored(x: torch.Tensor) -> torch.Tensor:
    """O mesmo que train.mirror, para qualquer número de quadros."""
    n, t = x.shape[0], x.shape[1]
    pairs = x[..., :126].reshape(n, t, 63, 2)
    order = [0, 2, 1, 4, 3, 6, 5, *range(28, 49), *range(7, 28), 50, 49, 52, 51, 54, 53, *range(59, 63), *range(55, 59)]
    pairs = pairs[:, :, order] * torch.tensor([-1.0, 1.0], device=x.device)
    return torch.cat([pairs.reshape(n, t, 126), x[..., [127, 126]]], -1)


class Canonical(nn.Module):
    def __init__(self, frames: int = FRAMES):
        super().__init__()
        self.frames = frames
        side = torch.zeros(2, FEATURES)  # colunas que somem quando a mão daquele lado descansa
        for s in range(2):
            for start, size in ((HAND[s], 42), (ELBOW[s], 2), (WRIST[s], 2), (NEAR[s], 8), (FLAG[s], 1)):
                side[s, start : start + size] = 1
        self.register_buffer("side", side)

    def raised(self, x: torch.Tensor, level: float) -> torch.Tensor:
        """(lote, quadros, 2): braço levantado, pela mão; se ela se perdeu, pelo punho do corpo."""
        out = []
        for s in range(2):
            seen = x[..., FLAG[s]] > 0.5
            hand, wrist = x[..., HAND[s] + 1], x[..., WRIST[s] + 1]
            out.append((seen & (hand < level)) | (~seen & (wrist < level) & (wrist.abs() > 1e-6)))
        return torch.stack(out, -1)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        t = x.shape[1]
        up = self.raised(x, REST_Y)
        few = up.any(-1).to(x.dtype).sum(1) < MIN_ACTIVE
        # (o onnxruntime não tem Where para verdadeiro/falso)
        up = (up | (few[:, None, None] & self.raised(x, REST_Y_LOW))).to(x.dtype)
        x = x * (1 - ((1 - up)[..., None] * self.side).sum(2))
        # Espelha quando a mão esquerda trabalha mais.
        work = up.sum(1)
        left = work[:, 0] > LEFT_RATIO * work[:, 1]
        x = torch.where(left[:, None, None], mirrored(x), x)
        # Corta o começo e o fim parados (sem mão levantada em quadro nenhum: fica tudo).
        active = up.amax(-1)
        steps = torch.arange(t, dtype=x.dtype, device=x.device)
        some = active.amax(1)
        first = (steps + (1 - active) * t).amin(1) * some
        last = (steps * active).amax(1) * some + (t - 1) * (1 - some)
        unit = torch.linspace(0, 1, self.frames, device=x.device)
        position = first[:, None] + (last - first)[:, None] * unit
        low = position.floor().clamp(0, t - 1)
        weight = (position - low)[..., None]
        i = low.long()
        j = (i + 1).clamp(max=t - 1)
        wide = x.shape[-1]
        a = x.gather(1, i[..., None].expand(-1, -1, wide))
        b = x.gather(1, j[..., None].expand(-1, -1, wide))
        return a * (1 - weight) + b * weight


def hand_shape(x: torch.Tensor) -> torch.Tensor:
    """Cada mão vista de perto: pontos em relação ao punho, no tamanho da própria mão."""
    n, t = x.shape[0], x.shape[1]
    out = []
    for start in HAND:
        hand = x[..., start : start + 42].reshape(n, t, 21, 2)
        local = hand[:, :, 1:] - hand[:, :, :1]
        reach = (local * local).sum(-1).clamp_min(1e-8).sqrt()
        size = torch.maximum(reach[..., 8], 0.4 * reach.amax(-1)).clamp_min(0.02)
        out.append((local / size[..., None, None]).reshape(n, t, 40))
    return torch.cat(out, -1)


class SignNet(nn.Module):
    """Transformer pequeno sobre a sequência já canônica (FRAMES × 128)."""

    def __init__(self, classes: int, dim: int = 128, layers: int = 2, heads: int = 4, shape: bool = True,
                 dropout: float = 0.2):
        super().__init__()
        self.shape = shape
        self.inp = nn.Linear(FEATURES + (80 if shape else 0), dim)
        self.pos = nn.Parameter(torch.zeros(1, FRAMES, dim))
        layer = nn.TransformerEncoderLayer(dim, heads, 2 * dim, dropout=dropout, batch_first=True, activation="gelu")
        self.encoder = nn.TransformerEncoder(layer, layers, enable_nested_tensor=False)
        self.out = nn.Sequential(nn.LayerNorm(dim), nn.Dropout(0.3), nn.Linear(dim, classes))
        nn.init.normal_(self.pos, std=0.02)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        if self.shape:
            x = torch.cat([x, hand_shape(x)], -1)
        return self.out(self.encoder(self.inp(x) + self.pos).mean(dim=1))


class FullModel(nn.Module):
    """O que vai para o app: normaliza, junta as redes e desconta a inclinação do treino.

    `bias`: quanto tirar de cada classe. Os sinais com muitos vídeos puxam a resposta para si.
    Devolve logaritmos; o softmax que o app já faz dá a chance de cada sinal.
    """

    def __init__(self, nets: list[nn.Module], bias: torch.Tensor):
        super().__init__()
        self.canonical, self.nets = Canonical(), nn.ModuleList(nets)
        self.register_buffer("bias", bias)

    def answer(self, x: torch.Tensor) -> torch.Tensor:
        """Sobre a sequência já canônica."""
        return torch.stack([net(x).softmax(-1) for net in self.nets]).mean(0).clamp_min(1e-9).log() - self.bias

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.answer(self.canonical(x))


def warp(x: torch.Tensor) -> torch.Tensor:
    """Velocidade diferente em cada exemplo, variando ao longo do sinal."""
    n, t, _ = x.shape
    speed = torch.exp(torch.randn(n, 1, 4) * 0.35)
    speed = nn.functional.interpolate(speed, size=t, mode="linear", align_corners=True)[:, 0]
    position = speed.cumsum(1)
    position = (position - position[:, :1]) / (position[:, -1:] - position[:, :1])
    start, end = torch.rand(n, 1) * 0.1, 1 - torch.rand(n, 1) * 0.1
    position = (start + position * (end - start)) * (t - 1)
    i = position.floor().long().clamp(0, t - 1)
    j = (i + 1).clamp(max=t - 1)
    w, rows = (position - i)[..., None], torch.arange(n)[:, None]
    return x[rows, i] * (1 - w) + x[rows, j] * w


def stronger(x: torch.Tensor) -> torch.Tensor:
    """Além de augment(): ritmo, mão perdida por uns quadros, mão maior ou menor e em outro lugar."""
    x = augment(warp(x)).clone()
    n, t, _ = x.shape
    for s, start in enumerate(HAND):
        hand = x[..., start : start + 42].reshape(n, t, 21, 2)
        seen = (hand != 0).any(-1, keepdim=True)
        wrist = hand[:, :, :1]
        moved = wrist + (hand - wrist) * (0.85 + 0.3 * torch.rand(n, 1, 1, 1)) + torch.randn(n, 1, 1, 2) * 0.05
        # O MediaPipe perde a mão por um instante, como na câmera de verdade.
        at, size = torch.rand(n, 1) * t, torch.rand(n, 1) * t * 0.2
        steps = torch.arange(t)[None]
        lost = (steps >= at) & (steps < at + size) & (torch.rand(n, 1) < 0.4)
        keep = (~lost).to(x.dtype)[..., None]
        x[..., start : start + 42] = torch.where(seen, moved, hand).reshape(n, t, 42) * keep
        x[..., NEAR[s] : NEAR[s] + 8] *= keep
        x[..., FLAG[s] : FLAG[s] + 1] *= keep
    return x


def fit(X: torch.Tensor, y: torch.Tensor, classes: int, epochs: int, seed: int, strong: bool = True,
        batch: int = 64, lr: float = 2e-3, **options) -> SignNet:
    """Treina sobre sequências já canônicas."""
    torch.manual_seed(seed)
    model = SignNet(classes, **options)
    optimizer = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=2e-2)
    scheduler = torch.optim.lr_scheduler.OneCycleLR(optimizer, max_lr=lr, total_steps=epochs * math.ceil(len(y) / batch))
    loss_fn = nn.CrossEntropyLoss(label_smoothing=0.1)
    change = stronger if strong else augment
    for _ in range(epochs):
        model.train()
        order = torch.randperm(len(y))
        for k in range(0, len(y), batch):
            chosen = order[k : k + batch]
            optimizer.zero_grad()
            loss_fn(model(change(X[chosen])), y[chosen]).backward()
            optimizer.step()
            scheduler.step()
    return model.eval()


@torch.no_grad()
def canonical(X: torch.Tensor, batch: int = 256) -> torch.Tensor:
    module = Canonical()
    return torch.cat([module(X[i : i + batch]) for i in range(0, len(X), batch)])
