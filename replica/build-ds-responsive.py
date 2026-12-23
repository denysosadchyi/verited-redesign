#!/usr/bin/env python3
"""Responsive spec for the design system, derived from the real CSS (stdlib only, no browser).

Parses assets/components.css + assets/tokens.css, keeps every width-based @media / @container rule,
normalises the breakpoint (767px / 767.98px / max 768px are one "phone" boundary at 768), groups the
declarations by component root class (BEM block: .vsel__menu -> vsel) and breakpoint, and writes
assets/ds-responsive.json. design-system.html renders it (components.js, "Design system: responsive"):
  - breakpoints   every boundary the CSS uses, its spellings and rule counts, the --bp-* tokens
  - inconsistencies  one intent written several ways, or max-width that overlaps min-width
  - roots         root class -> [{bp, changes:[{sel, prop, from, to, cat}]}]
  - components    DS page slug -> {name, roots}  (roots read from each specimen: its documented
                  .classes and the root classes of its frames; assets/ds-responsive-notes.json
                  may pin "roots" for a slug)
Run after editing components.css / tokens.css (sync-ds.py does it automatically)."""
import json, math, os, re, html
from collections import defaultdict, OrderedDict

D = os.path.dirname(os.path.abspath(__file__))
A = lambda *p: os.path.join(D, 'assets', *p)
read = lambda p: open(p, encoding='utf-8').read() if os.path.exists(p) else ''
SOURCES = ['assets/tokens.css', 'assets/components.css']
VIEWPORTS = [390, 768, 1280]
# the canonical widths: every --bp-N: Npx token in tokens.css (the one list; CSS and components.js BP must match it)
STANDARD = sorted({int(m) for m in re.findall(r'--bp-(\d+)\s*:\s*\1px', read(A('tokens.css')))})


# ------------------------------------------------------------------ CSS parsing
def strip_comments(s):
    out, i, n = [], 0, len(s)
    while i < n:
        c = s[i]
        if c in '"\'':
            j = i + 1
            while j < n and s[j] != c:
                j += 2 if s[j] == '\\' else 1
            out.append(s[i:j + 1]); i = j + 1
        elif s.startswith('/*', i):
            j = s.find('*/', i + 2); i = n if j < 0 else j + 2
        else:
            out.append(c); i += 1
    return ''.join(out)


def scan(s, i, stops):
    """index of the first char in stops at depth 0 (outside strings and parens), or len(s)"""
    depth, n = 0, len(s)
    while i < n:
        c = s[i]
        if c in '"\'':
            j = i + 1
            while j < n and s[j] != c:
                j += 2 if s[j] == '\\' else 1
            i = j + 1; continue
        if c == '(':
            depth += 1
        elif c == ')':
            depth -= 1
        elif depth <= 0 and c in stops:
            return i
        i += 1
    return n


def match_brace(s, i):
    """s[i] == '{' -> index of its matching '}'"""
    depth, n = 0, len(s)
    while i < n:
        c = s[i]
        if c in '"\'':
            j = i + 1
            while j < n and s[j] != c:
                j += 2 if s[j] == '\\' else 1
            i = j + 1; continue
        if c == '{':
            depth += 1
        elif c == '}':
            depth -= 1
            if depth == 0:
                return i
        i += 1
    return n


def decls(body):
    out, i = [], 0
    while i < len(body):
        j = scan(body, i, ';')
        d = body[i:j].strip(); i = j + 1
        if ':' in d:
            p, v = d.split(':', 1)
            out.append((p.strip().lower(), re.sub(r'\s*!important$', '', v.strip())))
    return out


def parse(s, conds=(), line_of=None, base=0, out=None):
    out = [] if out is None else out
    i, n = 0, len(s)
    while i < n:
        j = scan(s, i, '{;}')
        if j >= n:
            break
        pre = s[i:j].strip()
        if s[j] in ';}':
            i = j + 1; continue
        k = match_brace(s, j)
        inner = s[j + 1:k]
        if pre.startswith('@'):
            name = pre.split(None, 1)[0].lower()
            if name in ('@media', '@container', '@supports', '@layer'):
                parse(inner, conds + (re.sub(r'\s+', ' ', pre),), line_of, base + j + 1, out)
        elif pre:
            out.append({'conds': conds, 'sel': re.sub(r'\s+', ' ', pre), 'decls': decls(inner),
                        'line': line_of(base + i) if line_of else 0})
        i = k + 1
    return out


def load(rel):
    raw = read(os.path.join(D, rel))
    s = strip_comments(raw)
    # line numbers on the comment-stripped text are close enough for a pointer; use them as is
    nl = [m.start() for m in re.finditer('\n', s)]
    import bisect
    rules = parse(s, line_of=lambda off: bisect.bisect_right(nl, off) + 1)
    for r in rules:
        r['file'] = rel
    return raw, rules


# ------------------------------------------------------------------ breakpoints
NUM = r'(\d+(?:\.\d+)?)px'


def width_cond(cond):
    """'@media (max-width: 767px)' -> {'kind':'media','name':None,'min':None,'max':767.0} or None (not width-based)"""
    m = re.match(r'@(media|container)\s*(.*)', cond, re.S)
    if not m:
        return None
    kind, q = m.group(1), m.group(2)
    name = None
    if kind == 'container':
        nm = re.match(r'([A-Za-z_][\w-]*)\s+(.*)', q)
        if nm and not nm.group(1).startswith('('):
            name, q = nm.group(1), nm.group(2)
    mn = re.findall(r'min-width\s*:\s*' + NUM, q)
    mx = re.findall(r'max-width\s*:\s*' + NUM, q)
    if not mn and not mx:
        return None
    extra = re.sub(r'\((?:min|max)-width\s*:\s*[\d.]+px\)', '', q)
    extra = re.sub(r'\b(and|screen|only|all)\b|\s+', ' ', extra).strip()
    return {'kind': kind, 'name': name, 'min': float(mn[0]) if mn else None,
            'max': float(mx[0]) if mx else None, 'extra': extra or None,
            'query': re.sub(r'\s+', ' ', q).replace(': ', ':').strip()}


def fmt(x):
    return str(int(x)) if x == int(x) else ('%g' % x)


def boundaries(conds):
    """canonical boundaries: every min-width, every .98 max rounded up, the standard set"""
    b = set(STANDARD)
    for c in conds:
        if c['min'] is not None:
            b.add(int(math.ceil(c['min'])))
        if c['max'] is not None and c['max'] != int(c['max']):
            b.add(int(math.ceil(c['max'])))
    return sorted(b)


def canon_max(v, bounds):
    """max-width v -> the boundary it means (the first width where the rule stops applying)"""
    for b in bounds:
        if 0 <= b - v <= 1:
            return b
    return int(math.floor(v)) + 1


def label(c, bounds):
    pre = ('@container ' + c['name'] + ' ') if c['kind'] == 'container' and c['name'] else ('@container ' if c['kind'] == 'container' else '')
    lo = int(math.ceil(c['min'])) if c['min'] is not None else None
    hi = canon_max(c['max'], bounds) if c['max'] is not None else None
    if lo is not None and hi is not None:
        t = f'{lo}–{hi - 1}'
    elif lo is not None:
        t = f'≥{lo}'
    else:
        t = f'≤{hi - 1}'
    if c['extra']:
        t += ' + ' + c['extra']
    return pre + t, (lo or 0, hi or 99999)


# ------------------------------------------------------------------ values
def tokens(raw_tokens):
    t = {}
    for m in re.finditer(r'(--[\w.-]+)\s*:\s*([^;]+);', strip_comments(raw_tokens)):
        t.setdefault(m.group(1), m.group(2).strip())
    return t


def resolve(v, tok, depth=0):
    if depth > 4 or 'var(' not in v:
        return v
    def one(m):
        name, fb = m.group(1), m.group(2)
        if name in tok:
            return resolve(tok[name], tok, depth + 1)
        return fb.strip() if fb else m.group(0)
    return resolve(re.sub(r'var\((--[\w.-]+)\s*(?:,\s*([^()]*))?\)', one, v), tok, depth + 1)


def tracks(v):
    m = re.match(r'repeat\(\s*(\d+)\s*,', v)
    if m:
        return int(m.group(1))
    if v in ('none', 'auto', 'initial', 'unset') or 'auto-fill' in v or 'auto-fit' in v:
        return None
    parts, depth, cur = [], 0, ''
    for ch in v:
        if ch == '(':
            depth += 1
        elif ch == ')':
            depth -= 1
        if ch == ' ' and depth == 0:
            if cur:
                parts.append(cur)
            cur = ''
        else:
            cur += ch
    if cur:
        parts.append(cur)
    parts = [p for p in parts if not p.startswith('[')]
    return len(parts) or None


LAYOUT = re.compile(r'^(display|position|inset|top|right|bottom|left|float|clear|order|flex|flex-[\w-]+|grid|grid-[\w-]+|'
                    r'align-[\w-]+|justify-[\w-]+|place-[\w-]+|columns|column-count|overflow|overflow-[\w-]+|z-index|direction|'
                    r'writing-mode|white-space|text-align|container|container-[\w-]+|transform|translate|vertical-align|'
                    r'scroll-snap-[\w-]+)$')
SIZE = re.compile(r'^(width|height|min-width|min-height|max-width|max-height|inline-size|block-size|aspect-ratio|'
                  r'padding(-[\w-]+)?|margin(-[\w-]+)?|gap|row-gap|column-gap|font-size|line-height|letter-spacing|font-weight|'
                  r'border(-[\w-]+)?|outline-offset|--[\w-]+)$')


def category(prop, to):
    if (prop == 'display' and to.strip() == 'none') or (prop == 'visibility' and to.strip() == 'hidden') \
            or prop in ('-webkit-line-clamp', 'line-clamp') or (prop == 'opacity' and to.strip() in ('0', '0%')) \
            or prop == 'text-overflow':
        return 'hides'
    if prop in ('border-radius',) or prop.endswith('-radius'):
        return 'size'
    if LAYOUT.match(prop):
        return 'layout'
    if SIZE.match(prop):
        return 'size'
    return 'other'


def short(v, n=60):
    v = re.sub(r'\s+', ' ', v).strip()
    return v if len(v) <= n else v[:n - 1] + '…'


# ------------------------------------------------------------------ component roots
CLASS = re.compile(r'\.(-?[_a-zA-Z][\w-]*)')
UTIL = re.compile(r'^(?:[mp][trblxyse]?-(?:\w+-)?(?:n?\d+|auto)|d-[\w-]+|flex-[\w-]+|align-[\w-]+|justify-[\w-]+|gap-[\w-]+|'
                  r'g[xy]?-\d+|w-\d+|h-\d+|mw-\d+|mh-\d+|position-\w+|text-[\w-]+|fw-[\w-]+|fs-[\w-]+|lh-[\w-]+|bg-[\w-]+|'
                  r'border(?:-[\w-]+)?|rounded(?:-[\w-]+)?|overflow-[\w-]+|order-[\w-]+|col(?:-[\w-]+)?|row(?:-[\w-]+)?|'
                  r'container(?:-[\w-]+)?|shadow(?:-[\w-]+)?|opacity-\d+|r-h|ms-auto|me-auto|mx-auto|title-[\w-]+|'
                  r'(?:is|has|js)-[\w-]+|ds-[\w-]+|active|show|open|collapsed|fade|disabled|selected|iconify[\w-]*|'
                  r'fa[\w-]*|ph[\w-]*|sr-only|visually-hidden)$')


def block_of(cls):
    return re.split(r'__|--', cls, 1)[0]


def compounds(sel):
    """split one complex selector into compound selectors at depth-0 combinators"""
    out, cur, depth = [], '', 0
    for c in sel.strip():
        if c in '([':
            depth += 1
        elif c in ')]':
            depth -= 1
        if depth == 0 and c in ' >+~':
            if cur:
                out.append(cur)
            cur = ''
        else:
            cur += c
    if cur:
        out.append(cur)
    return out


def own_classes(comp):
    """classes of a compound outside :not()/:has() (classes inside :is()/:where() count)"""
    comp = re.sub(r':(?:not|has)\((?:[^()]|\([^()]*\))*\)', '', comp)
    return CLASS.findall(comp)


def selector_roots(sel):
    """root blocks a selector styles: the blocks of the classes in its subject (last compound),
    or the outermost block when the subject has none of its own"""
    out = []
    for part in split_top(sel, ','):
        comps = compounds(part)
        subj = [block_of(c) for c in own_classes(comps[-1])] if comps else []
        subj = [b for b in subj if not UTIL.match(b)]
        if not subj:
            for c in comps:
                bl = [block_of(x) for x in own_classes(c) if not UTIL.match(block_of(x))]
                if bl:
                    subj = bl[:1]; break
        for b in subj:
            if b not in out:
                out.append(b)
    return out


def split_top(s, ch):
    out, depth, cur = [], 0, ''
    for c in s:
        if c == '(':
            depth += 1
        elif c == ')':
            depth -= 1
        if c == ch and depth == 0:
            out.append(cur); cur = ''
        else:
            cur += c
    out.append(cur)
    return [x.strip() for x in out if x.strip()]


def target(sel):
    """short label of the element a selector styles: its subject compound, without pseudo bits"""
    first = split_top(sel, ',')[0]
    comps = compounds(first)
    t = comps[-1] if comps else first
    if comps and not own_classes(t):
        outer = next((c for c in comps if own_classes(c)), None)
        if outer:
            t = '.' + own_classes(outer)[0] + ' … ' + t
    more = len(split_top(sel, ',')) - 1
    return short(t, 48) + (f' +{more}' if more else '')


SLUG = lambda t: re.sub(r'^-|-$', '', re.sub(r'[^a-z0-9]+', '-', re.sub(r'\(.*?\)', '', t).strip().lower()))
TXT = lambda s: html.unescape(re.sub(r'<[^>]+>', '', s)).strip()


def ds_components(known_roots, notes):
    ds = read(os.path.join(D, 'design-system.html'))
    comps = OrderedDict()
    for m in re.finditer(r'<article class="ds-comp"[^>]*>(.*?)(?=<article class="ds-comp"|<section class="ds-section" |\Z)', ds, re.S):
        body = m.group(1)
        h = re.search(r'<h3 class="ds-h3">(.*?)</h3>', body, re.S)
        if not h:
            continue
        name = re.sub(r'\(.*?\)', '', TXT(h.group(1))).strip()
        slug = SLUG(TXT(h.group(1)))
        c = comps.setdefault(slug, {'name': name, 'roots': [], 'specimens': 0})
        c['specimens'] += 1
        found, doc = [], []
        # documented classes in the description line
        p = re.search(r'<p class="ds-p">(.*?)</p>', body, re.S)
        if p:
            for code in re.findall(r'<code class="ds-code">(.*?)</code>', p.group(1), re.S):
                for cl in CLASS.findall(TXT(code)):
                    doc.append(block_of(cl))
            for t in re.findall(r'data-part="([\w-]+)"', p.group(1)):
                doc.append(t)
        # root element of every frame: the first non-ds class chain down to a real element
        for fr in re.finditer(r'<div class="ds-frame[^"]*"[^>]*>\s*(?:<(?:div|ul|section|main)[^>]* class="[^"]*ds-(?:ctx|in)[^"]*"[^>]*>\s*|<(?:div|ul|section|main) class="[^"]*ds-(?:ctx|in)[^"]*"[^>]*>\s*)*<([a-z][\w-]*)\b([^>]*)>', body):
            cm = re.search(r'\sclass="([^"]*)"', fr.group(2))
            if cm:
                for cl in cm.group(1).split():
                    if not UTIL.match(cl):
                        found.append(block_of(cl))
            dp = re.search(r'data-part="([\w-]+)"', fr.group(2))
            if dp:
                found.append(dp.group(1))
        for cl in re.findall(r'<code class="ds-code ds-code--small">(.*?)</code>', body, re.S):
            for x in CLASS.findall(TXT(cl)):
                found.append(block_of(x))
        # the documented classes win; the frames' own root classes only when the text names none
        for r in (doc if [d for d in doc if not UTIL.match(d)] else found):
            if r in known_roots and r not in c['roots'] and not UTIL.match(r):
                c['roots'].append(r)
    for slug, n in notes.get('components', {}).items():
        if slug in comps and n.get('roots'):
            comps[slug]['roots'] = n['roots']
    return comps


# ------------------------------------------------------------------ main
def main():
    raw_tokens, tok_rules = load('assets/tokens.css')
    _, comp_rules = load('assets/components.css')
    rules = tok_rules + comp_rules
    tok = tokens(raw_tokens)
    notes = json.loads(read(A('ds-responsive-notes.json')) or '{}')

    # base declarations (no width condition) per selector, for "from -> to"
    base = defaultdict(dict)
    for r in rules:
        if any(width_cond(c) for c in r['conds']):
            continue
        if any(c.startswith('@media') for c in r['conds']):
            continue  # reduced-motion, forced-colors, hover: not the default value
        for s in split_top(r['sel'], ','):
            for p, v in r['decls']:
                base[s][p] = v

    wrules = []
    for r in rules:
        wc = [width_cond(c) for c in r['conds']]
        wc = [w for w in wc if w]
        if wc:
            wrules.append((r, wc[-1]))
    bounds = boundaries([w for _, w in wrules])

    roots = defaultdict(lambda: OrderedDict())
    bps = OrderedDict()
    for r, w in wrules:
        lab, key = label(w, bounds)
        b = bps.setdefault(lab, {'label': lab, 'kind': w['kind'], 'container': w['name'], 'min': key[0] or None,
                                 'max': None if key[1] == 99999 else key[1] - 1, 'queries': {}, 'rules': 0,
                                 'roots': [], 'sort': key})
        q = ('@container ' + (w['name'] + ' ' if w['name'] else '') if w['kind'] == 'container' else '@media ') + w['query']
        b['queries'][q] = b['queries'].get(q, 0) + 1
        b['rules'] += 1
        sels = split_top(r['sel'], ',')
        for root in selector_roots(r['sel']):
            if root not in b['roots']:
                b['roots'].append(root)
            row = roots[root].setdefault(lab, {'bp': lab, 'sort': key, 'queries': [], 'changes': []})
            if q not in row['queries']:
                row['queries'].append(q)
            for p, v in r['decls']:
                frm = next((base[s][p] for s in sels if p in base.get(s, {})), None)
                to_r, frm_r = resolve(v, tok), resolve(frm, tok) if frm is not None else None
                ch = {'sel': target(r['sel']), 'prop': p, 'to': short(to_r), 'cat': category(p, to_r), 'line': r['line']}
                if r['file'] != 'assets/components.css':
                    ch['file'] = r['file']
                if frm_r is not None and frm_r != to_r:
                    ch['from'] = short(frm_r)
                if p == 'grid-template-columns':
                    a, z = tracks(frm_r or ''), tracks(to_r)
                    if z:
                        ch['summary'] = f'grid {a} → {z} col' if a and a != z else f'grid {z} col'
                if not any(x['sel'] == ch['sel'] and x['prop'] == p and x['to'] == ch['to'] for x in row['changes']):
                    row['changes'].append(ch)

    # inconsistencies: one boundary written several ways, overlaps, values missing from --bp-* tokens
    spell = defaultdict(lambda: defaultdict(int))
    for r, w in wrules:
        if w['min'] is not None:
            spell[int(math.ceil(w['min']))][f"min-width:{fmt(w['min'])}px"] += 1
        if w['max'] is not None:
            spell[canon_max(w['max'], bounds)][f"max-width:{fmt(w['max'])}px"] += 1
    # components.js: width-based matchMedia() calls, attached to the block named in the nearest "/* === Name (.root" heading
    js = read(A('components.js'))
    heads = [(m.start(), m.group(1).strip(), CLASS.findall(m.group(1))) for m in re.finditer(r'/\* === ([^\n]*?)(?: ===|\n)', js)]
    js_queries = []
    # BP object (one place for every width query): BP.name -> its literal query
    bpm = re.search(r'\bvar BP\s*=\s*\{(.*?)\};', js, re.S)
    BPQ = dict(re.findall(r"(\w+)\s*:\s*'([^']+)'", strip_comments(bpm.group(1)))) if bpm else {}
    for m in re.finditer(r"matchMedia\(\s*(?:'([^']+)'|BP\.(\w+))\s*\)", js):
        q = m.group(1) if m.group(1) else BPQ.get(m.group(2), '')
        w = width_cond('@media ' + q)
        if not w:
            continue
        line = js.count('\n', 0, m.start()) + 1
        h = [x for x in heads if x[0] < m.start()]
        title, cls = (h[-1][1], h[-1][2]) if h else ('', [])
        lab, key = label(w, bounds)
        cm = [c for c in re.finditer(r'/\*\s*(.*?)(?:\*/|\n)', js[max(0, m.start() - 4000):m.start()])]
        ctx = cm[-1].group(1).strip(' =') if cm else title
        js_queries.append({'query': '@media ' + w['query'], 'label': lab, 'line': line, 'context': short(ctx, 90)})
        b = bps.setdefault(lab, {'label': lab, 'kind': 'media', 'container': None, 'min': key[0] or None,
                                 'max': None if key[1] == 99999 else key[1] - 1, 'queries': {}, 'rules': 0, 'roots': [], 'sort': key})
        b['queries']['components.js ' + w['query']] = b['queries'].get('components.js ' + w['query'], 0) + 1
        if w['max'] is not None:
            spell[canon_max(w['max'], bounds)][f"max-width:{fmt(w['max'])}px"] += 1
        if w['min'] is not None:
            spell[int(math.ceil(w['min']))][f"min-width:{fmt(w['min'])}px"] += 1
        for root in dict.fromkeys(block_of(c) for c in cls[:1]):
            row = roots[root].setdefault(lab, {'bp': lab, 'sort': key, 'queries': [], 'changes': []})
            if 'components.js' not in row['queries']:
                row['queries'].append('components.js')
            row['changes'].append({'sel': 'components.js', 'prop': 'matchMedia', 'to': short(title, 80), 'cat': 'layout',
                                   'file': 'assets/components.js', 'line': line, 'js': True})
            if root not in b['roots']:
                b['roots'].append(root)

    bp_tokens = [{'name': k, 'value': v} for k, v in tok.items() if k.startswith('--bp-')]
    tok_px = {float(re.sub('px', '', t['value'])) for t in bp_tokens if re.match(r'^[\d.]+px$', t['value'])}
    incons = []
    for b in sorted(spell):
        s = spell[b]
        maxes = [k for k in s if k.startswith('max')]
        issues = []
        if len(maxes) > 1:
            issues.append('the same boundary is written ' + ', '.join(sorted(maxes)))
        if f'max-width:{b}px' in s and f'min-width:{b}px' in s:
            issues.append(f'max-width:{b}px overlaps min-width:{b}px: at exactly {b}px both rules apply')
        elif f'max-width:{b}px' in s:
            issues.append(f'max-width:{b}px includes {b}px, while the rest of the CSS treats {b} as the first width of the next range')
        used = {float(k.split(':')[1][:-2]) for k in s}
        missing = sorted(fmt(u) for u in used if u not in tok_px and round(u + .02, 2) not in tok_px)
        if missing:
            issues.append('not in the --bp-* tokens: ' + ', '.join(m + 'px' for m in missing))
        if issues:
            incons.append({'boundary': b, 'spellings': dict(sorted(s.items())), 'issues': issues})
    used_vals = {float(k.split(':')[1][:-2]) for b in spell for k in spell[b]}
    unused = [t['name'] for t in bp_tokens if re.match(r'^[\d.]+px$', t['value'])
              and float(t['value'][:-2]) not in used_vals and float(t['value'][:-2]) - 1 not in used_vals
              and round(float(t['value'][:-2]) - .02, 2) not in used_vals]
    if unused:
        incons.append({'boundary': None, 'spellings': {}, 'issues': ['--bp-* tokens no rule uses: ' + ', '.join(unused)]})

    known = set(roots)
    comps = ds_components(known, notes)
    for slug, c in comps.items():
        c['rows'] = sorted({lab for r in c['roots'] for lab in roots[r]}, key=lambda l: (bps[l]['sort'], len(l), l))

    def clean_rows(d):
        return [{k: v for k, v in row.items() if k != 'sort'} for row in sorted(d.values(), key=lambda x: x['sort'])]

    out = OrderedDict()
    out['about'] = 'Generated by build-ds-responsive.py from ' + ' + '.join(SOURCES) + ' (@media / @container) and assets/components.js (matchMedia). Do not edit; notes go in ds-responsive-notes.json.'
    out['viewports'] = VIEWPORTS
    out['breakpoints'] = [{k: v for k, v in b.items() if k != 'sort'} | {'roots': sorted(b['roots'])}
                          for b in sorted(bps.values(), key=lambda x: (x['kind'] != 'media', x['container'] or '', x['sort']))]
    out['tokens'] = bp_tokens
    out['js'] = js_queries
    out['inconsistencies'] = incons
    out['components'] = comps
    out['roots'] = OrderedDict((r, clean_rows(roots[r])) for r in sorted(roots))
    out['uncovered'] = [s for s, c in comps.items() if not c['rows']]
    js = json.dumps(out, ensure_ascii=False, indent=1)
    p = A('ds-responsive.json')
    if read(p) != js:
        open(p, 'w', encoding='utf-8').write(js)
    print(f"ds-responsive: {len(bps)} breakpoints, {len(roots)} roots, {len(comps)} components "
          f"({len(comps) - len(out['uncovered'])} with rules), {len(incons)} inconsistencies")


if __name__ == '__main__':
    main()
