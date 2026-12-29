"""Local-only verification of the optional phone preview."""
from http.server import ThreadingHTTPServer
from threading import Thread
import unittest
from urllib.error import HTTPError
from urllib.request import urlopen
from phone_preview import ASSETS, Preview


class PreviewTests(unittest.TestCase):
    def test_allowlist(self):
        with ThreadingHTTPServer(("127.0.0.1", 0), Preview) as server:
            host = f"http://127.0.0.1:{server.server_port}"
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                for path in ASSETS:
                    with urlopen(host + path, timeout=3) as res:
                        self.assertTrue(res.read())
                for path in ("/capture.py", "/client.json", "/.git/config", "/../index.html"):
                    with self.assertRaises(HTTPError) as result:
                        urlopen(host + path, timeout=3)
                    with result.exception as response:
                        self.assertEqual(response.code, 404)
            finally:
                server.shutdown()
                thread.join()
