"""Extrai, de um vídeo, os pontos do corpo e das mãos com o MediaPipe Holistic.

Mesmo modelo (holistic_landmarker.task) e mesma versão (1.2.3) do app, em modo
VIDEO, com os quadros reduzidos para 640 px de largura (perto da câmera do app).
Guarda os pontos BRUTOS: o pré-processamento é feito depois (preprocess.py), assim
dá para mudar o pré-processamento sem extrair tudo de novo.
"""

from __future__ import annotations

from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import BaseOptions, vision

ROOT = Path(__file__).resolve().parents[2]
MODEL_PATH = ROOT / "public" / "models" / "holistic_landmarker.task"
PROCESS_WIDTH = 640
# Vídeos muito pequenos (ex.: dicionário do INES, 240 px) são ampliados antes:
# com 240 px o MediaPipe quase não acha as mãos; ampliando 3x, acha em todos os quadros.
MIN_PROCESS_WIDTH = 480
# Um quadro a cada FRAME_STRIDE (30 → 15 por segundo): metade do tempo e mais perto
# da taxa que o MediaPipe alcança num celular. A sequência é reamostrada para 40 depois.
FRAME_STRIDE = 2


def _create_landmarker():
    options = vision.HolisticLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=str(MODEL_PATH)),
        running_mode=vision.RunningMode.VIDEO,
    )
    return vision.HolisticLandmarker.create_from_options(options)


def _first(points):
    """Python devolve lista simples (uma pessoa) ou lista de listas: aceita os dois."""
    if not points:
        return None
    if hasattr(points[0], "x"):
        return points
    return points[0] if points[0] else None


def extract_video(path: Path, stride: int = FRAME_STRIDE) -> dict[str, np.ndarray]:
    """Pontos brutos de todos os quadros. NaN = não detectado naquele quadro."""
    capture = cv2.VideoCapture(str(path))
    if not capture.isOpened():
        raise RuntimeError(f"não abriu o vídeo: {path}")
    fps = capture.get(cv2.CAP_PROP_FPS) or 30.0
    poses, lefts, rights = [], [], []
    width = height = 0
    landmarker = _create_landmarker()
    try:
        index = 0
        while True:
            ok, bgr = capture.read()
            if not ok:
                break
            if index % stride:
                index += 1
                continue
            h, w = bgr.shape[:2]
            if w > PROCESS_WIDTH:
                bgr = cv2.resize(bgr, (PROCESS_WIDTH, round(h * PROCESS_WIDTH / w)), interpolation=cv2.INTER_AREA)
            elif w < MIN_PROCESS_WIDTH:
                scale = -(-PROCESS_WIDTH // w)  # inteiro, para cima: 240 px → 3x (2x não basta)
                bgr = cv2.resize(bgr, (w * scale, h * scale), interpolation=cv2.INTER_CUBIC)
            height, width = bgr.shape[:2]
            rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
            image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
            result = landmarker.detect_for_video(image, int(index * 1000 / fps))
            pose = _first(result.pose_landmarks)
            left = _first(result.left_hand_landmarks)
            right = _first(result.right_hand_landmarks)
            poses.append(
                [[p.x, p.y, p.z, p.visibility if p.visibility is not None else 1.0] for p in pose]
                if pose
                else np.full((33, 4), np.nan)
            )
            lefts.append([[p.x, p.y, p.z] for p in left] if left else np.full((21, 3), np.nan))
            rights.append([[p.x, p.y, p.z] for p in right] if right else np.full((21, 3), np.nan))
            index += 1
    finally:
        landmarker.close()
        capture.release()
    return {
        "pose": np.asarray(poses, dtype=np.float32).reshape(-1, 33, 4),
        "left": np.asarray(lefts, dtype=np.float32).reshape(-1, 21, 3),
        "right": np.asarray(rights, dtype=np.float32).reshape(-1, 21, 3),
        "fps": np.float32(fps / stride),
        "width": np.int32(width),
        "height": np.int32(height),
    }


def to_frames(data: dict[str, np.ndarray]) -> list[dict]:
    """Arrays do .npz → quadros no formato de preprocess.py."""
    frames = []
    for pose, left, right in zip(data["pose"], data["left"], data["right"]):
        frames.append(
            {
                "pose": None if np.isnan(pose).all() else pose.tolist(),
                "leftHand": None if np.isnan(left).all() else left.tolist(),
                "rightHand": None if np.isnan(right).all() else right.tolist(),
            }
        )
    return frames
