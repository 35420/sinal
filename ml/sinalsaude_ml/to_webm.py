"""Converte os vídeos de amostra (MP4/H.264) para WebM (VP8), 640 px de largura.

O Chromium usado nos testes não toca H.264; WebM toca. Os vídeos convertidos
ficam fora do projeto (E:/sinalsaude-data/minds-sample-webm) e servem para o teste
ponta a ponta "Testar com um vídeo".

    ml/.venv/Scripts/python -m sinalsaude_ml.to_webm
"""

from __future__ import annotations

from pathlib import Path

import cv2

from .minds import DATA, SAMPLES

WEBM = DATA / "minds-sample-webm"
WIDTH = 640


def convert(src: Path, dst: Path) -> None:
    capture = cv2.VideoCapture(str(src))
    fps = capture.get(cv2.CAP_PROP_FPS) or 30.0
    writer = None
    while True:
        ok, frame = capture.read()
        if not ok:
            break
        h, w = frame.shape[:2]
        frame = cv2.resize(frame, (WIDTH, round(h * WIDTH / w)), interpolation=cv2.INTER_AREA)
        if writer is None:
            writer = cv2.VideoWriter(str(dst), cv2.VideoWriter_fourcc(*"VP80"), fps, (frame.shape[1], frame.shape[0]))
            if not writer.isOpened():
                raise RuntimeError("OpenCV sem suporte a WebM (VP8)")
        writer.write(frame)
    capture.release()
    if writer is not None:
        writer.release()


def main() -> None:
    WEBM.mkdir(parents=True, exist_ok=True)
    for src in sorted(SAMPLES.glob("*.mp4")):
        dst = WEBM / f"{src.stem}.webm"
        if not dst.exists():
            convert(src, dst)
        print(f"{dst.name}: {dst.stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
