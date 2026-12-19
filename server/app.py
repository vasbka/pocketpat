"""Pocket Paws pet-art server.

Turns a pet photo from the app into that pet's 2.5D art set, using the photo-to-pet
pipeline (pipeline.py). The Tripo key lives only here, as the TRIPO_API_KEY secret.

  POST /v1/pets                 multipart: photo, device, species  -> {id, status}
  GET  /v1/pets/{id}            status, stage, drawn versions with art URLs, redraws left
  POST /v1/pets/{id}/redraw     draw again (one free redraw per pet)
  GET  /files/{id}/{n}/{file}   the art images
  GET  /health

A pet id is a random 128-bit token: knowing it is what lets a device read its pet.
Spending is capped per device per day and for the whole server per day.
"""
from __future__ import annotations

import json
import os
import re
import secrets
import threading
import time
import traceback
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from fastapi import FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

import pipeline

DATA = Path(os.environ.get('DATA_DIR', './data')).resolve()
APP_TOKEN = os.environ.get('APP_TOKEN', '')  # optional shared token the app sends as X-App-Token
PUBLIC_URL = os.environ.get('PUBLIC_URL', '').rstrip('/')
FREE_REDRAWS = int(os.environ.get('FREE_REDRAWS', 1))
PETS_PER_DEVICE_PER_DAY = int(os.environ.get('PETS_PER_DEVICE_PER_DAY', 3))
DAILY_BUDGET_USD = float(os.environ.get('DAILY_BUDGET_USD', 3))
MAX_PHOTO_BYTES = 12 * 1024 * 1024
DAY = 24 * 3600

(DATA / 'pets').mkdir(parents=True, exist_ok=True)
pool = ThreadPoolExecutor(max_workers=int(os.environ.get('MAX_CONCURRENT', 3)))  # Tripo allows about 4 at once
lock = threading.Lock()
app = FastAPI(title='Pocket Paws pet art')
# The phone app doesn't need CORS; the web build (expo web) does.
app.add_middleware(CORSMiddleware, allow_origins=['*'], allow_methods=['GET', 'POST'], allow_headers=['*'])

ID_RE = re.compile(r'^[a-f0-9]{32}$')
FILE_RE = re.compile(r'^[a-z0-9_]+\.(webp|png)$')


# ---------------------------------------------------------------- storage
def pet_dir(pid: str) -> Path:
    if not ID_RE.match(pid):
        raise HTTPException(404, 'no such pet')
    return DATA / 'pets' / pid


def load(pid: str) -> dict:
    f = pet_dir(pid) / 'job.json'
    if not f.exists():
        raise HTTPException(404, 'no such pet')
    return json.loads(f.read_text())


def save(job: dict) -> None:
    d = pet_dir(job['id'])
    tmp = d / 'job.json.tmp'
    tmp.write_text(json.dumps(job, indent=1))
    tmp.replace(d / 'job.json')


def ledger() -> dict:
    f = DATA / 'ledger.json'
    return json.loads(f.read_text()) if f.exists() else {'spend': [], 'pets': []}


def save_ledger(led: dict) -> None:
    cut = time.time() - 2 * DAY
    led = {k: [e for e in v if e['at'] > cut] for k, v in led.items()}
    (DATA / 'ledger.json').write_text(json.dumps(led))


def spent_today(led: dict) -> float:
    return sum(e['usd'] for e in led['spend'] if e['at'] > time.time() - DAY)


# ---------------------------------------------------------------- work
def run_drawing(pid: str, n: int) -> None:
    def stage(s: str) -> None:
        with lock:
            job = load(pid); job['stage'] = s; save(job)

    try:
        d = pet_dir(pid)
        res = pipeline.draw(str(d / 'photo.jpg'), str(d / f'work{n}'), str(d / f'v{n}'), on_stage=stage)
    except Exception:  # noqa: BLE001
        traceback.print_exc()
        res = {'ok': False, 'error': 'server error', 'credits': 0}
    with lock:
        led = ledger(); led['spend'].append({'at': time.time(), 'usd': res.get('credits', 0) / 100}); save_ledger(led)
        job = load(pid)
        job['credits'] = job.get('credits', 0) + res.get('credits', 0)
        job['stage'] = None
        if res.get('ok'):
            job['versions'].append({'n': n, 'passed': res.get('passed'), 'art': res['art'], 'at': time.time()})
            job['status'] = 'done'
            job['error'] = None
        else:
            job['status'] = 'done' if job['versions'] else 'failed'
            job['error'] = res.get('error') or 'could not draw the pet'
            if job['versions']:  # a failed redraw gives the redraw back
                job['redraws_left'] += 1
        if res.get('photo_issue'):
            job['photo_issue'] = res['photo_issue']
        save(job)


def start_drawing(job: dict) -> None:
    job['runs'] = job.get('runs', 0) + 1
    n = job['runs']
    job['status'] = 'working'; job['stage'] = 'queued'
    save(job)
    pool.submit(run_drawing, job['id'], n)


@app.on_event('startup')
def recover() -> None:
    """Drawings cut short by a restart are marked so the app can ask again."""
    for f in (DATA / 'pets').glob('*/job.json'):
        job = json.loads(f.read_text())
        if job['status'] == 'working':
            job['status'] = 'done' if job['versions'] else 'failed'
            job['stage'] = None
            job['error'] = 'interrupted, please try again'
            f.write_text(json.dumps(job, indent=1))


# ---------------------------------------------------------------- API
def check_token(token: str | None) -> None:
    if APP_TOKEN and not secrets.compare_digest(token or '', APP_TOKEN):
        raise HTTPException(401, 'bad app token')


def public(job: dict, request: Request) -> dict:
    base = PUBLIC_URL or str(request.base_url).rstrip('/')

    def with_urls(art: dict, n: int) -> dict:
        u = lambda name: f"{base}/files/{job['id']}/{n}/{name}"  # noqa: E731
        poses = {}
        for k, p in art['poses'].items():
            p = {**p, 'layers': [{**l, 'src': u(l['src'])} for l in p['layers']]}
            if 'blink' in p:
                p['blink'] = {**p['blink'], 'src': u(p['blink']['src'])}
            poses[k] = p
        return {**art, 'poses': poses, 'avatar': u(art['avatar'])}

    return {
        'id': job['id'],
        'status': job['status'],
        'stage': job.get('stage'),
        'error': job.get('error'),
        'photoIssue': job.get('photo_issue'),
        'redrawsLeft': job['redraws_left'],
        'versions': [{'n': v['n'], 'passed': v.get('passed'), 'art': with_urls(v['art'], v['n'])} for v in job['versions']],
    }


@app.get('/health')
def health():
    return {'ok': True, 'gemini': pipeline.has_gemini(), 'tripo': bool(os.environ.get('TRIPO_API_KEY'))}


@app.post('/v1/pets')
async def create_pet(request: Request, photo: UploadFile = File(...), device: str = Form(...),
                     species: str = Form('dog'), x_app_token: str | None = Header(None)):
    check_token(x_app_token)
    data = await photo.read()
    if not data or len(data) > MAX_PHOTO_BYTES:
        raise HTTPException(413, 'photo too large (max 12 MB)')
    device = device[:64]
    with lock:
        led = ledger()
        today = [e for e in led['pets'] if e['device'] == device and e['at'] > time.time() - DAY]
        if len(today) >= PETS_PER_DEVICE_PER_DAY:
            raise HTTPException(429, 'too many new pets today, try again tomorrow')
        if spent_today(led) >= DAILY_BUDGET_USD:
            raise HTTPException(503, 'pet drawing is resting for today, try again tomorrow')
        pid = secrets.token_hex(16)
        d = pet_dir(pid); d.mkdir(parents=True)
        (d / 'photo.jpg').write_bytes(data)
        try:
            pipeline.Image.open(d / 'photo.jpg').verify()
        except Exception:  # noqa: BLE001
            raise HTTPException(400, 'that file is not a photo')
        led['pets'].append({'at': time.time(), 'device': device}); save_ledger(led)
        job = {'id': pid, 'device': device, 'species': species[:16], 'created': time.time(), 'status': 'queued',
               'stage': None, 'versions': [], 'redraws_left': FREE_REDRAWS, 'credits': 0, 'error': None}
        start_drawing(job)
    return public(job, request)


@app.get('/v1/pets/{pid}')
def get_pet(pid: str, request: Request, x_app_token: str | None = Header(None)):
    check_token(x_app_token)
    return public(load(pid), request)


@app.post('/v1/pets/{pid}/redraw')
def redraw(pid: str, request: Request, x_app_token: str | None = Header(None)):
    check_token(x_app_token)
    with lock:
        job = load(pid)
        if job['status'] == 'working':
            raise HTTPException(409, 'already drawing')
        if job['status'] == 'failed':  # the first drawing failed: trying again is free
            job.setdefault('failed_runs', 0)
            job['failed_runs'] += 1
            if job['failed_runs'] > 2:
                raise HTTPException(429, 'no more tries for this photo, pick another one')
        else:
            if job['redraws_left'] <= 0:
                raise HTTPException(429, 'no redraws left')
            job['redraws_left'] -= 1
        if spent_today(ledger()) >= DAILY_BUDGET_USD:
            raise HTTPException(503, 'pet drawing is resting for today, try again tomorrow')
        start_drawing(job)
    return public(job, request)


@app.get('/files/{pid}/{n}/{name}')
def files(pid: str, n: int, name: str):
    if not FILE_RE.match(name) or name == 'sheet.png':
        raise HTTPException(404)
    f = pet_dir(pid) / f'v{n}' / name
    if not f.exists():
        raise HTTPException(404)
    return FileResponse(f, media_type='image/webp' if name.endswith('.webp') else 'image/png',
                        headers={'Cache-Control': 'public, max-age=31536000, immutable'})
