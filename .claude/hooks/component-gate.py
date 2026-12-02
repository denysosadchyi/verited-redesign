#!/usr/bin/env python3
"""Gate: everything is built from components («все має збиратися на компонентах»).

Every UI thing used 2+ times is a shared component in assets/components.css (+ shared markup in
assets/components.js), with its own --* tokens in assets/tokens.css and its own specimen in
design-system.html. Pages only compose components.

All rules, thresholds, lists and paths live in .claude/gates/component-rules.toml. Nothing that is a
rule is hardcoded here, only the parsers for CSS/JS/HTML syntax. Change the rules only when the user asks.

Modes:
  --rules     print the active rules (id, mode, description, key params)
  --scan      full report grouped by rule
  --baseline  write the baseline (accepted debt) for every rule in block/warn mode
  (hook)      PostToolUse Write|Edit|MultiEdit|Bash. A violation not in the baseline is NEW:
                block-mode rule -> {"decision":"block"} naming the rule id
                warn-mode rule  -> shown to Claude as context, does not block
              Fixed violations drop out of the baseline automatically (ratchet down). The baseline is
              never raised automatically. A rule with no baseline entry yet only warns until --baseline.
"""
import bisect, fnmatch, glob, hashlib, json, os, re, sys, tomllib
from collections import defaultdict
from html.parser import HTMLParser

PROJECT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CONFIG = os.path.join(PROJECT, ".claude", "gates", "component-rules.toml")
MODES = ("block", "warn", "off")


# ---------------------------------------------------------------- config
class Cfg:
    def __init__(self, path=CONFIG):
        with open(path, "rb") as f:
            d = tomllib.load(f)
        g = d["gate"]
        P = lambda p: os.path.join(PROJECT, p)
        self.root = P(g["root"])
        self.css, self.js, self.tokens, self.ds = P(g["components_css"]), P(g["components_js"]), P(g["tokens_css"]), P(g["design_system"])
        self.extra_ds_css = [P(p) for p in g.get("extra_ds_css", [])]
        self.baseline = P(g["baseline"])
        self.cache_dir = os.path.expanduser(g["cache_dir"])
        self.max_listed = g["max_listed"]
        self.exempt_paths = g["exempt_paths"]
        self.exempt_dir_globs = g["exempt_dir_globs"]
        self.runtime_class_attrs = set(g["runtime_class_attrs"])
        self.allow = re.compile("|".join(f"(?:{p})" for p in g["allow_classes"]) or "(?!)")
        self.util = re.compile("|".join(f"(?:{p})" for p in g["utility_classes"]) or "(?!)")
        self.rules = {}
        for r in d.get("rules", []):
            mode = r.get("mode", "block")
            if mode not in MODES:
                raise ValueError(f"rule {r['id']}: mode must be one of {MODES}, got {mode!r}")
            if not r.get("enabled", True):
                mode = "off"
            self.rules[r["id"]] = {"id": r["id"], "description": r.get("description", ""), "mode": mode,
                                   "enabled": r.get("enabled", True), "params": r.get("params", {})}

    def on(self, rid):
        return rid in self.rules and self.rules[rid]["mode"] != "off"

    def p(self, rid):
        return self.rules[rid]["params"]

    def allowed(self, c):
        return bool(self.allow.fullmatch(c))

    def utility(self, c):
        return bool(self.util.fullmatch(c))


def read(p):
    try:
        with open(p, encoding="utf-8", errors="replace") as f:
            return f.read()
    except OSError:
        return ""


def page_files(cfg):
    out = []
    for p in glob.glob(os.path.join(cfg.root, "**", "*.html"), recursive=True):
        rel = os.path.relpath(p, cfg.root).replace(os.sep, "/")
        if any(fnmatch.fnmatch(rel, g) for g in cfg.exempt_paths):
            continue
        if any(fnmatch.fnmatch(d, g) for d in rel.split("/")[:-1] for g in cfg.exempt_dir_globs):
            continue
        out.append(rel)
    return sorted(out)


_NL = {}


def line_of(text, pos):
    k = id(text)
    if k not in _NL or _NL[k][0] is not text:
        _NL[k] = (text, [i for i, ch in enumerate(text) if ch == "\n"])
    return bisect.bisect_left(_NL[k][1], pos) + 1


# ---------------------------------------------------------------- CSS parser
CLASS_IN_SEL = re.compile(r"\.(-?[A-Za-z_](?:[\w-]|\\.)*)")


def blank_comments(text):
    return re.sub(r"/\*.*?\*/", lambda m: re.sub(r"[^\n]", " ", m.group(0)), text, flags=re.S)


def parse_css(text, section_re=None, closer_re=None):
    """-> defs {class: first line}, var_uses, var_defs, sections [(name, line, classes)]"""
    body = blank_comments(text)
    body = re.sub(r"url\((?:\"[^\"]*\"|'[^']*'|[^)]*)\)", lambda m: re.sub(r"[^\n]", " ", m.group(0)), body)
    defs, order = {}, []
    last = 0
    for m in re.finditer(r"[{};]", body):          # linear walk: text before each "{" is a selector
        start, last = last, m.end()
        if m.group(0) != "{":
            continue
        sel = body[start:m.start()]
        if sel.strip().startswith("@"):
            continue
        sel_clean = re.sub(r"\[[^\]]*\]", lambda x: " " * len(x.group(0)), sel)  # attribute selectors may hold dots
        for cm in CLASS_IN_SEL.finditer(sel_clean):
            c = cm.group(1).replace("\\", "")
            if c not in defs:
                defs[c] = line_of(body, start + cm.start())
                order.append((start + cm.start(), c))
    var_uses, var_defs = {}, {}
    for m in re.finditer(r"var\(\s*(--[\w-]+)", body):
        var_uses.setdefault(m.group(1), line_of(body, m.start()))
    for m in re.finditer(r"(?<![\w-])(--[\w-]+)\s*:", body):
        var_defs.setdefault(m.group(1), line_of(body, m.start()))
    sections = []
    if section_re:
        heads = [(m.start(), m.group(1).strip()) for m in re.finditer(section_re, text)]
        for i, (pos, name) in enumerate(heads):
            end = heads[i + 1][0] if i + 1 < len(heads) else len(text)
            nxt = re.search(closer_re, text[pos + 1:end]) if closer_re else None
            if nxt:
                end = pos + 1 + nxt.start()
            sections.append((name, line_of(text, pos), [c for p_, c in order if pos <= p_ < end]))
    return defs, var_uses, var_defs, sections


def parse_tokens(text):
    body = blank_comments(text)
    defs = {}
    for m in re.finditer(r"(?<![\w-])(--[\w-]+)\s*:", body):
        defs.setdefault(m.group(1), line_of(body, m.start()))
    return defs, set(re.findall(r"var\(\s*(--[\w-]+)", body))


# ---------------------------------------------------------------- JS parser
def js_hooks(text):
    """classes components.js looks up (querySelector/closest/matches/classList.contains)"""
    out = set()
    for m in re.finditer(r"(?:querySelector(?:All)?|closest|matches)\(\s*([\"'`])(.*?)\1", text):
        out |= set(re.findall(r"\.(-?[A-Za-z_][\w-]*)", m.group(2)))
    out |= set(re.findall(r"classList\.contains\(\s*[\"'`]([\w-]+)", text))
    return out


def js_classes(text):
    """classes emitted by components.js -> {class: first line}. Interpolated parts are dropped."""
    out = {}

    def add(chunk, pos):
        chunk = re.sub(r"\$\{[^}]*\}", " \x00 ", chunk)
        chunk = re.sub(r"[\"']\s*\+[^+]*?\+\s*[\"']", " \x00 ", chunk)
        for tok in chunk.split():
            if "\x00" in tok or not re.fullmatch(r"-?[A-Za-z_][\w-]*", tok) or tok.endswith(("-", "_")):
                continue
            out.setdefault(tok, line_of(text, pos))

    for m in re.finditer(r"class=\\?([\"'])(.*?)\\?\1", text):
        if "\n" not in m.group(2):
            add(m.group(2), m.start())
    for m in re.finditer(r"className\s*\+?=\s*([^;\n]{0,200})", text):
        for s in re.finditer(r"([\"'`])((?:(?!\1).)*)\1", m.group(1)):
            add(s.group(2), m.start())
    for m in re.finditer(r"classList\.(add|toggle)\(([^)]*)\)", text):
        args = m.group(2)
        strs = list(re.finditer(r"([\"'`])((?:(?!\1).)*)\1", args))
        if m.group(1) == "toggle":
            strs = strs[:1]
            if strs and not args.lstrip().startswith(strs[0].group(1)):
                strs = []
        for s in strs:
            if re.search(r"[\"'`]\s*\+", args[s.end() - 1:s.end() + 3]):
                continue
            add(s.group(2), m.start())
    return out


# ---------------------------------------------------------------- HTML parser
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}


class Node:
    __slots__ = ("tag", "classes", "line", "kids", "parent")

    def __init__(self, tag, classes, line, parent):
        self.tag, self.classes, self.line, self.kids, self.parent = tag, classes, line, [], parent


class TreeParser(HTMLParser):
    def __init__(self, runtime_attrs):
        super().__init__(convert_charrefs=True)
        self.root = Node("#root", [], 0, None)
        self.cur = self.root
        self.class_uses = []
        self.runtime_attrs = runtime_attrs

    def handle_starttag(self, tag, attrs):
        cls, line = [], self.getpos()[0]
        for k, v in attrs:
            if k == "class" and v:
                cls = v.split()
            elif v and k in self.runtime_attrs:
                for tok in v.split():
                    tok = tok.split(":", 1)[-1].lstrip("-")
                    if tok:
                        self.class_uses.append((tok, line))
        for c in cls:
            self.class_uses.append((c, line))
        n = Node(tag, cls, line, self.cur)
        self.cur.kids.append(n)
        if tag not in VOID:
            self.cur = n

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.cur = self.cur.parent

    def handle_endtag(self, tag):
        n = self.cur
        while n is not None and n.tag != tag:
            n = n.parent
        if n is not None and n.parent is not None:
            self.cur = n.parent


def parse_html(text, cfg):
    p = TreeParser(cfg.runtime_class_attrs)
    try:
        p.feed(text)
        p.close()
    except Exception:
        pass
    return p


# ---------------------------------------------------------------- helpers for the rules
def page_words(rel, stop):
    out = []
    for part in rel[:-5].split("/"):
        out += [w.lower() for w in re.split(r"[-_]", part) if w and w.lower() not in stop and not w.isdigit()]
    return out


def _subseq(p, w):
    it = iter(w)
    return all(ch in it for ch in p)


def page_scoped_prefixes(all_classes, pages, prm):
    """prefixes that name a page: acronyms (ta ~ tutor/availability), word starts (set ~ settings),
    short abbreviations (bk ~ booking), plus extra_prefixes, minus ignore_prefixes"""
    stop = set(prm["slug_stop_words"])
    minw, minp, abbr = prm["min_slug_word_len"], prm["min_prefix_len"], prm["abbrev_max_len"]
    out = {p: "listed in extra_prefixes" for p in prm.get("extra_prefixes", [])}
    if prm.get("derive_prefixes", True):
        words, acr = set(), {}
        for rel in pages:
            ws = page_words(rel, stop)
            words |= set(ws)
            base = [w for w in re.split(r"[-_]", rel.rsplit("/", 1)[-1][:-5]) if w and not w.isdigit()]
            for seq in (ws, base):
                if len(seq) >= 2:
                    acr.setdefault("".join(w[0] for w in seq), "/".join(seq))
        for p in {c.split("-", 1)[0].lower() for c in all_classes if "-" in c}:
            if len(p) < minp or p in out:
                continue
            if p in acr:
                out[p] = acr[p]
                continue
            starts = sorted(w for w in words if len(w) >= minw and w.startswith(p))
            if starts:
                out[p] = starts[0]
                continue
            if len(p) <= abbr:
                sub = sorted(w for w in words if len(w) >= minw and w[0] == p[0] and _subseq(p, w))
                if sub:
                    out[p] = sub[0]
    for p in prm.get("ignore_prefixes", []):
        out.pop(p, None)
    return out


def bem_root_re(seps):
    return re.compile(r"^(.+?)(?:" + "|".join(re.escape(s) for s in seps) + ")")


# ---------------------------------------------------------------- analysis
def analyse(cfg):
    css_text, js_text, tok_text, ds_text = read(cfg.css), read(cfg.js), read(cfg.tokens), read(cfg.ds)
    sp = cfg.p("missing-specimen") if "missing-specimen" in cfg.rules else {}
    defs, var_uses, var_defs_css, sections = parse_css(
        css_text, sp.get("section_header_regex") if sp.get("check_sections") else None, sp.get("section_closer_regex"))
    tok_defs, tok_uses = parse_tokens(tok_text)
    jsc = js_classes(js_text)
    ds_classes = {c for c, _ in parse_html(ds_text, cfg).class_uses}
    pages = page_files(cfg)

    page_uses, page_trees = {}, {}
    for rel in pages:
        p = parse_html(read(os.path.join(cfg.root, rel)), cfg)
        u = {}
        for c, ln in p.class_uses:
            u.setdefault(c, ln)
        page_uses[rel], page_trees[rel] = u, p.root
    class_pages = defaultdict(set)
    for rel, u in page_uses.items():
        for c in u:
            class_pages[c].add(rel)

    css_rel = os.path.relpath(cfg.css, cfg.root).replace(os.sep, "/")
    js_rel = os.path.relpath(cfg.js, cfg.root).replace(os.sep, "/")
    tok_rel = os.path.relpath(cfg.tokens, cfg.root).replace(os.sep, "/")
    v = {rid: [] for rid in cfg.rules}

    def add(rid, key, where, msg, **extra):
        v[rid].append(dict(rule=rid, key=f"{rid}|{key}", where=where, msg=msg, **extra))

    # component roots (shared by several rules)
    seps = sp.get("bem_separators", ["__", "--"])
    rootre = bem_root_re(seps)
    roots = {}
    for c in defs:
        m = rootre.match(c)
        if m and m.group(1) in defs and not m.group(1).endswith("-"):
            roots.setdefault(m.group(1), defs[m.group(1)])

    # undefined-class
    if cfg.on("undefined-class"):
        prm = cfg.p("undefined-class")
        hooks = js_hooks(js_text) if prm.get("allow_js_hooks", True) else set()
        ok = lambda c: c in defs or c in hooks or cfg.allowed(c)
        if prm.get("check_pages", True):
            for rel, u in page_uses.items():
                for c, ln in u.items():
                    if not ok(c):
                        add("undefined-class", f"{rel}|{c}", f"{rel}:{ln}", f".{c} is not defined in components.css")
        if prm.get("check_components_js", True):
            for c, ln in jsc.items():
                if not ok(c):
                    add("undefined-class", f"{js_rel}|{c}", f"{js_rel}:{ln}", f".{c} emitted by components.js is not defined in components.css")

    # missing-specimen
    if cfg.on("missing-specimen"):
        for r, ln in sorted(roots.items(), key=lambda x: x[1]):
            if r not in ds_classes and not cfg.allowed(r):
                add("missing-specimen", r, f"{css_rel}:{ln}", f"component .{r} has no specimen in design-system.html")
        for name, ln, cls in sections:
            if len(cls) < sp["section_min_classes"] or any(c in ds_classes or c in roots for c in cls):
                continue
            used = [c for c in cls if c in class_pages or c in jsc]
            if used:
                add("missing-specimen", f"section:{name}", f"{css_rel}:{ln}",
                    f"section '{name}' ({len(cls)} classes, e.g. .{used[0]}) has no specimen in design-system.html")

    # page-scoped-class
    if cfg.on("page-scoped-class"):
        prm = cfg.p("page-scoped-class")
        stop = set(prm["slug_stop_words"])
        prefixes = page_scoped_prefixes(set(class_pages) | set(jsc), pages, prm)
        for c, pgs in class_pages.items():
            if len(pgs) > prm["max_pages"] or c in ds_classes or c in jsc or cfg.allowed(c) or cfg.utility(c):
                continue
            rel = sorted(pgs)[0]
            segs = re.split(r"-+|__", c.lower())
            why = None
            if "-" in c and segs[0] in prefixes:
                why = f"prefix '{segs[0]}-' ~ {prefixes[segs[0]]}"
            elif prm.get("match_own_slug", True):
                own = [w for w in page_words(rel, stop) if len(w) >= prm["min_slug_word_len"] and w in segs]
                if own:
                    why = f"name carries its page slug '{own[0]}'"
            if why:
                add("page-scoped-class", f"{rel}|{c}", f"{rel}:{page_uses[rel][c]}",
                    f".{c} used on {len(pgs)} page(s), not in the DS ({why}): generalise into a component")

    # duplicate-markup
    if cfg.on("duplicate-markup"):
        prm = cfg.p("duplicate-markup")
        skip_tags = set(prm["skip_tags"])
        collapse = prm.get("collapse_repeated_siblings", True)
        suffix_re = re.compile(r"-(?:" + "|".join(prm["state_suffixes"]) + r")$") if prm["state_suffixes"] else None
        comp_roots = set(roots) | {c for c in defs if c in ds_classes}

        def sig(n):
            sem = sorted(c for c in n.classes if not cfg.utility(c))
            return n.tag + ("." + ".".join(sem) if sem else "")

        memo = {}

        def frag(n):
            k = id(n)
            if k in memo:
                return memo[k]
            if not n.kids or n.tag == "svg":
                r = (sig(n), 1, 1)
            else:
                parts, lv, cnt = [], 1, 1
                for kid in n.kids:
                    s_, l, c = frag(kid)
                    if collapse and parts and parts[-1][0] == s_:
                        parts[-1][1] = True
                        continue
                    parts.append([s_, False])
                    lv, cnt = max(lv, l + 1), cnt + c
                r = (sig(n) + "(" + ",".join(x + ("*" if rep else "") for x, rep in parts) + ")", lv, cnt)
            memo[k] = r
            return r

        def family(rel):
            d, b = rel[:-5].rsplit("/", 1) if "/" in rel else ("", rel[:-5])
            while suffix_re and suffix_re.search(b):
                b = suffix_re.sub("", b)
            return d + "/" + b

        def componentised(n):
            for c in n.classes:
                if c in comp_roots:
                    return True
                m = rootre.match(c)
                if m and m.group(1) in comp_roots:
                    return True
                if prm.get("component_wrappers_ok", True):
                    s = c.split("-")
                    if any("-".join(s[:i]) in comp_roots for i in range(1, len(s))):
                        return True
            return False

        occ, meta, node_key = defaultdict(list), {}, {}
        for rel, root in page_trees.items():
            stack = list(root.kids)
            while stack:
                n = stack.pop()
                stack.extend(n.kids)
                if n.tag in skip_tags or not [c for c in n.classes if not cfg.utility(c)]:
                    continue
                key, lv, cnt = frag(n)
                if lv < prm["min_depth"] or cnt < prm["min_elements"]:
                    continue
                node_key[id(n)] = key
                occ[key].append((rel, n.line, n))
                meta[key] = (n, cnt)
        reported = {}
        for key, lst in occ.items():
            per_file = defaultdict(int)
            for r, _, _ in lst:
                per_file[r] += 1
            if len({family(r) for r in per_file}) < prm["min_repeat"] and max(per_file.values()) < prm["min_repeat"]:
                continue
            n0 = meta[key][0]
            if componentised(n0) or all(cfg.allowed(c) or cfg.utility(c) for c in n0.classes):
                continue
            reported[key] = lst
        for key, lst in reported.items():
            parents = set()
            for _, _, n in lst:
                a = n.parent
                while a is not None and node_key.get(id(a)) not in reported:
                    a = a.parent
                parents.add(node_key.get(id(a)) if a is not None else None)
            if len(parents) == 1 and next(iter(parents)) in reported:
                continue  # keep only the outermost repeated structure
            n0, cnt = meta[key]
            root_sig = sig(n0)
            pgs = defaultdict(list)
            for rel, ln, _ in lst:
                pgs[rel].append(ln)
            h = hashlib.sha1(key.encode()).hexdigest()[:8]
            where = ", ".join(f"{r}:{','.join(map(str, sorted(l)[:3]))}" for r, l in sorted(pgs.items())[:4])
            more = f" +{len(pgs)-4} pages" if len(pgs) > 4 else ""
            for rel in pgs:
                add("duplicate-markup", f"{rel}|{root_sig}", f"{rel}:{min(pgs[rel])}",
                    f"<{root_sig}> structure ({cnt} elements, {h}) repeated {len(lst)}x on {len(pgs)} page(s): should be a component",
                    group=h, impact=cnt * len(lst), summary=f"<{root_sig}> {cnt} el x {len(lst)} on {len(pgs)} pages: {where}{more}")

    # token-drift
    if cfg.on("token-drift"):
        prm = cfg.p("token-drift")
        js_vars = set(re.findall(r"--[\w-]+", js_text)) if prm.get("allow_js_set_vars", True) else set()
        vp = prm.get("vendor_var_prefixes", [])
        vendor = re.compile(r"^--(?:" + "|".join(map(re.escape, vp)) + ")-") if vp else re.compile("(?!)")
        if prm.get("report_undefined", True):
            defined = set(tok_defs) | set(var_defs_css)
            for t, ln in sorted(var_uses.items(), key=lambda x: x[1]):
                if t not in defined and t not in js_vars and not vendor.match(t):
                    add("token-drift", f"undef|{t}", f"{css_rel}:{ln}", f"var({t}) is not defined in tokens.css")
        if prm.get("report_unused", True):
            used = set(var_uses) | tok_uses | set(re.findall(r"--[\w-]+", js_text))
            for f in [os.path.join(cfg.root, p) for p in pages] + cfg.extra_ds_css + [cfg.ds]:
                used |= set(re.findall(r"var\(\s*(--[\w-]+)", read(f)))
            for t, ln in sorted(tok_defs.items(), key=lambda x: x[1]):
                if t not in used:
                    add("token-drift", f"unused|{t}", f"{tok_rel}:{ln}", f"{t} is defined but never used")

    # orphan-css
    if cfg.on("orphan-css"):
        prm = cfg.p("orphan-css")
        js_any = set(re.findall(r"[A-Za-z_][\w-]*", js_text))
        js_dyn = tuple(set(re.findall(r"([A-Za-z_][\w-]*(?:--|__|-))[\"'`]?\s*(?:\+|\$\{)", js_text))) \
            if prm.get("count_js_dynamic_prefixes", True) else ()
        mk = css_text.find(prm.get("start_marker", "")) if prm.get("start_marker") else -1
        start_line = css_text.count("\n", 0, mk) + 1 if mk >= 0 else 0
        for c, ln in sorted(defs.items(), key=lambda x: x[1]):
            if ln < start_line or c in class_pages or c in jsc or c in js_any or c in ds_classes or cfg.allowed(c) \
                    or (js_dyn and c.startswith(js_dyn)):
                continue
            add("orphan-css", c, f"{css_rel}:{ln}", f".{c} is defined but used nowhere (pages, components.js, DS)")
    return v


# ---------------------------------------------------------------- output
def key_params(r):
    out = []
    for k, val in r["params"].items():
        if k.endswith("_regex"):
            continue
        if isinstance(val, list):
            s = ",".join(map(str, val[:6])) + (f",+{len(val)-6}" if len(val) > 6 else "")
            val = f"[{s}]"
        out.append(f"{k}={val}")
    return " ".join(out)


def print_rules(cfg):
    print(f"config: {os.path.relpath(CONFIG, PROJECT)}   baseline: {os.path.relpath(cfg.baseline, PROJECT)}")
    print(f"{'id':<18} {'mode':<5}  description")
    print("-" * 100)
    for r in cfg.rules.values():
        mode = r["mode"] + ("" if r["enabled"] else "*")
        print(f"{r['id']:<18} {mode:<5}  {r['description']}")
        print(f"{'':<26}params: {key_params(r)}")
    print("-" * 100)
    print(f"global: exempt_paths={cfg.exempt_paths} exempt_dir_globs={cfg.exempt_dir_globs}")
    print(f"        allow_classes={len(cfg.allow.pattern.split('|(?:'))} patterns, utility_classes={len(cfg.util.pattern.split('|(?:'))} patterns, "
          f"runtime_class_attrs={sorted(cfg.runtime_class_attrs)}")
    if any(not r["enabled"] for r in cfg.rules.values()):
        print("* enabled = false")


def print_report(cfg, v):
    for i, (rid, r) in enumerate(cfg.rules.items(), 1):
        items = v.get(rid, [])
        print(f"\n== {i}. {rid} [{r['mode']}] {r['description']}: {len(items)}")
        if rid == "duplicate-markup":
            groups = {}
            for it in items:
                groups.setdefault(it["group"], it)
            for it in sorted(groups.values(), key=lambda x: -x["impact"]):
                print(f"  [{it['impact']:>4}] {it['summary']}")
            continue
        for it in items:
            print(f"  {it['where']}  {it['msg']}")
    print("\nsummary: " + ", ".join(f"{rid}={len(v.get(rid, []))}" for rid in cfg.rules))


def load_baseline(cfg):
    """-> {rule id: set(keys)} or None"""
    try:
        with open(cfg.baseline) as f:
            d = json.load(f)
    except (OSError, ValueError):
        return None
    return {rid: set(keys) for rid, keys in d.get("rules", {}).items()}


def save_baseline(cfg, base):
    os.makedirs(os.path.dirname(cfg.baseline), exist_ok=True)
    with open(cfg.baseline, "w") as f:
        json.dump({"about": "accepted debt per component-gate rule; shrinks automatically, grows only via --baseline",
                   "rules": {rid: sorted(keys) for rid, keys in sorted(base.items())}}, f, indent=1)
        f.write("\n")


def inputs_stamp(cfg):
    files = [cfg.css, cfg.js, cfg.tokens, cfg.ds, cfg.baseline, CONFIG, os.path.abspath(__file__)] + cfg.extra_ds_css \
        + [os.path.join(cfg.root, p) for p in page_files(cfg)]
    h = hashlib.sha1()
    for f in files:
        try:
            st = os.stat(f)
            h.update(f"{f}:{st.st_mtime_ns}:{st.st_size};".encode())
        except OSError:
            h.update(f"{f}:-;".encode())
    return h.hexdigest()


def hook(cfg):
    try:
        data = json.load(sys.stdin)
    except Exception:
        sys.exit(0)
    tool = data.get("tool_name", "")
    if tool not in ("Write", "Edit", "MultiEdit", "Bash"):
        sys.exit(0)
    if tool != "Bash":
        path = os.path.abspath((data.get("tool_input") or {}).get("file_path", "") or "")
        watched = (cfg.root + os.sep, CONFIG)
        if not path.startswith(watched[0]) and path != CONFIG:
            sys.exit(0)
    base = load_baseline(cfg)
    if base is None:
        sys.exit(0)  # no baseline yet: run --baseline first
    os.makedirs(cfg.cache_dir, exist_ok=True)
    stamp_file = os.path.join(cfg.cache_dir, "stamp")
    stamp = inputs_stamp(cfg)
    if read(stamp_file) == stamp:
        sys.exit(0)  # nothing changed since the last clean run
    v = analyse(cfg)
    # ratchet down: drop fixed debt; never add
    shrunk = {rid: keys & {it["key"] for it in v.get(rid, [])} if cfg.on(rid) else keys for rid, keys in base.items()}
    if shrunk != base:
        save_baseline(cfg, shrunk)
        base = shrunk
        stamp = inputs_stamp(cfg)
    block, warn, unbaselined = [], [], []
    for rid, r in cfg.rules.items():
        if r["mode"] == "off":
            continue
        if rid not in base:
            if v.get(rid):
                unbaselined.append(f"{rid} ({len(v[rid])})")
            continue
        new = [it for it in v.get(rid, []) if it["key"] not in base[rid]]
        (block if r["mode"] == "block" else warn).extend(new)

    def fmt(items):
        lines = [f"[{it['rule']}] {it['where']}  {it['msg']}" for it in items[:cfg.max_listed]]
        if len(items) > cfg.max_listed:
            lines.append(f"... +{len(items)-cfg.max_listed} more")
        return "\n  ".join(lines)

    notes = []
    if warn:
        notes.append("component gate WARNINGS (warn-mode rules, not blocking):\n  " + fmt(warn))
    if unbaselined:
        notes.append("component gate: rules with no baseline yet (warn only until `component-gate.py --baseline`): "
                     + ", ".join(unbaselined))
    if block:
        ids = sorted({it["rule"] for it in block})
        reason = (f"BLOCKED by component gate, rule(s) {', '.join(ids)}: new violations of «все має збиратися на компонентах»:\n  "
                  + fmt(block)
                  + "\nFix: define the class in assets/components.css (shared component or modifier), reuse an existing "
                    "component, move repeated markup into a component (components.css + components.js), and give every "
                    "component a specimen in design-system.html. Full report: `python3 .claude/hooks/component-gate.py --scan`. "
                    "Rules: .claude/gates/component-rules.toml (the user can ask to turn a rule off or make it a warning)."
                  + ("\n\n" + "\n".join(notes) if notes else ""))
        print(json.dumps({"decision": "block", "reason": reason}, ensure_ascii=False))
        sys.exit(0)
    if notes:
        print(json.dumps({"hookSpecificOutput": {"hookEventName": "PostToolUse", "additionalContext": "\n".join(notes)}},
                         ensure_ascii=False))
    else:
        with open(stamp_file, "w") as f:
            f.write(stamp)
    sys.exit(0)


def main():
    try:
        cfg = Cfg()
    except Exception as e:
        if len(sys.argv) > 1:
            sys.exit(f"component-gate: cannot load {CONFIG}: {e}")
        print(json.dumps({"decision": "block", "reason": f"component gate: cannot load {CONFIG}: {e}. Fix the config."}))
        sys.exit(0)
    arg = sys.argv[1] if len(sys.argv) > 1 else ""
    if arg == "--rules":
        print_rules(cfg)
    elif arg == "--scan":
        v = analyse(cfg)
        print_report(cfg, v)
        base = load_baseline(cfg)
        if base is not None:
            new = [it["key"] for rid in cfg.rules if cfg.on(rid) and rid in base for it in v[rid] if it["key"] not in base[rid]]
            print(f"baseline: {sum(map(len, base.values()))} accepted, {len(new)} new"
                  + ("" if not new else ":\n  " + "\n  ".join(sorted(new)[:40])))
    elif arg == "--baseline":
        v = analyse(cfg)
        base = {rid: {it["key"] for it in v[rid]} for rid in cfg.rules if cfg.on(rid)}
        save_baseline(cfg, base)
        print(f"baseline written: {sum(map(len, base.values()))} violations ("
              + ", ".join(f"{rid}={len(k)}" for rid, k in base.items()) + f") -> {os.path.relpath(cfg.baseline, PROJECT)}")
    else:
        hook(cfg)


if __name__ == "__main__":
    main()
