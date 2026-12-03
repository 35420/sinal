import json
import math
from pathlib import Path

from sinalsaude_ml.make_fixtures import OUT, build_cases, to_lists
from sinalsaude_ml.preprocess import (
    FEATURES,
    FRAMES,
    VERSIONS,
    features_for,
    preprocess_sequence,
    resample,
)


def test_fixtures_are_up_to_date():
    """O arquivo de paridade foi gerado com este código (senão, rode make_fixtures)."""
    saved = json.loads(Path(OUT).read_text(encoding="utf-8"))
    assert saved["versions"] == list(VERSIONS)
    fresh = build_cases()
    assert [c["name"] for c in saved["cases"]] == [c["name"] for c in fresh]
    for a, b in zip(saved["cases"], fresh):
        if a["expected"] is None:
            assert b["expected"] is None
            continue
        for row_a, row_b in zip(a["expected"], b["expected"]):
            for va, vb in zip(row_a, row_b):
                assert math.isclose(va, vb, abs_tol=1e-9)


def test_shape():
    case = build_cases()[0]
    out = preprocess_sequence([to_lists(f) for f in case["frames"]], case["aspect"])
    assert len(out) == FRAMES
    assert all(len(row) == FEATURES for row in out)
    face = preprocess_sequence([to_lists(f) for f in case["frames"]], case["aspect"], version=2)
    assert features_for(2) == 128
    assert all(len(row) == 128 for row in face)
    assert [row[:-2][:98] for row in face] == [row[:98] for row in out]  # v1 continua igual no começo


def test_face_block_zero_without_face():
    case = [c for c in build_cases() if c["name"] == "v2: rosto nunca visível, 12 quadros"][0]
    for row in case["expected"]:
        assert all(v == 0 for v in row[-18:-2])  # mãos × nariz: sem rosto, zeros


def test_resample_linear():
    assert [r[0] for r in resample([[0.0], [10.0]], 5)] == [0, 2.5, 5, 7.5, 10]


def test_no_shoulders_returns_none():
    case = [c for c in build_cases() if c["name"] == "v1: sem ombros em nenhum quadro"][0]
    assert case["expected"] is None


def test_person_folds_cover_everyone_once():
    import numpy as np

    from sinalsaude_ml.train import person_folds

    signers = np.array(["01", "01", "07", "02", "12", "07"])
    folds = person_folds(signers, folds=4)
    flat = [p for fold in folds for p in fold]
    assert sorted(flat) == ["01", "02", "07", "12"]
    assert all(fold for fold in folds)
    assert len(person_folds(np.array(["01", "07"]), folds=4)) == 2
