#!/usr/bin/env python3
"""Take The Night Archivist screenshots with headless Chrome: real renders of the game."""
import http.server, json, socketserver, subprocess, threading, os
from PIL import Image

REPO = os.path.expanduser('~/workspace/makefun-kit-work/escape-src-v2')
GAME = os.path.join(REPO, 'game')
CHROME = os.path.expanduser('~/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell')
PORT = 8977
socketserver.TCPServer.allow_reuse_address = True

class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

os.chdir(GAME)
srv = socketserver.TCPServer(('127.0.0.1', PORT), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()

shots = json.load(open(os.path.join(REPO, 'shots.json')))
outdir = os.path.join(REPO, 'screenshots')
os.makedirs(outdir, exist_ok=True)
for shot in shots:
    png = f"/tmp/escape-{shot['name']}.png"
    url = f"http://127.0.0.1:{PORT}/index.html{shot['query']}"
    cmd = [CHROME, '--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
           '--window-size=1280,720', '--virtual-time-budget=4000',
           f'--screenshot={png}', url]
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    if not os.path.exists(png):
        print('FAILED', shot['name'], r.stderr[-500:]); continue
    img = Image.open(png).convert('RGB')
    print(shot['name'], img.size)
    dest = os.path.join(outdir, shot['name'])
    img.save(dest, 'JPEG', quality=82)
    print(' ->', dest, os.path.getsize(dest), 'bytes')
srv.shutdown()
