"""Pré-processamento dos pontos para o modelo de sinais.

ATENÇÃO: espelho de src/features/signs/preprocess.ts. Os dois precisam dar o MESMO
resultado; o teste de paridade compara os dois usando tests/fixtures/preprocess/.
Mudou aqui, mude lá e rode `python -m sinalsaude_ml.make_fixtures`.

Formato de um quadro (dicionário):
    {"pose": [[x, y, z, visibility] * 33] ou None,
     "leftHand": [[x, y, z] * 21] ou None,
     "rightHand": [[x, y, z] * 21] ou None}
"""

from __future__ import annotations

import math
from typing import Optional

# Versão 1: corpo + mãos (modelo publicado). Versão 2: + rosto (ver abaixo).
PREPROCESS_VERSION = 1
FACE_VERSION = 2
VERSIONS = (1, 2)
FRAMES = 40
POSE_POINTS = (0, 11, 12, 13, 14, 15, 16)  # nariz, ombros, cotovelos, punhos
HAND_POINTS = 21
FEATURES = (len(POSE_POINTS) + 2 * HAND_POINTS) * 2 + 2

# Versão 2 — o rosto, para sinais feitos na testa, na boca, na bochecha…:
# 1. olhos, orelhas e cantos da boca (MediaPipe Pose), no mesmo sistema dos ombros;
# 2. punho e pontas do polegar, indicador e médio de cada mão em relação ao NARIZ,
#    na escala do rosto (distância entre as orelhas), limitados a ±FACE_CLIP. Assim
#    "mão no queixo" dá o mesmo número em pessoas de rosto grande ou pequeno.
FACE_POINTS = (2, 5, 7, 8, 9, 10)  # olho esq./dir., orelha esq./dir., boca esq./dir.
NEAR_FACE_POINTS = (0, 4, 8, 12)  # punho, polegar, indicador, médio
FACE_CLIP = 3.0
NOSE, LEFT_EAR, RIGHT_EAR = 0, 7, 8
MIN_FACE_VISIBILITY = 0.5


def features_for(version: int) -> int:
    if version == 1:
        return FEATURES
    if version == 2:
        return FEATURES + len(FACE_POINTS) * 2 + 2 * len(NEAR_FACE_POINTS) * 2
    raise ValueError(f"versão de pré-processamento desconhecida: {version}")

LEFT_SHOULDER = 11
RIGHT_SHOULDER = 12
MIN_SHOULDER_VISIBILITY = 0.5

Reference = Optional[tuple[tuple[float, float], float]]


def shoulder_frame(pose, aspect: float) -> Reference:
    if not pose or len(pose) <= RIGHT_SHOULDER:
        return None
    left, right = pose[LEFT_SHOULDER], pose[RIGHT_SHOULDER]
    if left[3] < MIN_SHOULDER_VISIBILITY or right[3] < MIN_SHOULDER_VISIBILITY:
        return None
    lx, rx = left[0] * aspect, right[0] * aspect
    scale = math.hypot(lx - rx, left[1] - right[1])
    if not scale > 1e-6:
        return None
    return ((lx + rx) / 2, (left[1] + right[1]) / 2), scale


def face_frame(pose, aspect: float) -> Reference:
    """Centro = nariz; escala = distância entre as orelhas (com a proporção da imagem)."""
    if not pose or len(pose) <= RIGHT_EAR:
        return None
    nose, left, right = pose[NOSE], pose[LEFT_EAR], pose[RIGHT_EAR]
    if min(nose[3], left[3], right[3]) < MIN_FACE_VISIBILITY:
        return None
    scale = math.hypot((left[0] - right[0]) * aspect, left[1] - right[1])
    if not scale > 1e-6:
        return None
    return (nose[0] * aspect, nose[1]), scale


def _clip(value: float) -> float:
    return max(-FACE_CLIP, min(FACE_CLIP, value))


def face_features(frame: dict, aspect: float, reference: Reference, face: Reference) -> list[float]:
    """O bloco extra da versão 2 (sem rosto conhecido ou sem a mão: zeros)."""
    (cx, cy), scale = reference
    out: list[float] = []
    pose = frame.get("pose")
    for index in FACE_POINTS:
        point = pose[index] if pose and index < len(pose) else None
        if point is None:
            out.extend((0.0, 0.0))
        else:
            out.extend(((point[0] * aspect - cx) / scale, (point[1] - cy) / scale))
    for key in ("leftHand", "rightHand"):
        hand = frame.get(key)
        for i in NEAR_FACE_POINTS:
            if hand is None or face is None:
                out.extend((0.0, 0.0))
            else:
                (fx, fy), fs = face
                out.extend((_clip((hand[i][0] * aspect - fx) / fs), _clip((hand[i][1] - fy) / fs)))
    return out


def frame_features(frame: dict, aspect: float, reference: Reference) -> list[float]:
    if reference is None:
        raise ValueError("sem referência dos ombros")
    (cx, cy), scale = reference
    out: list[float] = []

    def push(point) -> None:
        if point is None:
            out.extend((0.0, 0.0))
        else:
            out.extend(((point[0] * aspect - cx) / scale, (point[1] - cy) / scale))

    pose = frame.get("pose")
    for index in POSE_POINTS:
        push(pose[index] if pose and index < len(pose) else None)
    for key in ("leftHand", "rightHand"):
        hand = frame.get(key)
        for i in range(HAND_POINTS):
            push(hand[i] if hand else None)
    out.append(1.0 if frame.get("leftHand") else 0.0)
    out.append(1.0 if frame.get("rightHand") else 0.0)
    return out


def resample(sequence: list[list[float]], target: int = FRAMES) -> list[list[float]]:
    if not sequence:
        return []
    if len(sequence) == 1:
        return [list(sequence[0]) for _ in range(target)]
    out = []
    for t in range(target):
        position = t * (len(sequence) - 1) / (target - 1)
        i = math.floor(position)
        j = min(i + 1, len(sequence) - 1)
        w = position - i
        a, b = sequence[i], sequence[j]
        out.append([va * (1 - w) + vb * w for va, vb in zip(a, b)])
    return out


def preprocess_sequence(frames: list[dict], aspect: float, target: int = FRAMES, version: int = PREPROCESS_VERSION):
    features_for(version)  # versão desconhecida: erro
    reference: Reference = None
    face: Reference = None
    vectors: list[list[float]] = []
    for frame in frames:
        reference = shoulder_frame(frame.get("pose"), aspect) or reference
        face = face_frame(frame.get("pose"), aspect) or face
        if reference is None:
            continue
        vector = frame_features(frame, aspect, reference)
        if version == FACE_VERSION:  # o bloco do rosto vai antes das 2 flags de mão
            vector[-2:-2] = face_features(frame, aspect, reference, face)
        vectors.append(vector)
    if not vectors:
        return None
    return resample(vectors, target)
