#!/usr/bin/env python3
"""Gate: the design system always shows the current components.

Runs after every Write/Edit/Bash. Whenever a component or a page that a specimen comes from
changes, the design system is rebuilt from it, so an edit made through any instance shows up
in design-system.html without anyone copying markup by hand.
At once, in the hook:
  - assets/components.css changed  -> build-ds-states.py  (forced :hover/:focus/:active copies)
  - components.css / tokens.css / components.js / design-system.html / ds-responsive-notes.json
    changed -> build-ds-responsive.py  (assets/ds-responsive.json for the Responsive panels)
  - always -> build-ds-nav.py  (one nav link per token group and component)
In the background (`sync-ds.py --worker`, detached, one at a time, under nice):
  - starts after 20 s without edits; edits made during a run lead to one more run
  - only pages changed -> build-ds-specimens.mjs --pages=<those that feed a specimen>, nothing if none do
  - components.css / components.js changed -> build-ds-specimens.mjs for every specimen
  - then states, responsive and nav again. Never commits.
  - design-system.html edited during a run -> the result is thrown away and the run repeats
  - a specimen whose component is gone from its page keeps its old copy; the hook names it in one line
Needs the dev server on :8786 (started here if it is down) and Playwright from ~/tools/pw, which the
user allows for the design system only. State and log: ~/.cache/verited-ds-sync.
"""
import glob, json, os, re, signal, socket, subprocess, sys, time
R = os.path.join(os.environ.get('CLAUDE_PROJECT_DIR', os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))), 'replica')
C = os.path.expanduser('~/.cache/verited-ds-sync'); os.makedirs(C, exist_ok=True)
STAMP, LOCK, LOG, NOTE = (os.path.join(C, n) for n in ('stamp', 'lock', 'log', 'note'))
QUIET, STALE = 20, 900   # seconds without edits before a run; age at which a lock counts as abandoned
mt = lambda p: os.path.getmtime(p) if os.path.exists(p) else 0
run = lambda *a: subprocess.run(a, cwd=R, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60)

css = os.path.join(R, 'assets/components.css')
js = os.path.join(R, 'assets/components.js')
ds = os.path.join(R, 'design-system.html')


def rebuild():
    """States, responsive data and menu: plain Python, under a second."""
    if mt(css) > mt(os.path.join(R, 'assets/ds-states.css')):
        run('python3', 'build-ds-states.py')
    # responsive rules per component (Responsive panels + Breakpoints page): rebuilt when the CSS, the
    # matchMedia calls, the specimens or the curated notes change; touched afterwards because the
    # generator leaves an unchanged JSON alone
    resp = os.path.join(R, 'assets/ds-responsive.json')
    resp_src = [css] + [os.path.join(R, f) for f in ('assets/tokens.css', 'assets/components.js', 'design-system.html',
                                                     'assets/ds-responsive-notes.json', 'build-ds-responsive.py')]
    if max(mt(p) for p in resp_src) > mt(resp):
        run('python3', 'build-ds-responsive.py')
        if os.path.exists(resp): os.utime(resp, None)
    run('python3', 'build-ds-nav.py')


def sources():
    skip = {'design-system.html', 'app.html', 'nav.html'}
    out = [p for p in glob.glob(os.path.join(R, '**/*.html'), recursive=True)
           if os.path.basename(p) not in skip and '/assets/' not in p]
    return out + [css, js]


def newest():
    return max(mt(p) for p in sources())


def busy():
    """A live worker holds the lock."""
    if not os.path.exists(LOCK) or time.time() - mt(LOCK) > STALE: return False
    try: os.kill(int(open(LOCK).read() or 0) or -999999, 0); return True
    except (OSError, ValueError): return False


def up():
    try: socket.create_connection(('127.0.0.1', 8786), 1).close(); return True
    except OSError: return False


def server():
    if up(): return
    subprocess.Popen(['python3', 'dev-server.py'], cwd=os.path.dirname(R), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    for _ in range(20):
        if up(): break
        time.sleep(.25)


def log(text):
    with open(LOG, 'a') as f: f.write(time.strftime('%F %T ') + text.rstrip() + '\n')


def specimens(pages):
    """One generator run; the whole process group (node and Chromium) is gone when it returns."""
    cmd = ['nice', '-n', '15', 'node', 'build-ds-specimens.mjs'] + (['--pages=' + ','.join(pages)] if pages else [])
    p = subprocess.Popen(cmd, cwd=R, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, start_new_session=True)
    try: out, _ = p.communicate(timeout=300)
    except subprocess.TimeoutExpired: out = 'TIMEOUT'
    try: os.killpg(p.pid, signal.SIGKILL)
    except OSError: pass
    return p.wait(), out


def worker():
    # one worker at a time: O_EXCL decides between two hooks that fire together
    if os.path.exists(LOCK) and not busy(): os.remove(LOCK)
    try: fd = os.open(LOCK, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
    except FileExistsError: return
    os.write(fd, str(os.getpid()).encode()); os.close(fd)
    if os.path.exists(LOG) and os.path.getsize(LOG) > 200000: os.remove(LOG)
    try:
        repeats = 0
        while newest() > mt(STAMP):
            while time.time() - max(newest(), mt(ds)) < QUIET:
                os.utime(LOCK); time.sleep(2)
            os.utime(LOCK)
            at, since = newest(), mt(STAMP)
            changed = {os.path.relpath(p, R) for p in sources() if mt(p) > since}
            full = bool(changed & {'assets/components.css', 'assets/components.js'})
            feeds = set(re.findall(r'(?:data-ds-src|class="ds-link" href)="([^"?# ]+\.html)', open(ds, encoding='utf-8').read()))
            pages = sorted(changed & feeds)
            code = 0
            if full or pages:
                server()
                t = time.time(); code, out = specimens(None if full else pages)
                log('%s, exit %s, %.0f s\n%s' % ('all' if full else ' '.join(pages), code, time.time() - t, out))
                gone = [l.split(':', 1)[1].strip() for l in out.splitlines() if l.startswith('NOT FOUND:')]
                if code == 3:   # design-system.html was edited meanwhile
                    repeats += 1
                    if repeats < 5: continue
                    note('Design system: specimen sync gave way to other edits 5 times, it retries after the next one'); return
                if gone: note('Design system: no longer on its page, old specimen kept: ' + '; '.join(gone))
                elif code: note('Design system: specimen sync failed (exit %s), see %s' % (code, LOG))
            # the source time from before the run, so edits made during it trigger another one;
            # also after a failure, so a broken page does not start a browser again and again
            open(STAMP, 'w').close(); os.utime(STAMP, (at, at))
            repeats = 0
            rebuild()
    except Exception as e: log('ERROR %r' % e)
    finally:
        try: os.remove(LOCK)
        except OSError: pass


def note(text):
    with open(NOTE, 'w') as f: f.write(text)


if '--worker' in sys.argv:
    worker(); sys.exit(0)

try: sys.stdin.read()
except Exception: pass
rebuild()
# a worktree has no dev server of its own: its pages are synced after the merge
if '/.claude/worktrees/' not in R and newest() > mt(STAMP) and not busy():
    subprocess.Popen([sys.executable, os.path.abspath(__file__), '--worker'], cwd=R, stdin=subprocess.DEVNULL,
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
if os.path.exists(NOTE):   # said once
    text = open(NOTE).read(); os.remove(NOTE)
    print(json.dumps({'hookSpecificOutput': {'hookEventName': 'PostToolUse', 'additionalContext': text}}))
