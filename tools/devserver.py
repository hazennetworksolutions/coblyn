"""Local dev server for the game (web/): a static file server that tells the browser not to cache.

The plain `python3 -m http.server` lets the browser keep ES modules cached, so after an edit a
reload can mix old and new modules (e.g. a new scene.js with an old models.js) and break the page.
Usage: python3 tools/devserver.py [port] [directory] [nginx headers snippet to apply]
"""
import functools
import http.server
import re
import sys
from pathlib import Path


EXTRA = []  # (name, value) pairs from an nginx headers snippet, to test the site with production headers


def load_nginx_headers(path):
    for line in Path(path).read_text().splitlines():
        m = re.match(r'\s*add_header\s+(\S+)\s+"(.*)"\s+always;', line)
        if m:
            EXTRA.append((m.group(1), m.group(2)))


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        self.send_header("Expires", "0")
        for k, v in EXTRA:
            self.send_header(k, v)
        super().end_headers()

    def log_message(self, fmt, *args):  # keep the console quiet
        pass


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5181
    root = sys.argv[2] if len(sys.argv) > 2 else str(Path(__file__).resolve().parent.parent / "web")
    if len(sys.argv) > 3:
        load_nginx_headers(sys.argv[3])
    handler = functools.partial(NoCache, directory=root)
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), handler) as srv:
        print(f"Coblyn dev server on http://localhost:{port}/ (no-cache) serving {root}", flush=True)
        srv.serve_forever()


if __name__ == "__main__":
    main()
