"""Montagem dos dados do modelo de teste: "Nenhum sinal", normalização e separação da prova (sem ler vídeos)."""

import random

import numpy as np
import torch

from sinalsaude_ml.preprocess import features_for
from sinalsaude_ml.sign_net import FLAG, HAND, WRIST, Canonical, FullModel, SignNet, mirrored
from sinalsaude_ml.test_model import ONLY_SIGNS, held_out, rest_segment
from sinalsaude_ml.train import mirror

ASPECT = 4 / 3


def frame(wrist_y: float | None) -> dict:
    """Pessoa de frente; ombros em y=0,4, a 0,3 de distância. wrist_y: altura da mão direita."""
    pose = [[0.5, 0.2, 0.0, 1.0] for _ in range(33)]
    pose[7], pose[8] = [0.55, 0.2, 0.0, 1.0], [0.45, 0.2, 0.0, 1.0]
    pose[11], pose[12] = [0.6, 0.4, 0.0, 1.0], [0.4, 0.4, 0.0, 1.0]
    pose[15] = [0.7, 0.95, 0.0, 1.0]
    pose[16] = [0.4, 0.95 if wrist_y is None else wrist_y, 0.0, 1.0]
    hand = None if wrist_y is None else [[0.4, wrist_y, 0.0] for _ in range(21)]
    return {"pose": pose, "leftHand": None, "rightHand": hand}


DOWN, UP = frame(None), frame(0.4)


def test_rest_comes_only_from_frames_with_hands_down():
    frames = [DOWN] * 8 + [UP] * 20 + [DOWN] * 10
    for seed in range(20):
        rest = rest_segment(frames, ASPECT, random.Random(seed))
        assert rest and all(f is DOWN for f in rest)


def test_rest_uses_the_only_end_that_is_still():
    for seed in range(10):
        rest = rest_segment([UP] * 20 + [DOWN] * 10, ASPECT, random.Random(seed))
        assert rest and all(f is DOWN for f in rest)


def test_tightly_cut_video_has_no_rest():
    """A mão levantada do primeiro ao último quadro: não existe trecho parado."""
    assert rest_segment([UP] * 30, ASPECT, random.Random(1)) is None
    assert "SignBank" in ONLY_SIGNS


def sample(left: list[float] | None, right: list[float] | None, frames: int = 40) -> torch.Tensor:
    """Sequência (1, quadros, 128) com cada mão na altura pedida em cada quadro (None = sem mão)."""
    x = torch.zeros(1, frames, features_for(2))
    for s, heights in enumerate((left, right)):
        if heights is None:
            continue
        side = 1.0 if s == 0 else -1.0  # a mão esquerda aparece à direita da imagem
        for t, y in enumerate(heights):
            hand = torch.arange(42).reshape(21, 2) * 0.004 * torch.tensor([side, 1.0]) + torch.tensor([side * 0.5, y])
            x[0, t, HAND[s] : HAND[s] + 42] = hand.flatten()
            x[0, t, WRIST[s] : WRIST[s] + 2] = hand[0]
            x[0, t, FLAG[s]] = 1
    return x


def test_hand_resting_on_the_belly_is_treated_as_absent():
    """O caso do SignBank: a mão que não sinaliza fica parada na barriga (altura 0,9)."""
    alone = Canonical()(sample(None, [0.2] * 40))
    resting = Canonical()(sample([0.9] * 40, [0.2] * 40))
    assert torch.allclose(alone, resting)


def test_left_handed_sign_becomes_the_right_handed_one():
    right = Canonical()(sample(None, [0.2] * 40))
    left = Canonical()(sample([0.2] * 40, None))
    assert right[0, 0, FLAG[1]] == 1
    assert torch.allclose(left, right, atol=1e-6)


def test_still_ends_are_cut():
    heights = [1.5] * 10 + [0.2 + 0.01 * i for i in range(20)] + [1.5] * 10
    out = Canonical()(sample(None, heights))[0]
    assert out.shape[0] == 40
    assert abs(float(out[0, WRIST[1] + 1]) - 0.2) < 0.005  # começa onde a mão já está levantada
    assert abs(float(out[-1, WRIST[1] + 1]) - 0.39) < 0.005
    assert bool((out[:, FLAG[1]] == 1).all())


def test_sign_made_low_is_not_erased():
    """Sinal feito todo na altura da barriga (menstruar, barriga): a mão continua lá."""
    out = Canonical()(sample(None, [1.0] * 40))
    assert bool((out[0, :, FLAG[1]] == 1).all())


def test_nobody_signing_does_not_break():
    out = Canonical()(sample(None, None))
    assert torch.isfinite(out).all()


def test_mirror_is_the_same_as_in_the_old_training():
    x = torch.randn(3, 40, features_for(2))
    assert torch.allclose(mirrored(x), mirror(x))


def test_nothing_from_the_test_source_stays_in_training():
    signer = np.array(["01", "02", "INES", "SignBank", "SignBank", "grav-P1"])
    train, test = held_out(signer, ["SignBank"])
    assert not set(signer[train]) & {"SignBank"}
    assert set(signer[test]) == {"SignBank"}


def test_bias_lowers_only_the_signs_with_many_videos():
    torch.manual_seed(4)
    net, x = SignNet(3).eval(), sample(None, [0.2] * 40)
    plain = FullModel([net], torch.zeros(3)).eval()(x).softmax(-1)[0]
    fair = FullModel([net], torch.tensor([1.0, 0.0, 0.0])).eval()(x).softmax(-1)[0]
    assert fair[0] < plain[0] and fair[1] > plain[1]
    assert torch.isclose(fair[1] / fair[2], plain[1] / plain[2])


def test_onnx_gives_the_same_answer(tmp_path):
    import onnxruntime as ort

    torch.manual_seed(3)
    model = FullModel([SignNet(5).eval(), SignNet(5).eval()], torch.tensor([1.0, 0, 0, 0, 0])).eval()
    path = str(tmp_path / "m.onnx")
    torch.onnx.export(model, (torch.zeros(2, 40, features_for(2)),), path, input_names=["sequence"], output_names=["logits"],
                      dynamic_axes={"sequence": {0: "batch"}, "logits": {0: "batch"}}, opset_version=17, dynamo=False)
    session = ort.InferenceSession(path, providers=["CPUExecutionProvider"])
    for x in (torch.cat([torch.randn(6, 40, features_for(2)), sample(None, [1.5] * 10 + [0.2] * 30), sample([0.9] * 40, None)]), sample(None, None)):
        with torch.no_grad():
            expected = model(x).softmax(-1).numpy()
        got = session.run(["logits"], {"sequence": x.numpy()})[0]
        assert np.abs(torch.tensor(got).softmax(-1).numpy() - expected).max() < 1e-4
