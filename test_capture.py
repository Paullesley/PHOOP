"""Offline checks. No Google account, network access or personal data required."""
import io
import unittest
from datetime import datetime
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit
from urllib.error import HTTPError

import capture


class CaptureTests(unittest.TestCase):
    start = datetime(2026, 12, 27)
    end = datetime(2026, 12, 29)

    def test_filters(self):
        for kind, field in [
            ("sleep", "sleep.interval.end_time"), ("exercise", "exercise.interval.civil_start_time"),
            ("daily-resting-heart-rate", "daily_resting_heart_rate.date"),
            ("heart-rate", "heart_rate.sample_time.physical_time"), ("steps", "steps.interval.start_time")
        ]:
            result = capture.bounds(kind, self.start, self.end)
            self.assertTrue(result.startswith(field + " >= "))
            self.assertIn(" AND " + field + " < ", result)

    @patch("capture.urlopen")
    def test_pages(self, request):
        request.side_effect = [io.BytesIO(b'{"dataPoints":[1],"nextPageToken":"second"}'),
                               io.BytesIO(b'{"dataPoints":[2]}')]
        self.assertEqual(list(capture.read_stream("sleep", "stub", self.start, self.end)), [1, 2])
        req = request.call_args.args[0]
        self.assertEqual(req.get_method(), "GET")
        self.assertEqual(req.get_header("Authorization"), "Bearer stub")
        self.assertTrue(urlsplit(req.full_url).path.endswith("/sleep/dataPoints:reconcile"))
        params = parse_qs(urlsplit(req.full_url).query)
        self.assertEqual(params["pageSize"], ["25"])
        self.assertEqual(params["pageToken"], ["second"])
        self.assertEqual(params["dataSourceFamily"], ["users/me/dataSourceFamilies/google-wearables"])

    @patch("builtins.print")
    @patch("capture.read_stream", return_value=[])
    def test_recovery_history_only_for_needed_streams(self, read, _):
        capture.capture(dict(access_token="stub"), 2, recovery=True)
        widths = {kind: (end-start).days for kind, token, start, end in
                  (call.args for call in read.call_args_list)}
        self.assertEqual(widths["heart-rate"], 2)
        self.assertEqual(widths["sleep"], 29)
        self.assertEqual(widths["daily-heart-rate-variability"], 29)
        self.assertEqual(widths["daily-resting-heart-rate"], 29)
        self.assertEqual(widths["heart-rate-variability"], 30)
        self.assertEqual(widths["exercise"], 2)

    @patch("builtins.print")
    @patch("capture.read_stream")
    def test_errors_are_distinct(self, read, _):
        read.side_effect = [HTTPError("", 403, "Denied", None, None)] + [[]]*9
        result = capture.capture(dict(access_token="stub", scope=capture.scope("health_metrics_and_measurements")), 2)
        self.assertEqual(result["errors"]["heart-rate"], "Google HTTP 403")
        self.assertEqual(result["streams"]["oxygen-saturation"], [])
        self.assertEqual(result["errors"]["sleep"], "Permission omitted")
        self.assertEqual(len(result["streams"]) + len(result["errors"]), 17)
        self.assertNotIn("stub", str(result))


if __name__ == "__main__":
    unittest.main()
