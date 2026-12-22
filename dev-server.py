#!/usr/bin/env python3
"""Dev server for replica/: no caching + live reload.

  python3 dev-server.py            # serves replica/ on 0.0.0.0:8786

- Every response carries Cache-Control: no-store, so the browser never shows stale files.
- /__version changes when any .html/.css/.js/image in replica/ changes; pages ask for it every 1.5 s.
- Each HTML page gets a tiny script injected in the response (files on disk stay untouched).
  Every page (including the nav and content iframes) reloads itself; the app.html shell stays, so the open page is kept.
"""
import http.server, os, socketserver, sys, threading, time

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "replica")
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8786
EXTS = (".html", ".css", ".js", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".woff2")

BOOT = int(time.time())
state = {"v": 0}


def snapshot():
    out = {}
    for d, _, files in os.walk(ROOT):
        for f in files:
            if f.endswith(EXTS):
                p = os.path.join(d, f)
                try:
                    out[p] = os.stat(p).st_mtime_ns
                except OSError:
                    pass
    return out


def watcher():
    prev = snapshot()
    while True:
        time.sleep(0.5)
        cur = snapshot()
        if cur != prev:
            prev = cur
            state["v"] += 1


# The page asks for the version with short requests. A permanent stream per page would hold one of the six connections
# a browser allows per host, so a few open pages or iframes would leave none for the photos.
SNIPPET = """<script>(function(){if(/\\/app\\.html$/.test(location.pathname))return;var v='%s';
(function ask(){setTimeout(function(){if(document.hidden)return ask();
fetch('/__version').then(function(r){return r.text()}).then(function(n){if(n!==v)location.reload();else ask();},ask);},1500);})();})();</script>"""


def version():
    return "%d-%d" % (BOOT, state["v"])


class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, *a):
        pass

    def do_GET(self):
        path = self.path.split("?")[0].split("#")[0]
        if path == "/__version":
            body = version().encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/plain")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if path == "/__reload":  # pages opened before the change still listen here: tell them to reload once
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.end_headers()
            self.wfile.write(b"data: reload\n\n")
            return
        fs = self.translate_path(path)
        if os.path.isdir(fs):
            fs = os.path.join(fs, "index.html")
        if fs.endswith(".html") and os.path.isfile(fs):
            snippet = (SNIPPET % version()).encode()
            body = open(fs, "rb").read()
            i = body.lower().rfind(b"</body>")
            body = body[:i] + snippet + body[i:] if i >= 0 else body + snippet
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        return super().do_GET()


class S(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    threading.Thread(target=watcher, daemon=True).start()
    S(("0.0.0.0", PORT), H).serve_forever()
