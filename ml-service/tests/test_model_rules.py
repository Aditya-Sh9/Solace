"""Rules of the model code that the wider tests in test_model.py don't pin down."""
from __future__ import annotations

import json

import numpy as np
import pytest

from app.main import health_check, predict
from app.model import (
    N_BOOTSTRAP, TRAIN_GATE, _bootstrap_direction_stable, _composite_confidence, _manual_cv_r2, _weighted_spearman, train_and_predict,
)
from app.schemas import PredictRequest

from .conftest import consecutive_checkins, synthetic_checkins


class TestCrossValidation:
    def test_too_few_rows_scores_zero(self):
        assert _manual_cv_r2(np.ones((3, 6)), np.array([1.0, 2.0, 3.0]), np.ones(3)) == 0.0

    def test_a_flat_target_scores_zero(self):
        X = np.random.RandomState(0).rand(20, 6)
        assert _manual_cv_r2(X, np.full(20, 3.0), np.ones(20)) == 0.0

    def test_a_real_signal_scores_well_and_noise_does_not(self):
        rng = np.random.RandomState(0)
        X = rng.rand(80, 6)
        assert _manual_cv_r2(X, 1 + 5 * X[:, 0], np.ones(80)) > 0.7
        assert _manual_cv_r2(X, rng.rand(80), np.ones(80)) < 0.2


class TestWeights:
    def test_recent_days_count_for_more(self):
        x = np.arange(8.0)
        y = np.array([4.0, 3, 2, 1, 5, 6, 7, 8])  # falls at first, rises later
        recent = np.array([1.0, 1, 1, 1, 50, 50, 50, 50])
        assert _weighted_spearman(x, y, recent) > _weighted_spearman(x, y, recent[::-1])

    def test_a_day_with_weight_three_counts_like_three_days(self):
        x, y, w = np.array([1.0, 2, 3, 4, 5]), np.array([2.0, 1, 4, 3, 5]), np.array([3, 1, 1, 2, 1])
        expected = np.corrcoef(np.repeat(x, w), np.repeat(y, w))[0, 1]  # x and y are already ranks
        assert _weighted_spearman(x, y, w.astype(float)) == pytest.approx(expected)

    def test_a_flat_target_has_no_correlation(self):
        assert _weighted_spearman(np.arange(5.0), np.ones(5), np.ones(5)) == 0.0

    def test_noise_is_not_called_stable_in_both_directions(self):
        X = np.random.RandomState(3).rand(30, 1)
        y = np.random.RandomState(4).rand(30)
        up, down = (_bootstrap_direction_stable(X, y, np.ones(30), 0, s) for s in (1.0, -1.0))
        assert N_BOOTSTRAP > 0 and not (up and down)


class TestConfidence:
    # The backend hides the card below 0.3, so these two decide who sees it.
    def test_enough_days_with_a_useless_model_stays_modest(self):
        assert _composite_confidence(50, 0.0, 0.0, 1.0) == pytest.approx(0.6)

    def test_a_barely_trained_model_is_hidden(self):
        assert _composite_confidence(TRAIN_GATE, 0.0, 0.0, 1.0) < 0.3

    def test_bad_scores_never_push_it_below_zero(self):
        assert _composite_confidence(14, -5.0, -5.0, 0.0) == 0.0

    def test_the_best_case_is_one(self):
        assert _composite_confidence(500, 1.0, 1.0, 1.0) == 1.0


class TestTrainAndPredict:
    def test_the_same_history_always_gives_the_same_answer(self):
        days = synthetic_checkins(40)
        assert train_and_predict(days) == train_and_predict(days)

    def test_order_does_not_matter(self):
        days = synthetic_checkins(40)
        assert train_and_predict(days[::-1]) == train_and_predict(days)

    def test_does_not_change_what_it_was_given(self):
        days = synthetic_checkins(20)
        before = [d.model_dump() for d in days]
        train_and_predict(days)
        assert [d.model_dump() for d in days] == before

    def test_only_mood_and_energy_logged_still_works(self):
        blank = {k: None for k in ["sleep_hours", "water_glasses", "sunlight_minutes", "stress_level", "food_group_count", "symptom_count"]}
        days = [d.model_copy(update=blank) for d in synthetic_checkins(30)]
        assert train_and_predict(days).patterns == []

    def test_the_answer_is_plain_json(self):
        # NaN is not JSON: the backend would throw the whole answer away.
        json.dumps(train_and_predict(synthetic_checkins(40)).model_dump(), allow_nan=False)


class TestEndpoints:
    def test_health(self):
        assert health_check() == {"status": "ok", "service": "solace-ml"}

    def test_predict_reports_how_many_days_it_was_given(self):
        assert predict(PredictRequest(checkins=consecutive_checkins(5))).n_samples == 5
