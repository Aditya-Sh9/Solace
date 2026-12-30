from __future__ import annotations

import asyncio

import pytest
from fastapi import HTTPException

from app.auth import verify_api_key
from app.config import Settings, settings


def check(key: str) -> None:
    asyncio.run(verify_api_key(key))


@pytest.fixture(autouse=True)
def known_key(monkeypatch):
    monkeypatch.setattr(settings, "ml_api_key", "right-key")


class TestVerifyApiKey:
    def test_the_right_key_gets_in(self):
        check("right-key")

    @pytest.mark.parametrize("key", ["", "wrong", "right-ke", "right-key ", "RIGHT-KEY"])
    def test_anything_else_is_401(self, key):
        with pytest.raises(HTTPException) as err:
            check(key)
        assert err.value.status_code == 401

    # Headers can carry accented letters. That is a wrong key, not a crash.
    def test_a_key_with_accents_is_401_too(self):
        with pytest.raises(HTTPException) as err:
            check("clé")
        assert err.value.status_code == 401

    def test_the_error_does_not_reveal_the_key(self):
        with pytest.raises(HTTPException) as err:
            check("wrong")
        assert "right-key" not in str(err.value.detail)


class TestSettings:
    @pytest.mark.parametrize("value", [None, ""])
    def test_refuses_to_start_without_a_key(self, monkeypatch, value):
        monkeypatch.delenv("ML_API_KEY", raising=False)
        if value is not None:
            monkeypatch.setenv("ML_API_KEY", value)
        with pytest.raises(RuntimeError, match="ML_API_KEY"):
            Settings()

    def test_port_defaults_to_8000(self, monkeypatch):
        monkeypatch.setenv("ML_API_KEY", "k")
        monkeypatch.delenv("PORT", raising=False)
        assert Settings().port == 8000
        monkeypatch.setenv("PORT", "9001")
        assert Settings().port == 9001
