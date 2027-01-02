"""Serve only the Tempo front end over a trusted private LAN, on explicit launch."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from ipaddress import ip_address, ip_network
from pathlib import Path
import socket
from urllib.parse import urlsplit

BASE = Path(__file__).resolve().parent
ASSETS = {"/" + name: name for name in (
    "friends-core.js", "friends.js", "aurora.js", "friends.css",
    "muscles.js", "muscle-ui.js", "muscles.css", "ble/public/measurement.js", "live-heart.js",
    "index.html", "mobile.css", "style.css", "data.js", "model.js", "recovery.js", "app.js", "personal-tools.js", "training-tools.js", "daily-tools.js", "workout-drafts.js", "mobile.js", "README.md"
)}
ASSETS["/"] = "index.html"
MIME = {".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".md": "text/plain"}
PRIVATE = tuple(map(ip_network, ("192.168.0.0/16", "10.0.0.0/8", "172.16.0.0/12")))


class Preview(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        address, port = self.server.server_address
        if self.headers.get("Host") != f"{address}:{port}":
            self.send_error(403)
            return
        name = ASSETS.get(urlsplit(self.path).path)
        if not name:
            self.send_error(404)
            return
        path = BASE / name
        content = path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", MIME[path.suffix] + "; charset=utf-8")
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        self.wfile.write(content)


def main():
    addresses = [a for a in sorted(set(socket.gethostbyname_ex(socket.gethostname())[2]))
                 if any(ip_address(a) in net for net in PRIVATE)]
    if not addresses:
        raise SystemExit("Connect the PC and phone to the same private Wi-Fi network.")
    print("Tempo phone preview. Use trusted home Wi-Fi only.")
    print("Anyone on this network who can reach the URL can view the static app.")
    print("This is an HTTP preview. Use sample data. Personal entries stay in the phone browser.")
    for i, addr in enumerate(addresses, 1):
        print(f"{i}. {addr}")
    selection = input("Choose the home network number to start, or press Enter to cancel: ")
    if not selection.isdecimal() or not 1 <= int(selection) <= len(addresses):
        return
    address = addresses[int(selection)-1]
    with ThreadingHTTPServer((address, 8765), Preview) as server:
        print(f"Open http://{address}:8765/ in Safari on your iPhone.")
        print("Keep this window open. Press Ctrl+C to stop.")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
