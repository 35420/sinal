"""Fotos das mãos do alfabeto (tela "Ouvir"): recorta a mão e põe fundo branco.

Fonte: "Libras - Brazilian Sign Language", de Gabriel Braga (Kaggle, gabrielbraga2536),
licença ODbL, gravação de 2025-11-18 (F: 2025-11-05). O crédito aparece na tela e em Sobre.
H, J, K, X e Z têm movimento: aqui há só a forma da mão, e a tela avisa.

Passo a passo:
    ml/.venv/Scripts/python -m sinalsaude_ml.alphabet_images folha.png   # 6 candidatas por letra
    ml/.venv/Scripts/python -m sinalsaude_ml.alphabet_images             # grava as de CHOSEN
"""

from __future__ import annotations

import sys
from pathlib import Path

import cv2
import numpy as np

from .alphabet import DATA, LETTERS

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "alphabet"
SIZE = 240
CANDIDATES = 6
SHARPEST = 10
# Foto escolhida de cada letra (posição na gravação), conferida olhando a folha de
# candidatas e comparando com o vídeo da mesma letra no dicionário do INES.
CHOSEN: dict[str, int] = {
    "A": 35, "B": 5, "C": 9, "D": 29, "E": 11, "F": 20, "G": 33, "H": 0, "I": 14, "J": 1, "K": 20, "L": 29, "M": 16,
    "N": 14, "O": 46, "P": 8, "Q": 6, "R": 26, "S": 0, "T": 0, "U": 19, "V": 15, "W": 2, "X": 45, "Y": 1, "Z": 2,
}
# Na gravação de 18/11, o F foi feito como T (polegar na FRENTE do indicador). Nas outras
# gravações e no INES, o polegar do F fica atrás: usa a de 05/11, da mesma mão.
SESSION = {"F": "20251105"}


def photos(letter: str) -> list[Path]:
    day = SESSION.get(letter, "20251118")
    return sorted((DATA / "gabrielbraga2536/dados/dataset" / letter).glob(f"*_{day}_*.jpg"))


def cut(image: np.ndarray) -> tuple[np.ndarray, float]:
    """Mão com fundo branco e uma nota de limpeza (maior = melhor)."""
    scale = 3
    big = cv2.resize(image, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    h, w = big.shape[:2]
    ycrcb = cv2.cvtColor(cv2.GaussianBlur(big, (0, 0), 3), cv2.COLOR_BGR2YCrCb)
    # O fundo é azul-acinzentado e a pele, amarela: o Cb separa bem os dois.
    cb = ycrcb[..., 2]
    level, skin = cv2.threshold(cb, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
    sure = cv2.erode(skin, np.ones((15, 15), np.uint8))
    never = cv2.dilate(skin, np.ones((21, 21), np.uint8)) == 0
    mask = np.where(skin > 0, cv2.GC_PR_FGD, cv2.GC_PR_BGD).astype(np.uint8)
    mask[sure > 0] = cv2.GC_FGD
    mask[never] = cv2.GC_BGD
    cv2.grabCut(big, mask, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
    hand = np.isin(mask, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
    hand &= (cb < level + 4).astype(np.uint8)  # pedaço cinza do fundo não é pele
    count, parts, stats, _ = cv2.connectedComponentsWithStats(hand)
    if count < 2:
        return big, -1.0
    largest = 1 + int(stats[1:, cv2.CC_STAT_AREA].argmax())
    only = (parts == largest).astype(np.uint8)
    only = cv2.morphologyEx(only, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    alpha = cv2.GaussianBlur(only.astype(np.float32), (0, 0), 2)[..., None]
    out = (big * alpha + 255 * (1 - alpha)).astype(np.uint8)
    # Nota: contorno liso e sem encostar em cima ou dos lados.
    contours, _ = cv2.findContours(only, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    rough = sum(cv2.arcLength(c, True) for c in contours) / np.sqrt(only.sum() + 1)
    touches = only[0].mean() + only[: h // 2, 0].mean() + only[: h // 2, w - 1].mean()
    return out, float(-0.4 * rough - 5 * touches)


def square(image: np.ndarray) -> np.ndarray:
    """Recorta em volta da mão e centraliza num quadrado branco."""
    ys, xs = np.where(image.min(axis=2) < 245)
    part = image[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    h, w = part.shape[:2]
    side = round(max(h, w) * 1.08)
    canvas = np.full((side, side, 3), 255, np.uint8)
    # Pulso encostado embaixo: a mão "sai" da borda, em vez de flutuar cortada.
    top, left = side - h, (side - w) // 2
    canvas[top : top + h, left : left + w] = part
    return cv2.resize(canvas, (SIZE, SIZE), interpolation=cv2.INTER_AREA)


def ranked(letter: str) -> list[tuple[int, np.ndarray]]:
    images = [cv2.imread(str(p)) for p in photos(letter)]
    sharp = [cv2.Laplacian(cv2.cvtColor(i, cv2.COLOR_BGR2GRAY), cv2.CV_64F).var() for i in images]
    best = np.argsort(sharp)[::-1][:SHARPEST]  # recortar é lento: só as mais nítidas
    cuts = [(int(i), *cut(images[i])) for i in best]
    cuts.sort(key=lambda c: -c[2])
    return [(i, square(image)) for i, image, _ in cuts[:CANDIDATES]]


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    if len(sys.argv) > 1:
        rows = []
        for letter in LETTERS:
            row = []
            for index, image in ranked(letter):
                cv2.putText(image, f"{letter}{index}", (4, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 0, 220), 2)
                row.append(cv2.resize(image, (150, 150)))
            rows.append(np.hstack(row))
        half = (len(rows) + 1) // 2
        cv2.imwrite(sys.argv[1], np.hstack([np.vstack(rows[:half]), np.vstack(rows[half:])]))
        return
    OUT.mkdir(parents=True, exist_ok=True)
    total = 0
    for letter in LETTERS:
        image = square(cut(cv2.imread(str(photos(letter)[CHOSEN[letter]])))[0])
        target = OUT / f"{letter}.webp"
        ok, data = cv2.imencode(".webp", image, [cv2.IMWRITE_WEBP_QUALITY, 82])
        assert ok
        target.write_bytes(data.tobytes())
        total += len(data)
    print(f"{len(LETTERS)} imagens em {OUT} ({total / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
