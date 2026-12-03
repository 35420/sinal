"""Mãos descansando na barriga: mede quando o app dá o sinal por terminado (modo automático).

ATENÇÃO: segment() imita o segmenter.ts (REST_HEIGHT, REST_MOVE, REST_MS). Mudou lá, mude aqui.
Os vídeos acabam logo depois do sinal: o último quadro é repetido por 6 s (a pessoa parada).

    ml/.venv/Scripts/python -m sinalsaude_ml.rest_check
"""

from __future__ import annotations

import sys

import numpy as np

from .landmarks import to_frames
from .preprocess import shoulder_frame
from .segment_check import arm_up
from .test_model import INES_OUT, MINDS_OUT, SIGNBANK_OUT

ARM_DOWN, DOWN_MS, LOST_MS, MAX_MS = 1.2, 250, 800, 5000
REST_HEIGHT, REST_MOVE, REST_MS = 0.8, 0.15, 800
TAIL_S = 6


def wrists(frame: dict, ref, aspect: float) -> list[np.ndarray | None]:
    """Punho esquerdo e direito em larguras de ombro (None: não aparece)."""
    (cx, cy), scale = ref
    out = []
    for side, i in (("leftHand", 15), ("rightHand", 16)):
        hand, pose = frame[side], frame["pose"]
        p = hand[0] if hand else None
        if p is None and pose and pose[i][3] >= 0.5 and 0 <= pose[i][0] <= 1 and 0 <= pose[i][1] <= 1:
            p = pose[i]
        out.append(None if p is None else np.array([(p[0] * aspect - cx) / scale, (p[1] - cy) / scale]))
    return out


def far(a: np.ndarray | None, b: np.ndarray | None, limit: float) -> bool:
    return a is not None and b is not None and float(np.hypot(*(a - b))) > limit


def segment(frames: list[dict], fps: float, aspect: float, rest_ms: float | None) -> list[tuple[int, int, str]]:
    """(começo, fim, motivo) de cada sinal. rest_ms None: sem a regra do descanso."""
    frames, step = frames + [frames[-1]] * round(TAIL_S * fps), 1000 / fps
    ref = start = down = lost = anchor = None
    since = active = 0
    moved, found = False, []
    for i, frame in enumerate(frames):
        ref = shoulder_frame(frame["pose"], aspect) or ref
        if not ref:
            continue
        seen = bool(frame["leftHand"] or frame["rightHand"])
        up, places = arm_up(frame, ref, aspect, ARM_DOWN), wrists(frame, ref, aspect)
        shown = [p for p in places if p is not None]
        low = bool(shown) and all(p[1] > REST_HEIGHT for p in shown)
        anchor = anchor or [None, None]
        if not low or any(far(p, a, REST_MOVE) for p, a in zip(places, anchor)):
            anchor, since, moved = places, i, True
        else:
            anchor = [p if a is None else a for p, a in zip(places, anchor)]
        resting = rest_ms is not None and low and (i - since) * step >= rest_ms
        active = active + 1 if up and seen and not resting else 0
        down = None if up else i if down is None else down
        lost = None if seen else i if lost is None else lost
        if start is None:
            if active >= 3:
                start, moved = i, False
            continue
        why = None
        if resting:
            why = "parou"
        elif down is not None and i - down >= 2 and (i - down) * step >= DOWN_MS:
            why = "baixou"
        elif lost is not None and i - lost >= 2 and (i - lost) * step >= LOST_MS:
            why = "sumiu"
        elif (i - start) * step >= MAX_MS:
            why = "5 s"
        if why:
            if why != "parou" or moved:
                found.append((start, i, why))
            start, active = None, 0
    return found


def measure(paths: list, rest_ms: float | None) -> str:
    cut, rested, limit, nothing, waits = [], 0, 0, 0, []
    for path in paths:
        data = np.load(path)
        frames, fps = to_frames(data), float(data["fps"])
        aspect = float(data["width"]) / float(data["height"])
        found = segment(frames, fps, aspect, rest_ms)
        if not found:
            nothing += 1
            continue
        ref, places = None, []
        for frame in frames:
            ref = shoulder_frame(frame["pose"], aspect) or ref
            places.append(wrists(frame, ref, aspect) if ref else [None, None])
        # Fim do movimento: último quadro com um punho longe de onde ele termina.
        last = max((i for i, w in enumerate(places) if any(far(a, b, 0.3) for a, b in zip(w, places[-1]))), default=0)
        _, end, why = found[0]
        if why == "parou" and end < last - round(0.15 * fps):
            cut.append(path.stem)
        rested, limit = rested + (why == "parou"), limit + (why == "5 s")
        waits.append(max(0.0, (end - last) / fps))
    return (f"{len(paths)} vídeos; espera média {np.mean(waits):.2f} s; chegaram aos 5 s {limit}; "
            f"terminaram por descanso {rested}; cortados no meio {cut or 0}; sem trecho {nothing}")


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    sources = {
        "SignBank": sorted(SIGNBANK_OUT.glob("*.npz")),
        "INES": sorted(INES_OUT.glob("*.npz")),
        "MINDS": sorted(MINDS_OUT.glob("Sinalizador*/*.npz"))[::4],
    }
    for name, paths in sources.items():
        print(f"{name} sem a regra: {measure(paths, None)}")
        print(f"{name} com a regra: {measure(paths, REST_MS)}", flush=True)


if __name__ == "__main__":
    main()
