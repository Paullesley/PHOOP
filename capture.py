"""Read-only Google Health v4 capture for the local dashboard. Python 3.11+."""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import secrets
import time
import webbrowser
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import Request, urlopen

HOME = Path(os.getenv("LOCALAPPDATA", Path.home())) / "TempoAir"
ROOT = "https://health.googleapis.com/v4/users/me/dataTypes/"
SCOPES = {
    "health_metrics_and_measurements": (
        "heart-rate", "heart-rate-variability", "oxygen-saturation",
        "respiratory-rate-sleep-summary", "daily-resting-heart-rate",
        "daily-heart-rate-variability", "daily-oxygen-saturation",
        "daily-respiratory-rate", "daily-sleep-temperature-derivations",
        "daily-heart-rate-zones"),
    "sleep": ("sleep",),
    "activity_and_fitness": ("steps", "exercise", "distance", "active-energy-burned",
                             "active-zone-minutes", "daily-vo2-max"),
}
def scope(category):
    return f"https://www.googleapis.com/auth/googlehealth.{category}.readonly"


def authorize(client):
    state = secrets.token_urlsafe(32)
    verifier = secrets.token_urlsafe(64)
    digest = hashlib.sha256(verifier.encode()).digest()
    challenge = base64.urlsafe_b64encode(digest).rstrip(b"=").decode()
    answer = {}

    class Callback(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass  # Never log authorization codes.

        def do_GET(self):
            url = urlsplit(self.path)
            args = parse_qs(url.query)
            if (url.path != "/" or self.headers.get("Host") != host
                    or args.get("state") != [state]):
                self.send_error(400)
                return
            answer["code"] = args.get("code", [None])[0]
            self.send_response(200)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Referrer-Policy", "no-referrer")
            self.end_headers()
            self.wfile.write(b"Return to Tempo in your terminal. You can close this tab.")

    with HTTPServer(("127.0.0.1", 0), Callback) as server:
        server.timeout = 1
        host = f"127.0.0.1:{server.server_port}"
        redirect = f"http://{host}/"
        common = dict(client_id=client["client_id"], redirect_uri=redirect)
        params = dict(**common, response_type="code", state=state, access_type="online",
                      scope=" ".join(map(scope, SCOPES)), code_challenge=challenge,
                      code_challenge_method="S256")
        print("Tempo reads vitals for charts, sleep for timelines and activity for the data audit.")
        print("A health snapshot is saved in plain text under", HOME)
        print("Google sign-in will open in your browser. No tokens are saved.")
        if not webbrowser.open("https://accounts.google.com/o/oauth2/v2/auth?" + urlencode(params)):
            raise SystemExit("No default browser available.")
        deadline = time.monotonic() + 300
        while not answer and time.monotonic() < deadline:
            server.handle_request()
    if not answer.get("code"):
        raise SystemExit("Sign-in cancelled or timed out.")
    fields = dict(**common, code=answer["code"], grant_type="authorization_code",
                  code_verifier=verifier)
    if client.get("client_secret"):
        fields["client_secret"] = client["client_secret"]
    with urlopen("https://oauth2.googleapis.com/token", urlencode(fields).encode(), timeout=30) as res:
        return json.load(res)


def bounds(kind, first, after):
    key = kind.replace("-", "_")
    def utc(d):
        return d.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
    if kind.startswith("daily-"):
        field, fmt = "date", lambda d: d.date().isoformat()
    elif kind == "exercise":
        field, fmt = "interval.civil_start_time", lambda d: d.isoformat(timespec="seconds")
    elif kind == "sleep":
        field, fmt = "interval.end_time", utc
    elif kind in ("steps", "distance", "active-energy-burned", "active-zone-minutes"):
        field, fmt = "interval.start_time", utc
    else:
        field, fmt = "sample_time.physical_time", utc
    return f'{key}.{field} >= "{fmt(first)}" AND {key}.{field} < "{fmt(after)}"'


def read_stream(kind, token, first, after):
    query = dict(filter=bounds(kind, first, after),
                 pageSize=25 if kind in ("sleep", "exercise") else 10000,
                 dataSourceFamily="users/me/dataSourceFamilies/google-wearables")
    seen = set()
    while True:
        method = "dataPoints:reconcile" if kind == "sleep" else "dataPoints"
        req = Request(ROOT + kind + "/" + method + "?" + urlencode(query),
                      headers={"Authorization": "Bearer " + token})
        for attempt in range(3):
            try:
                with urlopen(req, timeout=60) as res:
                    page = json.load(res)
                break
            except HTTPError as exc:
                if attempt == 2 or exc.code not in (429, 500, 502, 503, 504):
                    raise
                time.sleep(2 ** (attempt + 1))
        yield from page.get("dataPoints", [])
        cursor = page.get("nextPageToken")
        if not cursor:
            break
        if cursor in seen:
            raise ValueError("Repeated page token")
        seen.add(cursor)
        query["pageToken"] = cursor


def capture(auth, days, recovery=False):
    now = datetime.now()
    after = datetime.combine(now.date() + timedelta(days=1), datetime.min.time())
    first = after - timedelta(days=days)
    result = dict(format="tempo-air-v1", captured=now.astimezone().isoformat(),
                  first=first.date().isoformat(), family="google-wearables", streams={}, errors={})
    granted = auth.get("scope")
    for group, kinds in SCOPES.items():
        for kind in kinds:
            if granted is not None and scope(group) not in granted.split():
                result["errors"][kind] = "Permission omitted"
                continue
            try:
                start = first
                if recovery and kind in {"daily-resting-heart-rate", "daily-heart-rate-variability",
                                         "heart-rate-variability", "sleep"}:
                    # The 30th date covers pre-midnight windows of the oldest baseline night.
                    start = after - timedelta(days=30 if kind == "heart-rate-variability" else 29)
                points = list(read_stream(kind, auth["access_token"], start, after))
                result["streams"][kind] = points
                print(f"{kind}: {len(points):,} records")
                del points
            except HTTPError as exc:
                result["errors"][kind] = f"Google HTTP {exc.code}"
            except (URLError, TimeoutError, ValueError, OSError):
                result["errors"][kind] = "Incomplete request"
            if kind in result["errors"]:
                print(kind, result["errors"][kind])
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--recovery", action="store_true",
                        help="Include 28 prior nights of sleep, HRV and resting heart rate for recovery.")
    parser.add_argument("--days", type=int, choices=range(1, 8), default=2,
                        help="Local calendar days including today. Use 2 after the first night.")
    args = parser.parse_args()
    path = HOME / "client.json"
    if not path.is_file():
        raise SystemExit(f"Desktop OAuth configuration missing. See README.md and save it to {path}")
    try:
        client = json.loads(path.read_text(encoding="utf-8"))["installed"]
        auth = authorize(client)
        snapshot = capture(auth, args.days, args.recovery)
    except (KeyError, TypeError, ValueError):
        raise SystemExit("Check your Desktop OAuth JSON and authorization response.") from None
    except (URLError, OSError) as exc:
        raise SystemExit(f"Sign-in failed ({getattr(exc, 'code', 'connection error')}).") from None
    target = HOME / datetime.now().strftime("air-%Y%m%d-%H%M%S.json")
    with target.open("x", encoding="utf-8") as out:
        json.dump(snapshot, out, separators=(",", ":"))
    print("Open index.html and choose the top-right source button, then Import snapshot and select", target)


if __name__ == "__main__":
    main()
