"""The prediction must come from the newest check-in, not from the last training pair."""
from __future__ import annotations

from datetime import date, timedelta

from app.features import FEATURE_COLS, latest_feature_row
from app.model import train_and_predict

from .conftest import consecutive_checkins, make_checkin

SLEEP = FEATURE_COLS.index("sleep_hours")


def history(last_sleep: float):
    """40 days where each day's mood and energy follow the night before, then one newest day."""
    sleeps = [4.0 if (i * 7) % 5 < 2 else 9.0 for i in range(40)] + [last_sleep]
    out, prev = [], 9.0
    for i, sleep in enumerate(sleeps):
        score = 2.0 if prev < 6 else 5.0
        day = (date(2024, 1, 1) + timedelta(days=i)).isoformat()
        out.append(make_checkin(day, mood=score, energy=score, sleep_hours=sleep))
        prev = sleep
    return out


def test_newest_night_changes_the_prediction():
    short = train_and_predict(history(4.0)).prediction
    long = train_and_predict(history(9.0)).prediction
    assert short is not None and long is not None
    assert long.mood - short.mood > 1.0
    assert long.energy - short.energy > 1.0


def test_row_is_the_newest_day_whatever_the_order():
    checkins = consecutive_checkins(5, sleep_hours=7.0) + [make_checkin("2024-01-06", sleep_hours=3.0)]
    assert latest_feature_row(list(reversed(checkins)))[0, SLEEP] == 3.0


def test_unlogged_value_uses_the_training_median():
    checkins = consecutive_checkins(5, sleep_hours=6.5) + [make_checkin("2024-01-06", sleep_hours=None)]
    assert latest_feature_row(checkins)[0, SLEEP] == 6.5


def test_never_logged_feature_does_not_crash():
    row = latest_feature_row(consecutive_checkins(5, sleep_hours=None))
    assert row.shape == (1, len(FEATURE_COLS))
    assert row[0, SLEEP] == 0.0
