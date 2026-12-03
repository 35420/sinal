"""Alfabeto manual de Libras (soletrar letra por letra): junta as bases e extrai os pontos.

Bases (docs/SIGN_RECOGNITION.md, "Alfabeto"), em E:/sinalsaude-data/alfabeto/<dono>/dados:
- gabiru420 (MIT): pontos prontos, 21 letras paradas, 1 pessoa;
- heitorccf/librasign (GPL 3): pontos prontos, 26 letras, 1 pessoa;
- gabrielbraga2536 (ODbL): fotos, 26 letras, 4 gravações;
- larissadesouzacosta (Apache 2.0): fotos de 64 px, 21 letras, várias pessoas.

H, J, K, X e Z têm MOVIMENTO em Libras: aqui só há a forma da mão (foto).
O treino e as licenças estão em alphabet_train.py.

    ml/.venv/Scripts/python -m sinalsaude_ml.alphabet   # fotos → pontos (alfabeto/pontos.npz)
"""

from __future__ import annotations

import csv
import os
import re
import sys
from collections import Counter
from pathlib import Path

import numpy as np

DATA = Path(os.environ.get("SINALSAUDE_DATA", "E:/sinalsaude-data")) / "alfabeto"
OUT = DATA / "pontos.npz"
LETTERS = list("ABCDEFGHIJKLMNOPQRSTUVWXYZ")
MOVING = list("HJKXZ")
# As câmeras das bases de pontos prontos: x foi dividido pela largura e y pela altura.
CSV_ASPECT = 4 / 3


def from_csv():
    with open(DATA / "gabiru420/dados/dataset_libras.csv", encoding="utf-8") as f:
        for row in list(csv.reader(f))[1:]:
            yield "gabiru420", row[0], np.array(row[1:], dtype=float).reshape(21, 3) * [CSV_ASPECT, 1, CSV_ASPECT]
    for letter in LETTERS:
        with open(DATA / f"heitorccf/dados/landmarks/{letter}.csv", encoding="utf-8") as f:
            for row in csv.reader(f):
                if row:
                    yield "heitorccf", letter, np.array(row[:63], dtype=float).reshape(21, 3) * [CSV_ASPECT, 1, CSV_ASPECT]


def photos():
    """(gravação, letra, arquivo). gabrielbraga: 4 gravações, em grupos de ~50 fotos seguidas."""
    for letter in LETTERS:
        files = sorted((DATA / "gabrielbraga2536/dados/dataset" / letter).glob("*.jpg"))
        block, last = 0, None
        for f in files:
            m = re.search(r"_(\d{8})_(\d{2})(\d{2})(\d{2})_", f.name)
            t = (m[1], int(m[2]) * 3600 + int(m[3]) * 60 + int(m[4]))
            if last and (t[0] != last[0] or t[1] - last[1] > 120):
                block += 1  # parou mais de 2 minutos: outra gravação
            last = t
            yield f"gabrielbraga-{m[1]}", letter, f
    for split in ("train", "test"):
        for letter in LETTERS:
            for f in sorted((DATA / "larissadesouzacosta/dados" / split / letter).glob("*.png")):
                yield "larissadesouzacosta", letter, f


def extract() -> None:
    import cv2
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions
    from mediapipe.tasks.python.vision import HandLandmarker, HandLandmarkerOptions

    model = (DATA / "hand_landmarker.task").read_bytes()
    options = HandLandmarkerOptions(base_options=BaseOptions(model_asset_buffer=model), num_hands=1,
                                    min_hand_detection_confidence=0.3, min_hand_presence_confidence=0.3)
    source, letter, points = [], [], []
    for s, l, p in from_csv():
        source.append(s), letter.append(l), points.append(p)
    tried, found = Counter(), Counter()
    with HandLandmarker.create_from_options(options) as detector:
        for s, l, f in photos():
            image = cv2.imread(str(f))
            h, w = image.shape[:2]
            scale = max(1, round(320 / max(h, w)))
            image = cv2.resize(image, (w * scale, h * scale), interpolation=cv2.INTER_CUBIC)
            # Borda em volta: a mão enche a foto, e o detector precisa de espaço.
            pad = image.shape[0] // 2
            image = cv2.copyMakeBorder(image, pad, pad, pad, pad, cv2.BORDER_REPLICATE)
            H, W = image.shape[:2]
            result = detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(image, cv2.COLOR_BGR2RGB)))
            tried[s, l] += 1
            if not result.hand_landmarks:
                continue
            found[s, l] += 1
            aspect = W / H
            source.append(s), letter.append(l)
            points.append(np.array([[p.x * aspect, p.y, p.z * aspect] for p in result.hand_landmarks[0]]))
    np.savez_compressed(OUT, source=np.array(source), letter=np.array(letter), points=np.array(points, dtype=np.float32))
    for s in sorted({k[0] for k in tried}):
        n, ok = sum(v for k, v in tried.items() if k[0] == s), sum(v for k, v in found.items() if k[0] == s)
        low = {l: f"{found[s, l]}/{tried[s, l]}" for l in LETTERS if tried[s, l] and found[s, l] < 0.8 * tried[s, l]}
        print(f"{s}: mão achada em {ok}/{n} fotos; piores letras: {low}", flush=True)
    print(f"{len(points)} exemplos em {OUT}", flush=True)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    extract()
