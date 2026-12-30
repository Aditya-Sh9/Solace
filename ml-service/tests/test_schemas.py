from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.features import build_pairs
from app.schemas import CheckInPayload, PredictRequest, PredictResponse


class TestCheckInPayload:
    def test_only_the_date_is_required(self):
        c = CheckInPayload(date="2026-12-22")
        assert c.sleep_hours is None and c.mood_score is None and c.food_group_count is None

    # An unreadable date used to reach pandas and come back as a server error.
    @pytest.mark.parametrize("bad", ["", "yesterday", "2026-02-30", "2026-13-01", "22/12/2026"])
    def test_an_unreadable_date_is_refused_at_the_door(self, bad):
        with pytest.raises(ValidationError):
            CheckInPayload(date=bad)

    # "2026-1-5" sorts after "2026-01-30" as text, and the newest check-in is found by comparing text.
    @pytest.mark.parametrize("bad", ["2026-1-5", "20260105", "2026-W02-1", "2026-01-05T00:00:00"])
    def test_only_the_one_date_format_is_accepted(self, bad):
        with pytest.raises(ValidationError):
            CheckInPayload(date=bad)

    def test_a_good_date_comes_through_unchanged(self):
        assert CheckInPayload(date="2028-02-29").date == "2028-02-29"

    @pytest.mark.parametrize("field", ["sleep_hours", "mood_score", "symptom_count"])
    def test_words_are_not_numbers(self, field):
        with pytest.raises(ValidationError):
            CheckInPayload(date="2026-12-22", **{field: "lots"})

    def test_zero_is_kept_apart_from_unanswered(self):
        assert CheckInPayload(date="2026-12-22", sleep_hours=0).sleep_hours == 0


class TestRequestAndResponse:
    def test_no_checkins_is_a_valid_request(self):
        assert PredictRequest(checkins=[]).checkins == []

    def test_the_list_itself_is_required(self):
        with pytest.raises(ValidationError):
            PredictRequest()

    # backend/src/services/ml-client/schema.ts reads exactly these keys.
    def test_untrained_answer_has_the_shape_the_backend_expects(self):
        assert PredictResponse(trained=False, n_samples=3).model_dump() == {
            "trained": False, "n_samples": 3, "prediction": None, "patterns": [], "quality": None,
        }


class TestDatesInPairs:
    def test_month_year_and_leap_day_boundaries_are_consecutive(self):
        for a, b in [("2026-12-31", "2027-01-01"), ("2028-02-29", "2028-03-01"), ("2026-02-28", "2026-03-01")]:
            pair = [CheckInPayload(date=d, mood_score=3, energy_level=3) for d in (a, b)]
            assert len(build_pairs(pair)) == 1, (a, b)

    def test_the_same_day_twice_is_not_a_pair(self):
        assert build_pairs([CheckInPayload(date="2026-12-22", mood_score=m, energy_level=3) for m in (2, 5)]).empty
