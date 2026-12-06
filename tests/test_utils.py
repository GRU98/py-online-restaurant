import pytest

from app.utils import haversine_km, normalize_price, validate_email, validate_nickname


def test_haversine_zero_distance():
    assert haversine_km(50.0, 36.0, 50.0, 36.0) == 0


def test_haversine_known_distance():
    assert haversine_km(50.4501, 30.5234, 49.9935, 36.2304) == pytest.approx(410, rel=0.05)


@pytest.mark.parametrize("email", ["a@b.co", "user.name+tag@example.com"])
def test_validate_email_ok(email):
    assert validate_email(email)


@pytest.mark.parametrize("email", ["", "no-at.com", "a@b", "a@@b.com", "a" * 250 + "@b.com"])
def test_validate_email_bad(email):
    assert not validate_email(email)


@pytest.mark.parametrize("nick", ["Ivan", "Іван_2", "a b"])
def test_validate_nickname_ok(nick):
    assert validate_nickname(nick)


@pytest.mark.parametrize("nick", ["", "a", "x" * 31, "bad<nick>"])
def test_validate_nickname_bad(nick):
    assert not validate_nickname(nick)


def test_normalize_price():
    assert normalize_price("10.456") == 10.46
