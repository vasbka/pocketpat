"""Photo -> animated 2.5D pet (the "run_v2" pipeline from the photo-to-pet test, made server-ready).

Steps for one drawing:
  1. analyse   (Gemini, optional): species, breed guess, coat and features -> added to the prompt
  2. generate  (Nano Banana via Tripo, about $0.10): one 3x2 sheet of 6 poses on pure green
  3. cut       (local): chroma key, find the 6 poses as blobs, label the bottom row
  4. QC        (local + optional Gemini judge): 6 poses? blink found? resemblance >= 6?
               -> on a hard failure, draw again (at most MAX_TRIES images per drawing)
  5. art       (local): poses turned the same way, tail cut for the walk, blink overlay,
               written as webp + art.json in the app's rig format

Tripo is called through tripo-cli, which reads TRIPO_API_KEY from the environment.
Gemini is optional (GEMINI_API_KEY). Without it the pipeline skips the analysis and
the judge, and assumes the bottom row comes back in the order the prompt asks for.
"""
from __future__ import annotations

import base64
import glob
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.request

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

MAX_TRIES = int(os.environ.get('MAX_TRIES', 2))
CREDITS_PER_IMAGE = 10  # 1 USD = 100 Tripo credits
GEMINI = os.environ.get('GEMINI_MODEL', 'gemini-3.5-flash-lite')

POSES = ['three_quarter', 'three_quarter_blink', 'front_sit', 'side_walk', 'sleep', 'play_crouch']

#: Art is written in the same pixel units as the built-in Bichon rig (q34 body is 845 px tall),
#: so the room shows every pet at the same size.
Q34_HEIGHT = 820

SHEET_PROMPT = """Turn the pet in this photo into a game character sprite sheet.
Style: soft volumetric cartoon for a cozy mobile game, rounded shapes, big expressive eyes, subtle fur detail, gentle gradients, soft shading, thin colored outline. It must clearly stay THIS individual pet: keep its exact coat colors, markings, patches, ear shape, eye color, muzzle, tail and body proportions.{desc}
Layout: a 3 columns x 2 rows grid of 6 separate full-body poses of the same character, every pose the same size and fully inside its own cell with wide empty margins, nothing touching or overlapping:
row 1: (1) standing, three-quarter view facing the viewer's left-front, eyes open looking at the viewer; (2) EXACTLY the same as pose 1 in every pixel but with eyes gently closed; (3) sitting, facing the viewer straight on.
row 2: (4) walking, side view facing right; (5) sleeping curled up, eyes closed, head on the right; (6) playful crouch, front legs down, tail up, facing right.
Background: flat pure chroma green #00FF00 everywhere, no floor, no shadows, no text, no labels, no borders, no grid lines."""


def log(*a):
    print(time.strftime('%H:%M:%S'), *a, file=sys.stderr, flush=True)


# ---------------------------------------------------------------- Gemini (optional)
def has_gemini() -> bool:
    return bool(os.environ.get('GEMINI_API_KEY'))


def gemini(parts, schema_hint):
    if not has_gemini():
        return None
    body = {"contents": [{"parts": parts + [{"text": schema_hint}]}],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0}}
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI}:generateContent"
    for i in range(3):
        try:
            req = urllib.request.Request(url, json.dumps(body).encode(), {
                'Content-Type': 'application/json', 'x-goog-api-key': os.environ['GEMINI_API_KEY']})
            r = json.load(urllib.request.urlopen(req, timeout=120))
            return json.loads(r['candidates'][0]['content']['parts'][0]['text'])
        except Exception as e:  # noqa: BLE001 - best effort helper
            log('gemini error', e)
            time.sleep(5 * (i + 1))
    return None


def img_part(path_or_im, max_side=1024):
    im = path_or_im if isinstance(path_or_im, Image.Image) else Image.open(path_or_im)
    im = im.convert('RGB')
    im.thumbnail((max_side, max_side))
    import io
    buf = io.BytesIO()
    im.save(buf, 'JPEG', quality=88)
    return {"inline_data": {"mime_type": "image/jpeg", "data": base64.b64encode(buf.getvalue()).decode()}}


def analyse(photo):
    return gemini([img_part(photo)],
        "Look at the pet in the photo. Reply JSON: {\"species\":\"dog|cat|other\", \"breed_guess\":str, "
        "\"coat\": one sentence describing exact coat colors, markings and patches, "
        "\"features\": one sentence on ears, eyes, muzzle, tail, \"photo_ok\": bool (one clearly visible pet), "
        "\"photo_issue\": str}")


def judge(photo, sheet):
    return gemini([{"text": "Image A: a real pet photo."}, img_part(photo),
                   {"text": "Image B: a cartoon sprite sheet generated from it."}, img_part(sheet, 1536)],
        "Judge strictly as the pet's owner would. Reply JSON: {\"resemblance\": 1-10 (would the owner recognise THEIR pet, "
        "coat colors/markings/ears/proportions), \"consistency\": 1-10 (same character in all poses), "
        "\"defects\": [short strings]}")


# ---------------------------------------------------------------- Tripo / Nano Banana
def generate(photo, prompt, outdir):
    os.makedirs(outdir, exist_ok=True)
    cmd = ['tripo', 'generate', 'image-to-image', photo, '--model', 'banana2', '--prompt', prompt,
           '-p', 'size=2K', '-o', outdir, '--json', '--yes', '--no-open', '--quiet']
    env = {**os.environ, 'TRIPO_CLIENT_APP': os.environ.get('TRIPO_CLIENT_APP', 'pocketpaws-server')}
    p = subprocess.run(cmd, capture_output=True, text=True, timeout=600, env=env)
    imgs = [f for f in glob.glob(outdir + '/**/*', recursive=True)
            if f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp'))]
    if p.returncode != 0 or not imgs:
        log('tripo failed', p.returncode, p.stdout[-400:], p.stderr[-400:])
        return None, (p.stderr or p.stdout)[-300:]
    return imgs[0], None


def pad_landscape(photo, out):
    """Pad the photo to 3:2 with a blurred copy so the model returns a landscape sheet."""
    im = Image.open(photo)
    try:
        from PIL import ImageOps
        im = ImageOps.exif_transpose(im)
    except Exception:  # noqa: BLE001
        pass
    im = im.convert('RGB')
    im.thumbnail((1600, 1600))
    w, h = im.size
    W = max(w, int(h * 1.5)); H = max(h, int(W / 1.5))
    bg = im.resize((W, H)).filter(ImageFilter.GaussianBlur(40))
    bg.paste(im, ((W - w) // 2, (H - h) // 2))
    bg.save(out, quality=92)
    return out


# ---------------------------------------------------------------- cut + QC
def key_green(im):
    a = np.asarray(im.convert('RGB')).astype(float)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    alpha = np.clip(1 - ((g - np.maximum(r, b)) - 40) / 80, 0, 1)
    g2 = np.minimum(g, np.maximum(r, b) + 10)  # despill
    return np.dstack([r, g2, b, alpha * 255]).astype(np.uint8)


def label_blobs(crops):
    """Ask the vision model which crop is which pose and which way each one faces."""
    S = 320
    sheet = Image.new('RGB', (S * len(crops), S + 40), 'white'); d = ImageDraw.Draw(sheet)
    for i, c in enumerate(crops):
        t = c.copy(); t.thumbnail((S - 10, S - 10))
        bg = Image.new('RGBA', t.size, (255, 255, 255, 255)); bg.alpha_composite(t)
        sheet.paste(bg.convert('RGB'), (i * S + 5, 5)); d.text((i * S + S // 2, S + 10), str(i + 1), fill='black')
    return gemini([img_part(sheet, 2000)],
        'These are numbered cartoon pet poses (number under each). Reply JSON {"side_walk": n, "sleep": n, "play_crouch": n, '
        '"faces": {"1": "left|right", ...}} with the number of the best match for: walking seen from the side; sleeping curled up; '
        'playful crouch with front legs down; and for every numbered pose, on which side of the picture its head is. '
        'Use null when no pose matches.') or {}


def cut(sheet_path, outdir):
    rgba = key_green(Image.open(sheet_path)); H, W = rgba.shape[:2]
    fg = rgba[..., 3] > 128; problems = []
    if 1 - fg.mean() < 0.40:
        problems.append('background not green enough')
    closed = ndimage.binary_closing(fg, iterations=6)
    lab, n = ndimage.label(closed)
    if n == 0:
        return {}, ['no pet found on the sheet'], {}
    sizes = ndimage.sum(closed, lab, range(1, n + 1))
    big = [i + 1 for i, s in enumerate(sizes) if s > 0.15 * sizes.max()]
    blobs = []
    for i in big:
        ys, xs = np.where(lab == i)
        blobs.append(dict(i=i, x0=xs.min(), y0=ys.min(), x1=xs.max() + 1, y1=ys.max() + 1, cy=ys.mean(), cx=xs.mean()))
    blobs.sort(key=lambda b: b['cy']); rows = []
    for b in blobs:  # rows by vertical overlap
        if rows and b['cy'] < rows[-1][0]['y1']:
            rows[-1].append(b)
        else:
            rows.append([b])
    for r in rows:
        r.sort(key=lambda b: b['cx'])

    def crop(b):
        pad = 6
        x0, y0, x1, y1 = max(0, b['x0'] - pad), max(0, b['y0'] - pad), min(W, b['x1'] + pad), min(H, b['y1'] + pad)
        c = rgba[y0:y1, x0:x1].copy()
        m = ndimage.binary_dilation(lab[y0:y1, x0:x1] == b['i'], iterations=8)
        c[..., 3] = (c[..., 3] * m).astype(np.uint8)
        if x0 == 0 or y0 == 0 or x1 == W or y1 == H:
            problems.append('a pose touches the image edge')
        return Image.fromarray(c, 'RGBA')

    out, meta = {}, {}
    if not rows or len(rows[0]) < 3:
        problems.append(f'top row has {len(rows[0]) if rows else 0} poses, need 3')
        return out, problems, meta
    for name, b in zip(POSES[:3], rows[0][:3]):
        p = f'{outdir}/{name}.png'; crop(b).save(p); out[name] = p
    rest = [b for r in rows[1:] for b in r] + rows[0][3:]
    crops = [crop(b) for b in rest]
    labels = label_blobs(crops) if crops and has_gemini() else {}
    if not labels and len(crops) == 3:  # no vision model: trust the prompt's order
        labels = {'side_walk': 1, 'sleep': 2, 'play_crouch': 3}
    for name in POSES[3:]:
        k = labels.get(name)
        if isinstance(k, int) and 1 <= k <= len(crops):
            p = f'{outdir}/{name}.png'; crops[k - 1].save(p); out[name] = p
    faces = labels.get('faces') if isinstance(labels.get('faces'), dict) else {}
    meta['faces'] = {}
    for name in POSES[3:]:  # the prompt asks for all of these to face right
        k = labels.get(name)
        meta['faces'][name] = faces.get(str(k)) if faces.get(str(k)) in ('left', 'right') else 'right'
    missing = [p for p in POSES if p not in out]
    if missing:
        problems.append('missing poses: ' + ', '.join(missing))
    return out, problems, meta


def blink_mask(p_open, p_closed):
    """Eyes-closed overlay = pixels that differ between pose 1 and pose 2.

    Returns (overlay RGBA image, box (x, y) in pose-1 pixels, eye centre x as a fraction) or an error."""
    a = Image.open(p_open); b = Image.open(p_closed)
    if abs(a.width - b.width) > 0.06 * a.width or abs(a.height - b.height) > 0.06 * a.height:
        return None, 'eyes-closed pose is not the same size as pose 1'
    b = b.resize(a.size, Image.LANCZOS)
    A = np.asarray(a).astype(float); B = np.asarray(b).astype(float)
    both = (A[..., 3] > 200) & (B[..., 3] > 200)
    d = np.abs(A[..., :3] - B[..., :3]).sum(-1) * both
    m = ndimage.binary_opening(d > 90, iterations=2)
    lab, n = ndimage.label(ndimage.binary_dilation(m, iterations=10))
    if n == 0:
        return None, 'no difference between open and closed eyes'
    sizes = ndimage.sum(m, lab, range(1, n + 1))
    keep = np.zeros_like(m)
    for j in np.argsort(sizes)[::-1][:2]:  # the two eyes (or one, in three-quarter)
        if sizes[j] > 0.0003 * m.size:
            keep |= lab == (j + 1)
    frac = keep.sum() / max(1, (A[..., 3] > 128).sum())
    if keep.sum() == 0 or frac > 0.12:
        return None, f'eye difference not localised ({frac:.0%} of the body changed)'
    ys, xs = np.where(keep)
    if ys.mean() > 0.6 * a.height:
        return None, 'difference found low on the body, not at the eyes'
    alpha = Image.fromarray((keep * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))
    ov = b.copy(); ov.putalpha(Image.fromarray(np.minimum(np.asarray(alpha), np.asarray(b.split()[3]))))
    bb = ov.getbbox()
    return (ov.crop(bb), (bb[0], bb[1]), float(xs.mean() / a.width)), None


# ---------------------------------------------------------------- art for the app
def _alpha_bbox(im):
    al = np.asarray(im.split()[3]) > 40
    ys, xs = np.where(al)
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def _save(im, path):
    im.save(path, 'WEBP', quality=88, method=5)
    return os.path.basename(path)


def build_art(poses, outdir, faces):
    """Write the art set in the app's rig format (see src/pet/art.ts). All poses face right.

    `faces` maps pose -> 'left'|'right' as drawn on the sheet."""
    os.makedirs(outdir, exist_ok=True)
    ims = {k: Image.open(v).convert('RGBA') for k, v in poses.items()}
    for k in list(ims):
        if faces.get(k) == 'left':
            ims[k] = ims[k].transpose(Image.FLIP_LEFT_RIGHT)
    # One scale for every pose, from the three-quarter pose's height.
    x0, y0, x1, y1 = _alpha_bbox(ims['three_quarter'])
    s = Q34_HEIGHT / (y1 - y0)
    R = lambda v: round(float(v) * s, 1)  # noqa: E731

    def pose_entry(key, im, layers):
        bx0, by0, bx1, by1 = _alpha_bbox(im)
        return {'ground': R(by1), 'centerX': R((bx0 + bx1) / 2), 'headTop': R(by0), 'layers': layers}

    def body(key, im, name='body'):
        return {'name': name, 'src': _save(im, f'{outdir}/{key}_{name}.webp'), 'at': [0, 0], 'size': [R(im.width), R(im.height)]}

    art = {'version': 1, 'poses': {}}
    q = ims['three_quarter']
    art['poses']['q34'] = pose_entry('q34', q, [body('q34', q)])
    blink_err = None
    if 'three_quarter_blink' in poses:
        # The blink diff must use the same orientation as the q34 image.
        p_open, p_closed = f'{outdir}/_q.png', f'{outdir}/_qb.png'
        q.save(p_open)
        qb = ims['three_quarter_blink']
        qb.save(p_closed)
        res, blink_err = blink_mask(p_open, p_closed)
        if res:
            ov, (bx, by), _ = res
            art['poses']['q34']['blink'] = {'src': _save(ov, f'{outdir}/q34_blink.webp'), 'at': [R(bx), R(by)],
                                            'size': [R(ov.width), R(ov.height)]}
        for p in (p_open, p_closed):
            os.remove(p)
    if 'front_sit' in ims:
        art['poses']['front'] = pose_entry('front', ims['front_sit'], [body('front', ims['front_sit'])])
    if 'side_walk' in ims:
        art['poses']['side'] = pose_entry('side', ims['side_walk'], side_layers(ims['side_walk'], outdir, R))
    if 'sleep' in ims:
        art['poses']['sleep'] = pose_entry('sleep', ims['sleep'], [body('sleep', ims['sleep'])])
    if 'play_crouch' in ims:
        art['poses']['play'] = pose_entry('play', ims['play_crouch'], [body('play', ims['play_crouch'])])
    # Small round avatar for the HUD: the top of the front pose.
    fr = ims.get('front_sit', q)
    fx0, fy0, fx1, fy1 = _alpha_bbox(fr)
    side = int(min(fx1 - fx0, fy1 - fy0) * 0.62)  # the head sits top-centre when sitting
    cx = (fx0 + fx1) // 2
    av = fr.crop((cx - side // 2, fy0, cx + side // 2, fy0 + side))
    av.thumbnail((256, 256))
    art['avatar'] = _save(av, f'{outdir}/avatar.webp')
    with open(f'{outdir}/art.json', 'w') as f:
        json.dump(art, f, indent=1)
    return art, blink_err


def side_layers(im, outdir, R):
    """Walk pose (facing right): a tail layer that wags around its root, and the body.

    The masks are soft and add up to 1, so at rest the pair looks exactly like the pose."""
    A = np.asarray(im).astype(float); al = A[..., 3] > 128
    H, W = al.shape
    x0, y0, x1, y1 = _alpha_bbox(im)
    bw, bh = x1 - x0, y1 - y0
    m = np.zeros((H, W), np.uint8)
    tx1 = int(x0 + 0.24 * bw); ty1 = int(y0 + 0.62 * bh)
    m[:ty1, :tx1] = 255
    tail = np.asarray(Image.fromarray(m).filter(ImageFilter.GaussianBlur(float(bw) * 0.02))).astype(float) / 255
    out = []
    t = A.copy(); t[..., 3] = A[..., 3] * tail
    b = A.copy(); b[..., 3] = A[..., 3] * (1 - tail)
    timg = Image.fromarray(t.astype(np.uint8), 'RGBA'); bimg = Image.fromarray(b.astype(np.uint8), 'RGBA')
    if timg.getbbox() and (np.asarray(timg.split()[3]) > 128).sum() > 0.01 * al.sum():
        out.append({'name': 'tail', 'src': _save(timg, f'{outdir}/side_tail.webp'), 'at': [0, 0],
                    'size': [R(W), R(H)], 'pivot': [R(tx1), R(ty1 - 0.05 * bh)]})
        out.append({'name': 'body', 'src': _save(bimg, f'{outdir}/side_body.webp'), 'at': [0, 0], 'size': [R(W), R(H)]})
    else:
        out.append({'name': 'body', 'src': _save(im, f'{outdir}/side_body.webp'), 'at': [0, 0], 'size': [R(W), R(H)]})
    return out


# ---------------------------------------------------------------- one drawing
def draw(photo, workdir, artdir, on_stage=lambda s: None):
    """Make one art set from a photo. Returns a result dict; result['ok'] says whether art was written."""
    shutil.rmtree(workdir, ignore_errors=True); os.makedirs(workdir)
    T0 = time.time(); res = {'attempts': [], 'credits': 0}
    on_stage('looking')
    padded = pad_landscape(photo, f'{workdir}/input.jpg')
    info = analyse(photo)
    res['analysis'] = info
    if info and info.get('photo_ok') is False:
        res['photo_issue'] = info.get('photo_issue')
    desc = (f"\nThe pet: {info.get('breed_guess', '')}. Coat: {info.get('coat', '')} Features: {info.get('features', '')}"
            if info else '')
    best = None
    for attempt in range(1, MAX_TRIES + 1):
        on_stage('painting')
        adir = f'{workdir}/try{attempt}'
        sheet, err = generate(padded, SHEET_PROMPT.format(desc=desc), adir)
        a = {'attempt': attempt}
        if not sheet:
            a['error'] = f'generation failed: {err}'; res['attempts'].append(a); time.sleep(5); continue
        res['credits'] += CREDITS_PER_IMAGE
        on_stage('cutting')
        poses, problems, meta = cut(sheet, adir)
        verdict = judge(photo, sheet) if not problems else None
        passed = not problems and (verdict is None or verdict.get('resemblance', 0) >= 6)
        a.update(sheet=sheet, poses=poses, problems=problems, judge=verdict, meta=meta, passed=passed)
        res['attempts'].append(a)
        log('attempt', attempt, 'passed' if passed else 'FAILED', problems, verdict)
        if passed:
            best = a; break
        if best is None or len(poses) > len(best['poses']):
            best = a
    if not best or 'three_quarter' not in best.get('poses', {}):
        res.update(ok=False, error='could not draw the pet', total_s=round(time.time() - T0, 1))
        return res
    # Which way does the three-quarter pose face? The closed-eye diff tells us where the eyes are.
    poses = best['poses']
    faces = dict(best['meta'].get('faces', {}))
    if 'three_quarter_blink' in poses:
        r, _ = blink_mask(poses['three_quarter'], poses['three_quarter_blink'])
        if r and r[2] < 0.5:
            faces['three_quarter'] = faces['three_quarter_blink'] = 'left'
    art, blink_err = build_art(poses, artdir, faces)
    shutil.copy(best['sheet'], f'{artdir}/sheet.png')
    res.update(ok=True, art=art, blink_problem=blink_err, passed=best['passed'], total_s=round(time.time() - T0, 1))
    return res


if __name__ == '__main__':
    r = draw(sys.argv[1], sys.argv[2] + '/work', sys.argv[2] + '/art')
    print(json.dumps({k: r.get(k) for k in ('ok', 'passed', 'credits', 'total_s', 'error')}))
