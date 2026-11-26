#!/usr/bin/env python3
"""Link checker for the replica: every local href/src/data-go/srcset/url() must resolve to a file.
Usage: python3 check-links.py   (run from anywhere; exits 1 if anything is broken)"""
import os, re, sys
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote

ROOT = os.path.dirname(os.path.abspath(__file__))
ATTRS = {'href', 'src', 'data-go', 'poster', 'srcset', 'xlink:href'}

class P(HTMLParser):
    def __init__(s):
        super().__init__(); s.refs = []
    def handle_starttag(s, tag, attrs):
        for k, v in attrs:
            if v is None: continue
            if k in ATTRS:
                if k == 'srcset':
                    s.refs += [c.strip().split(' ')[0] for c in v.split(',') if c.strip()]
                else:
                    s.refs.append(v)
            if k == 'style':
                s.refs += re.findall(r'url\(\s*["\']?([^"\')]+)', v)
        if tag == 'iframe':
            pass
    handle_startendtag = handle_starttag

def local(ref):
    ref = ref.strip()
    if not ref or ref.startswith(('#', 'data:', 'mailto:', 'tel:', 'javascript:', 'blob:', 'about:')): return None
    u = urlsplit(ref)
    if u.scheme or ref.startswith('//'): return None
    return unquote(u.path) or None

broken, checked, files = [], 0, 0
for dp, _, fns in os.walk(ROOT):
    for fn in fns:
        f = os.path.join(dp, fn)
        if fn.endswith('.html'):
            p = P(); p.feed(open(f, encoding='utf-8', errors='replace').read()); refs = p.refs
            # templates: also scan inline JS-generated partial html in components.js below
        elif fn.endswith('.css'):
            refs = re.findall(r'url\(\s*["\']?([^"\')]+)', open(f, encoding='utf-8', errors='replace').read())
        elif fn == 'components.js':
            txt = open(f, encoding='utf-8', errors='replace').read()
            refs = re.findall(r'(?:href|src|data-go)=\\?"([^"\\]+)', txt)
            # partial html lives in components.js but resolves relative to each page (pages sit one level deep)
            # partials are injected into pages one directory deep; a ref is fine if it resolves from any page directory
            page_dirs = [os.path.join(ROOT, d) for d in os.listdir(ROOT) if os.path.isdir(os.path.join(ROOT, d)) and d != 'assets']
            files += 1
            for r in refs:
                l = local(r)
                if not l: continue
                checked += 1
                if l.startswith('/') or not any(os.path.exists(os.path.normpath(os.path.join(d, l))) for d in page_dirs):
                    broken.append((os.path.relpath(f, ROOT), r))
            continue
        else:
            continue
        files += 1
        for r in refs:
            l = local(r)
            if not l: continue
            checked += 1
            t = os.path.normpath(os.path.join(ROOT, l.lstrip('/')) if l.startswith('/') else os.path.join(dp, l))
            if not os.path.exists(t): broken.append((os.path.relpath(f, ROOT), r))

print(f'files scanned: {files}, local refs checked: {checked}, broken: {len(broken)}')
for f, r in broken[:200]: print(f'  BROKEN {f}: {r}')
sys.exit(1 if broken else 0)
