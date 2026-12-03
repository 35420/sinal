"""Exporta o modelo final para ONNX e gera o arquivo de teste de inferência.

Saídas:
    public/models/libras_signs.onnx    modelo usado pelo app (onnxruntime-web)
    public/models/libras_signs.json    sinais, limite de confiança, versão, créditos
    tests/fixtures/inference/cases.json entradas sintéticas + probabilidades (Python),
                                        para o teste do app conferir o mesmo resultado

    ml/.venv/Scripts/python -m sinalsaude_ml.export
"""

from __future__ import annotations

import json
import time
from pathlib import Path

import numpy as np
import onnxruntime as ort
import torch

from .dataset import LABELS, NONE_LABEL
from .preprocess import FEATURES, FRAMES, PREPROCESS_VERSION
from .train import ARTIFACTS, MODELS

ROOT = Path(__file__).resolve().parents[2]
MODEL_OUT = ROOT / "public" / "models" / "libras_signs.onnx"
META_OUT = ROOT / "public" / "models" / "libras_signs.json"
FIXTURE_OUT = ROOT / "tests" / "fixtures" / "inference" / "cases.json"


def main() -> None:
    saved = torch.load(ARTIFACTS / "final.pt", weights_only=True)
    report = json.loads((ARTIFACTS / "report.json").read_text(encoding="utf-8"))
    kind = saved["kind"]
    model = MODELS[kind](len(LABELS))
    model.load_state_dict(saved["state"])
    model.eval()

    example = torch.zeros(1, FRAMES, FEATURES)
    MODEL_OUT.parent.mkdir(parents=True, exist_ok=True)
    torch.onnx.export(
        model,
        (example,),
        str(MODEL_OUT),
        input_names=["sequence"],
        output_names=["logits"],
        dynamic_axes={"sequence": {0: "batch"}, "logits": {0: "batch"}},
        opset_version=17,
        dynamo=False,
    )

    # Confere ONNX × PyTorch e mede a latência (processador deste computador).
    session = ort.InferenceSession(str(MODEL_OUT), providers=["CPUExecutionProvider"])
    rng = np.random.default_rng(11)
    inputs = rng.normal(0, 1, size=(6, FRAMES, FEATURES)).astype(np.float32)
    inputs[..., -2:] = rng.integers(0, 2, size=(6, FRAMES, 2))
    with torch.no_grad():
        torch_logits = model(torch.tensor(inputs)).numpy()
    onnx_logits = session.run(["logits"], {"sequence": inputs})[0]
    diff = float(np.abs(torch_logits - onnx_logits).max())
    assert diff < 1e-4, f"ONNX diferente do PyTorch: {diff}"
    single = inputs[:1]
    for _ in range(5):
        session.run(["logits"], {"sequence": single})
    started = time.perf_counter()
    runs = 50
    for _ in range(runs):
        session.run(["logits"], {"sequence": single})
    latency_ms = (time.perf_counter() - started) * 1000 / runs

    result = report["results"][kind]
    META_OUT.write_text(
        json.dumps(
            {
                "model": kind,
                "labels": LABELS,
                "noneLabel": NONE_LABEL,
                "threshold": result["threshold"]["threshold"],
                "frames": FRAMES,
                "features": FEATURES,
                "preprocessVersion": PREPROCESS_VERSION,
                "accuracyUnseenPeople": result["accuracy_unseen_people"],
                "trainedAt": time.strftime("%Y-%m-%d"),
                "dataset": "MINDS-Libras (Almeida, Rezende, Almeida, Toffolo, Guimarães, 2019), "
                "DOI 10.5281/zenodo.2667329, CC BY 4.0",
            },
            ensure_ascii=False,
            indent=1,
        ),
        encoding="utf-8",
    )

    probs = torch.softmax(torch.tensor(onnx_logits), dim=-1).numpy()
    FIXTURE_OUT.parent.mkdir(parents=True, exist_ok=True)
    FIXTURE_OUT.write_text(
        json.dumps(
            {"labels": LABELS, "inputs": inputs.round(6).tolist(), "probabilities": probs.tolist()},
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    # As entradas foram arredondadas no arquivo: recalcula as probabilidades com elas.
    rounded = np.asarray(json.loads(FIXTURE_OUT.read_text(encoding="utf-8"))["inputs"], dtype=np.float32)
    probs = torch.softmax(torch.tensor(session.run(["logits"], {"sequence": rounded})[0]), dim=-1).numpy()
    FIXTURE_OUT.write_text(
        json.dumps({"labels": LABELS, "inputs": rounded.tolist(), "probabilities": probs.tolist()}),
        encoding="utf-8",
    )

    size_kb = MODEL_OUT.stat().st_size / 1024
    latency = {"onnx_cpu_ms_per_sequence": round(latency_ms, 2), "model_kb": round(size_kb, 1),
               "onnx_vs_torch_max_diff": diff}
    (ARTIFACTS / "export.json").write_text(json.dumps(latency, indent=1), encoding="utf-8")
    print(f"{kind} exportado: {size_kb:.0f} KB, {latency_ms:.2f} ms por sinal (CPU), diferença {diff:.2e}")


if __name__ == "__main__":
    main()
