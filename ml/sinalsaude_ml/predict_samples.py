"""Previsões do Python para os vídeos de amostra (WebM), para comparar com o app.

O teste ponta a ponta tests/e2e/signs-real.spec.ts roda os mesmos vídeos no
navegador e confere se o app chega à mesma resposta.

    ml/.venv/Scripts/python -m sinalsaude_ml.predict_samples
"""

from __future__ import annotations

import json

import numpy as np
import onnxruntime as ort

from .export import META_OUT, MODEL_OUT
from .landmarks import extract_video, to_frames
from .minds import parse_video_name
from .preprocess import preprocess_sequence
from .to_webm import WEBM


def main() -> None:
    meta = json.loads(META_OUT.read_text(encoding="utf-8"))
    session = ort.InferenceSession(str(MODEL_OUT), providers=["CPUExecutionProvider"])
    out = {}
    for video in sorted(WEBM.glob("*.webm")):
        sign, _ = parse_video_name(video)
        data = extract_video(video)
        seq = preprocess_sequence(to_frames(data), float(data["width"]) / float(data["height"]))
        logits = session.run(["logits"], {"sequence": np.asarray([seq], dtype=np.float32)})[0][0]
        probs = np.exp(logits - logits.max())
        probs /= probs.sum()
        best = int(probs.argmax())
        label, confidence = meta["labels"][best], float(probs[best])
        if label == meta["noneLabel"] or confidence < meta["threshold"]:
            answer = None  # "Não reconheci"
        else:
            answer = label
        out[video.name] = {"truth": sign, "answer": answer, "best": label, "confidence": round(confidence, 4)}
        print(f"{video.name}: verdade={sign} python={answer} ({confidence:.2f})")
    (WEBM / "python_predictions.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
