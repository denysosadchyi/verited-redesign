#!/usr/bin/env python3
"""Gate: the design system always shows the current components.

Runs after every Write/Edit/Bash. Whenever a component or a page that a specimen comes from
changes, the design system is rebuilt from it, so an edit made through any instance shows up
in design-system.html without anyone copying markup by hand:
  - assets/components.css changed  -> build-ds-states.py  (forced :hover/:focus/:active copies)
  - components.css / tokens.css / components.js / design-system.html / ds-responsive-notes.json
    changed -> build-ds-responsive.py  (assets/ds-responsive.json for the Responsive panels)
  - any page / components.js / components.css changed -> build-ds-specimens.mjs  (in the
    background, ~25 s; needs the dev server on :8786, started here if it is down)
  - always -> build-ds-nav.py  (one nav link per token group and component)
"""
import os, subprocess, sys, glob, socket, time
R = os.path.join(os.environ.get('CLAUDE_PROJECT_DIR', os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))), 'replica')
C = os.path.expanduser('~/.cache/verited-ds-sync'); os.makedirs(C, exist_ok=True)
STAMP, LOCK, LOG = (os.path.join(C, n) for n in ('stamp', 'lock', 'log'))
mt = lambda p: os.path.getmtime(p) if os.path.exists(p) else 0
run = lambda *a: subprocess.run(a, cwd=R, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60)

try: sys.stdin.read()
except Exception: pass

css = os.path.join(R, 'assets/components.css')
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

SKIP = {'design-system.html', 'app.html', 'nav.html'}
srcs = [p for p in glob.glob(os.path.join(R, '**/*.html'), recursive=True)
        if os.path.basename(p) not in SKIP and '/assets/' not in p]
srcs += [css, os.path.join(R, 'assets/components.js')]
newest = max(mt(p) for p in srcs)
if newest <= mt(STAMP): sys.exit(0)
if os.path.exists(LOCK) and time.time() - mt(LOCK) < 300: sys.exit(0)   # a sync is already running

def up():
    try: socket.create_connection(('127.0.0.1', 8786), 1).close(); return True
    except OSError: return False
if not up():
    subprocess.Popen(['python3', 'dev-server.py'], cwd=os.path.dirname(R), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    for _ in range(20):
        if up(): break
        time.sleep(.25)

# Playwright is banned by the user (2026-12-01): build-ds-specimens.mjs (headless Chromium) no
# longer runs from this hook. Refresh specimens by hand only with the user's OK.
sys.exit(0)

open(LOCK, 'w').close()
# stamp first with the newest source time, so edits made while the sync runs trigger another one
cmd = (f'node build-ds-specimens.mjs >"{LOG}" 2>&1 && python3 build-ds-nav.py >>"{LOG}" 2>&1; '
       f'python3 -c "import os;open(\'{STAMP}\',\'w\').close();os.utime(\'{STAMP}\',({newest},{newest}))"; rm -f "{LOCK}"')
subprocess.Popen(['sh', '-c', cmd], cwd=R, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
