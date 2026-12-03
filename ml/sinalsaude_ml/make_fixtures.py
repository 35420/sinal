"""Gera tests/fixtures/preprocess/cases.json: entradas + saída esperada (Python).

O teste em TypeScript (src/features/signs/preprocess.parity.test.ts) lê o mesmo
arquivo e confere que o app calcula o mesmo resultado. Rodar de novo sempre que o
pré-processamento mudar:

    ml/.venv/Scripts/python -m sinalsaude_ml.make_fixtures
"""

from __future__ import annotations

import json
import random
from pathlib import Path

from .preprocess import VERSIONS, preprocess_sequence

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "tests" / "fixtures" / "preprocess" / "cases.json"


def to_lists(frame: dict) -> dict:
    """Formato do app ({x, y, z, visibility}) → listas, como o Python usa."""

    def pts(points, with_visibility):
        if not points:
            return None
        if with_visibility:
            return [[p["x"], p["y"], p["z"], p["visibility"]] for p in points]
        return [[p["x"], p["y"], p["z"]] for p in points]

    return {
        "pose": pts(frame.get("pose"), True),
        "leftHand": pts(frame.get("leftHand"), False),
        "rightHand": pts(frame.get("rightHand"), False),
    }


def synthetic_case(name, seed, n_frames, aspect, hand_dropout=0.0, bad_shoulders_until=0, bad_face_until=0):
    rng = random.Random(seed)

    def point(x, y, visibility=1.0):
        return {
            "x": round(x, 6),
            "y": round(y, 6),
            "z": round(rng.uniform(-0.1, 0.1), 6),
            "visibility": round(visibility, 6),
        }

    frames = []
    cx, cy, half = rng.uniform(0.4, 0.6), rng.uniform(0.45, 0.6), rng.uniform(0.08, 0.18)
    for t in range(n_frames):
        drift = 0.01 * t / max(n_frames, 1)
        pose = [point(cx + rng.uniform(-0.2, 0.2), cy + rng.uniform(-0.4, 0.3)) for _ in range(33)]
        visibility = 0.2 if t < bad_shoulders_until else 0.95
        pose[11] = point(cx + half + drift, cy, visibility)
        pose[12] = point(cx - half + drift, cy, visibility)
        if t < bad_face_until:  # rosto escondido: nariz e orelhas pouco visíveis
            for index in (0, 7, 8):
                pose[index] = point(pose[index]["x"], pose[index]["y"], 0.2)
        hands = {}
        for key in ("leftHand", "rightHand"):
            if rng.random() < hand_dropout:
                hands[key] = None
            else:
                hx, hy = cx + rng.uniform(-0.3, 0.3), cy + rng.uniform(-0.1, 0.3)
                hands[key] = [point(hx + rng.uniform(-0.05, 0.05), hy + rng.uniform(-0.05, 0.05)) for _ in range(21)]
        frames.append({"pose": pose, **hands})
    return {"name": name, "aspect": aspect, "target": 40, "frames": frames}


def build_cases() -> list[dict]:
    cases = [
        synthetic_case("16x9, mãos sempre visíveis, 50 quadros", 1, 50, 16 / 9),
        synthetic_case("4x3, mãos somem às vezes, 23 quadros", 2, 23, 4 / 3, hand_dropout=0.3),
        synthetic_case("ombros ruins no começo, 30 quadros", 3, 30, 16 / 9, bad_shoulders_until=5),
        synthetic_case("um quadro só", 4, 1, 16 / 9),
        synthetic_case("sem ombros em nenhum quadro", 5, 6, 16 / 9, bad_shoulders_until=99),
        synthetic_case("rosto escondido no começo, 20 quadros", 6, 20, 16 / 9, bad_face_until=7),
        synthetic_case("rosto nunca visível, 12 quadros", 7, 12, 4 / 3, bad_face_until=99),
    ]
    real = ROOT / "tests" / "fixtures" / "preprocess" / "real_sequence.json"
    if real.exists():
        cases.append(json.loads(real.read_text(encoding="utf-8")))
    out = []
    for version in VERSIONS:  # cada caso nas duas versões (1: sem rosto; 2: com rosto)
        for case in cases:
            frames = [to_lists(f) for f in case["frames"]]
            expected = preprocess_sequence(frames, case["aspect"], case["target"], version=version)
            out.append({**case, "name": f"v{version}: {case['name']}", "version": version, "expected": expected})
    return out


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    data = {"versions": list(VERSIONS), "cases": build_cases()}
    OUT.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    print(f"{len(data['cases'])} casos em {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
