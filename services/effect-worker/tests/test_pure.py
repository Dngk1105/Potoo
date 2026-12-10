import numpy as np
import pytest

from potoo_worker.benchmark import capacity_from_ms
from potoo_worker.compose import compose, mask_to_u8
from potoo_worker.lease import Lease


def test_compose_layout():
    rgb = np.full((360, 640, 3), 7, np.uint8)
    mask = np.zeros((360, 640), np.float32)
    mask[:, :320] = 1.0
    out = compose(rgb, mask)
    assert out.shape == (720, 640, 3)
    assert (out[:360] == 7).all()
    assert (out[360:, :320] == 255).all() and (out[360:, 320:] == 0).all()


def test_compose_rejects_wrong_size():
    with pytest.raises(ValueError):
        compose(np.zeros((100, 100, 3), np.uint8), np.zeros((360, 640)))


def test_mask_clip():
    m = mask_to_u8(np.array([-1.0, 0.5, 2.0], np.float32))
    assert m.tolist() == [0, 128, 255]


def test_lease_renew_and_expire():
    lease = Lease.start(100.0, seconds=5, renew_every=2)
    assert not lease.due(101.9) and lease.due(102.0)
    assert not lease.expired(104.9) and lease.expired(105.0)
    lease.renewed(104.0)
    assert not lease.expired(108.9) and lease.expired(109.0)


def test_capacity_at_least_one():
    assert capacity_from_ms(500, 24) == 1
    assert capacity_from_ms(5, 15, cores=8) == 74
