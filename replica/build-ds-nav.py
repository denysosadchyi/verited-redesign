#!/usr/bin/env python3
"""Rebuild the Design system group in nav.html from design-system.html: one link per token
section and one per component (h3 without its "(variant)" part), grouped like the page.
Same slugs as the router in assets/components.js. Run after adding or renaming a specimen."""
import re, html, os
D = os.path.dirname(os.path.abspath(__file__))
ds = open(os.path.join(D, 'design-system.html')).read()
slug = lambda t: re.sub(r'^-|-$', '', re.sub(r'[^a-z0-9]+', '-', re.sub(r'\(.*?\)', '', t).strip().lower()))
txt = lambda s: html.unescape(re.sub(r'<[^>]+>', '', s)).strip()
groups, first = [('Tokens', [])], None
# a ds-section runs to the next one (specimens may contain <section> themselves, so no lazy match to </section>)
for m in re.finditer(r'<section class="ds-section" id="([^"]+)".*?(?=<section class="ds-section" |\Z)', ds, re.S):
    sid, body = m.group(1), m.group(0)
    title = txt(re.search(r'<h2[^>]*>(.*?)</h2>', body, re.S).group(1))
    h3s = re.findall(r'<article class="ds-comp"[^>]*><h3 class="ds-h3">(.*?)</h3>', body, re.S)
    if not h3s:
        groups[0][1].append((sid, title)); continue
    items, seen = [], set()
    for h in h3s:
        name = re.sub(r'\(.*?\)', '', txt(h)).strip(); s = slug(txt(h))
        if s not in seen: seen.add(s); items.append((s, name))
    groups.append((title, items))
first = groups[0][1][0][0]
href = lambda p: 'design-system.html' if p == first else 'design-system.html?p=' + p
total = sum(len(i) for _, i in groups)
inner = ''.join(
    f'<li><details data-group><summary class="group-head"><span class="chev" aria-hidden="true"></span>{html.escape(g)}<span class="meta">{len(items)}</span></summary><ul>'
    + ''.join(f'<li><a class="nav-link" href="{href(p)}">{html.escape(n)}</a></li>' for p, n in items) + '</ul></details></li>'
    for g, items in groups)
navp = os.path.join(D, 'nav.html'); nav = open(navp).read()
pat = re.compile(r'(<details class="role" data-role="system"[^>]*><summary class="role-head">.*?<span class="role-count">)\d+(</span>.*?</summary><ul class="nav-list">)', re.S)
m = pat.search(nav); assert m, 'design system group not found in nav.html'
# the group ends at the role's closing </ul></details>: find it by balancing
start = m.end(2); depth = 1; k = start
for t in re.finditer(r'<(/?)ul\b', nav[start:]):
    depth += -1 if t.group(1) else 1
    if depth == 0: k = start + t.start(); break
new = nav[:m.start()] + m.group(1) + str(total) + m.group(2) + inner + nav[k:]
# Design system is always the last group of the panel
s0 = new.index('<details class="role" data-role="system"'); depth = 0
for t in re.finditer(r'<(/?)details\b[^>]*>', new[s0:]):
    depth += -1 if t.group(1) else 1
    if depth == 0: s1 = s0 + t.end(); break
last = new.rfind('<details class="role" ')
if last != s0:
    block, rest = new[s0:s1], new[:s0].rstrip('\n') + new[s1:]
    at = rest.rfind('<details class="role" '); depth = 0
    for t in re.finditer(r'<(/?)details\b[^>]*>', rest[at:]):
        depth += -1 if t.group(1) else 1
        if depth == 0: at += t.end(); break
    new = rest[:at] + '\n' + block + rest[at:]
if new != nav: open(navp, 'w').write(new)
print(f'nav: {total} design system pages')
