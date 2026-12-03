"""Monta o conjunto de treino a partir dos pontos extraídos da MINDS-Libras.

Cada vídeo vira uma amostra do sinal (o vídeo inteiro, pré-processado para 40
quadros). A classe "nenhum sinal" vem dos trechos parados do começo ou do fim
dos vídeos (antes de a pessoa começar e depois de terminar o sinal).
"""

from __future__ import annotations

import random
from pathlib import Path

import numpy as np

from .landmarks import to_frames
from .minds import OUT, SIGNS
from .preprocess import FRAMES, PREPROCESS_VERSION, features_for, preprocess_sequence

NONE_LABEL = "Nenhum sinal"
LABELS = [*SIGNS, NONE_LABEL]
# Fração do vídeo usada como trecho parado (começo ou fim) para "nenhum sinal".
REST_FRACTION = 0.18
MIN_REST_FRAMES = 6


def _aspect(data) -> float:
    return float(data["width"]) / float(data["height"])


def _rest_segment(frames: list[dict], rng: random.Random) -> list[dict]:
    k = max(MIN_REST_FRAMES, round(len(frames) * REST_FRACTION))
    return frames[:k] if rng.random() < 0.5 else frames[-k:]


def cache_path(version: int) -> Path:
    return OUT.parent / f"minds-features-v{version}.npz"


def build(force: bool = False, seed: int = 7, version: int = PREPROCESS_VERSION) -> dict[str, np.ndarray]:
    """X (N, 40, features), y (N,), signer (N,), video (N,). Guarda em cache."""
    cache = cache_path(version)
    if cache.exists() and not force:
        cached = np.load(cache, allow_pickle=False)
        return {k: cached[k] for k in cached.files}
    rng = random.Random(seed)
    xs, ys, signers, videos = [], [], [], []
    none_pool: list[tuple[np.ndarray, str, str]] = []
    files = sorted(OUT.glob("Sinalizador*/*.npz"))
    if not files:
        raise FileNotFoundError(f"nenhum .npz em {OUT}; rode `python -m sinalsaude_ml.minds` antes")
    for path in files:
        data = np.load(path, allow_pickle=False)
        frames = to_frames(data)
        signer = str(data["signer"])
        sample = preprocess_sequence(frames, _aspect(data), version=version)
        if sample is None:
            continue
        xs.append(sample)
        ys.append(LABELS.index(str(data["sign"])))
        signers.append(signer)
        videos.append(path.stem)
        rest = preprocess_sequence(_rest_segment(frames, rng), _aspect(data), version=version)
        if rest is not None:
            none_pool.append((np.asarray(rest, dtype=np.float32), signer, path.stem))
    # "Nenhum sinal": cerca de 3 vezes o tamanho médio de uma classe de sinal.
    per_class = len(xs) / len(SIGNS)
    rng.shuffle(none_pool)
    for rest, signer, video in none_pool[: round(3 * per_class)]:
        xs.append(rest)
        ys.append(LABELS.index(NONE_LABEL))
        signers.append(signer)
        videos.append(f"{video}#parado")
    out = {
        "X": np.asarray(xs, dtype=np.float32),
        "y": np.asarray(ys, dtype=np.int64),
        "signer": np.asarray(signers),
        "video": np.asarray(videos),
    }
    assert out["X"].shape[1:] == (FRAMES, features_for(version))
    np.savez_compressed(cache, **out)
    return out


if __name__ == "__main__":
    data = build(force=True)
    counts = np.bincount(data["y"], minlength=len(LABELS))
    print(f"{len(data['y'])} amostras, {len(set(data['signer']))} pessoas")
    for label, count in zip(LABELS, counts):
        print(f"  {label}: {count}")
