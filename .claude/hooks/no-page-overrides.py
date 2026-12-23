#!/usr/bin/env python3
"""Gate: fix things in the component, never override on a page.

Owner's order (2026-11-26): any visual change in /home/hp/verited/replica is made
in the shared layer (assets/tokens.css, assets/components.css, assets/components.js),
never as a page-level override.

Blocked:
  pages (*.html except app.html / nav.html, the prototype shell):
    - style="..." attributes
    - <style> blocks
    - stylesheets other than tokens.css + components.css (+ Google Fonts);
      design-system.html may also load design-system.css and ds-states.css
  CSS (assets/*.css):
    - new stylesheet files besides tokens/components/design-system/ds-states
    - raw colours (#hex, rgb()/hsl() with literal numbers) outside tokens.css
    - page-scoped selectors (body.x / body#x / body[..] / [data-page...])
  JS (assets/components.js):
    - inline style injection (style="..." in templates, el.style.x = ...)

Modes:
  PreToolUse  Write|Edit|MultiEdit -> checks the file as it would be after the edit, exit 2 blocks.
  PostToolUse Bash                 -> checks every replica file changed since it was last clean, exit 2 reports violations.
  --scan                           -> always a full scan, no cache.
"""
import json, os, re, sys, glob

ROOT = "/home/hp/verited/replica"
CACHE = os.path.expanduser("~/.cache/verited/no-page-overrides.json")
SHELL_PAGES = {"app.html", "nav.html"}
CSS_ALLOWED = {"tokens.css", "components.css", "design-system.css", "ds-states.css"}
PAGE_CSS = {"tokens.css", "components.css"}
DS_EXTRA_CSS = {"design-system.css", "ds-states.css"}

HOW = ("Fix it in the component instead: add or change a token in assets/tokens.css, "
       "a component or modifier class in assets/components.css, or the shared markup in "
       "assets/components.js, then use that class on the page. No overrides on pages.")


def check_page(rel, text):
    errs = []
    name = os.path.basename(rel)
    for m in re.finditer(r'\sstyle\s*=\s*["\']', text, re.I):
        line = text.count("\n", 0, m.start()) + 1
        errs.append(f"{rel}:{line} inline style= attribute")
    for m in re.finditer(r"<style\b", text, re.I):
        line = text.count("\n", 0, m.start()) + 1
        errs.append(f"{rel}:{line} <style> block on a page")
    allowed = PAGE_CSS | (DS_EXTRA_CSS if name == "design-system.html" else set())
    for m in re.finditer(r"<link\b[^>]*>", text, re.I):
        tag = m.group(0)
        if not re.search(r"stylesheet", tag, re.I):
            continue
        href = re.search(r'href\s*=\s*["\']([^"\']+)', tag, re.I)
        href = href.group(1) if href else ""
        if href.startswith("https://fonts.googleapis.com/"):
            continue
        if os.path.basename(href.split("?")[0]) not in allowed:
            line = text.count("\n", 0, m.start()) + 1
            errs.append(f"{rel}:{line} extra stylesheet {href!r} (pages load only tokens.css + components.css)")
    return errs


def check_css(rel, text):
    errs = []
    name = os.path.basename(rel)
    if name not in CSS_ALLOWED:
        return [f"{rel} new stylesheet; only {', '.join(sorted(CSS_ALLOWED))} are allowed"]
    body = re.sub(r"/\*.*?\*/", lambda m: "\n" * m.group(0).count("\n"), text, flags=re.S)
    body = re.sub(r"url\((?:\"[^\"]*\"|'[^']*'|[^)]*)\)",
                  lambda m: "url()" + "\n" * m.group(0).count("\n"), body)
    if name != "tokens.css":
        for m in re.finditer(r"(?<![\w-])#[0-9a-fA-F]{3,8}\b(?![\w-])|\b(?:rgba?|hsla?)\(\s*[\d.]", body):
            # skip hex-looking id selectors: a '#abc' followed by '{' or ',' on a selector line
            seg = body[m.start():body.find("\n", m.start())]
            if m.group(0).startswith("#") and re.match(r"#[\w-]+\s*[{,.:\[>+~ ]", seg) and ":" not in body[body.rfind("\n", 0, m.start()):m.start()]:
                continue
            line = body.count("\n", 0, m.start()) + 1
            errs.append(f"{rel}:{line} raw colour {m.group(0)!r} (put it in tokens.css and use var())")
    for m in re.finditer(r"([^{}]+)\{", body):
        sel = m.group(1).strip()
        if sel.startswith("@"):
            continue
        if re.search(r"(^|[\s,>+~(])body[.#\[]|\[data-page\b", sel):
            line = body.count("\n", 0, m.start(1)) + 1
            errs.append(f"{rel}:{line} page-scoped selector {sel[:80]!r}")
    return errs


def check_js(rel, text):
    errs = []
    for m in re.finditer(r'\sstyle\s*=\s*\\?["\']|\.style\.\w+\s*=|\.style\s*=|setAttribute\(\s*["\']style', text):
        line = text.count("\n", 0, m.start()) + 1
        errs.append(f"{rel}:{line} inline style injection")
    return errs


def check_file(path, text):
    path = os.path.abspath(path)
    if not path.startswith(ROOT + os.sep):
        return []
    rel = os.path.relpath(path, ROOT)
    parts = rel.split(os.sep)
    if parts[0] == "assets" and len(parts) > 2:  # vendor: assets/fontawesome, assets/ext, assets/site
        return []
    if rel.endswith(".html"):
        return [] if rel in SHELL_PAGES else check_page(rel, text)
    if rel.endswith(".css"):
        return check_css(rel, text) if parts[0] == "assets" else [f"{rel} stylesheet outside assets/"]
    if rel == os.path.join("assets", "components.js"):
        return check_js(rel, text)
    return []


def signature(path):
    st = os.stat(path)
    return [st.st_mtime_ns, st.st_ctime_ns, st.st_size, st.st_ino]


def load_cache():
    """Files found clean by this exact version of the script: {path: signature}."""
    try:
        data = json.load(open(CACHE, encoding="utf-8"))
        if data["script"] == signature(os.path.abspath(__file__)):
            return dict(data["clean"])
    except (OSError, ValueError, KeyError, TypeError):
        pass
    return {}


def save_cache(clean):
    tmp = f"{CACHE}.{os.getpid()}"
    try:
        os.makedirs(os.path.dirname(CACHE), exist_ok=True)
        with open(tmp, "w", encoding="utf-8") as fh:
            json.dump({"script": signature(os.path.abspath(__file__)), "clean": clean}, fh)
        os.replace(tmp, CACHE)
    except OSError:
        pass


def scan_tree(use_cache=False):
    """Full scan; with use_cache, files unchanged since they were last found clean are skipped.
    Files with violations are never cached, so they are reported every time."""
    errs, old, clean = [], load_cache() if use_cache else {}, {}
    for f in sorted(glob.glob(ROOT + "/**/*", recursive=True)):
        if os.path.isfile(f) and f.endswith((".html", ".css", ".js")):
            try:
                sig = signature(f)
                if old.get(f) != sig:
                    found = check_file(f, open(f, encoding="utf-8", errors="replace").read())
                    errs += found
                    if found:
                        continue
                clean[f] = sig
            except OSError:
                pass
    if use_cache and clean != old:
        save_cache(clean)
    return errs


def after_edit(ti, tool):
    path = ti.get("file_path", "")
    if tool == "Write":
        return path, ti.get("content", "")
    try:
        cur = open(path, encoding="utf-8", errors="replace").read()
    except OSError:
        cur = ""
    edits = ti.get("edits") if tool == "MultiEdit" else [ti]
    for e in edits or []:
        old, new = e.get("old_string", ""), e.get("new_string", "")
        cur = cur.replace(old, new) if e.get("replace_all") else cur.replace(old, new, 1)
    return path, cur


def report(errs, blocked):
    head = "BLOCKED by no-page-overrides gate" if blocked else "no-page-overrides gate: violations in replica"
    print(head + ":\n  " + "\n  ".join(errs[:25]) + (f"\n  ... +{len(errs)-25} more" if len(errs) > 25 else "")
          + "\n" + HOW, file=sys.stderr)
    sys.exit(2)


def main():
    if len(sys.argv) > 1 and sys.argv[1] == "--scan":
        errs = scan_tree()
        print("\n".join(errs) or "clean")
        sys.exit(1 if errs else 0)
    try:
        data = json.load(sys.stdin)
    except Exception:
        sys.exit(0)
    tool = data.get("tool_name", "")
    ti = data.get("tool_input", {}) or {}
    if tool in ("Write", "Edit", "MultiEdit"):
        path, text = after_edit(ti, tool)
        errs = check_file(path, text)
        if errs:
            report(errs, True)
    elif tool == "Bash":
        errs = scan_tree(use_cache=True)
        if errs:
            report(errs, False)
    sys.exit(0)


if __name__ == "__main__":
    main()
