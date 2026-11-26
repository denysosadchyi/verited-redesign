#!/usr/bin/env python3
"""Dev server for replica/: no caching + live reload.

  python3 dev-server.py            # serves replica/ on 0.0.0.0:8786

- Every response carries Cache-Control: no-store, so the browser never shows stale files.
- /__reload is a Server-Sent Events stream; it fires when any .html/.css/.js/image in replica/ changes.
- Each HTML page gets a tiny script injected in the response (files on disk stay untouched).
  Pages reload themselves; app.html only reloads its iframe, so the current page is kept.
"""
import http.server, os, socketserver, sys, threading, time

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "replica")
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8786
EXTS = (".html", ".css", ".js", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".woff2")

state = {"v": 0}
cond = threading.Condition()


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
            with cond:
                state["v"] += 1
                cond.notify_all()


SNIPPET = b"""<script>(function(){var inApp=/\\/app\\.html$/.test(location.pathname);
var es=new EventSource('/__reload');es.onmessage=function(){
if(inApp){var f=document.querySelector('iframe');if(f&&f.contentWindow){try{f.contentWindow.location.reload();}catch(e){f.src=f.src;}}}
else if(window.top===window||!/\\/app\\.html$/.test(window.top.location.pathname)){location.reload();}};})();</script>"""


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
        if path == "/__reload":
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.end_headers()
            v = state["v"]
            try:
                while True:
                    with cond:
                        cond.wait(timeout=15)
                        nv = state["v"]
                    if nv != v:
                        v = nv
                        self.wfile.write(b"data: reload\n\n")
                    else:
                        self.wfile.write(b": ping\n\n")
                    self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError, OSError):
                return
        fs = self.translate_path(path)
        if os.path.isdir(fs):
            fs = os.path.join(fs, "index.html")
        if fs.endswith(".html") and os.path.isfile(fs):
            body = open(fs, "rb").read()
            i = body.lower().rfind(b"</body>")
            body = body[:i] + SNIPPET + body[i:] if i >= 0 else body + SNIPPET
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
