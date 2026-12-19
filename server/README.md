# Pet-art server

Turns the photo a player picks in the app into that pet's own 2.5D art: six poses
drawn by Nano Banana (through Tripo) in the game's soft cartoon style, cut out,
turned to face the same way, with a blink and a wagging tail for the walk. About
$0.10 and 30 seconds per drawing.

The Tripo key lives **only here**, as a server secret. The app knows nothing but the
server's address.

## API

| Call | What it does |
| --- | --- |
| `POST /v1/pets` (multipart: `photo`, `device`, `species`) | Saves the photo, starts drawing, returns the job |
| `GET /v1/pets/{id}` | `status` (`working` / `done` / `failed`), `stage`, drawn `versions` with art URLs, `redrawsLeft` |
| `POST /v1/pets/{id}/redraw` | The one free redraw (or another try after a failed drawing) |
| `GET /files/{id}/{n}/{file}` | Art images (webp) |
| `GET /health` | Whether the Tripo and Gemini keys are set |

The art JSON uses the same pixel units and pose names as the built-in Bichon rig
(`src/pet/rig.ts`), so the app draws it with the same puppet code.

## Settings (environment variables)

| Name | Needed | Meaning |
| --- | --- | --- |
| `TRIPO_API_KEY` | yes, **secret** | Tripo API key (Tripo dashboard → API keys). Pays for the drawings. |
| `GEMINI_API_KEY` | optional, **secret** | Free Gemini key. Adds the pet's breed and coat to the prompt, checks the likeness, and labels the poses. Without it the server trusts the sheet's layout. |
| `APP_TOKEN` | optional | If set, the app must send it as `X-App-Token` (set `EXPO_PUBLIC_PET_API_TOKEN` in the app). Keeps casual bots out; it's not a real secret because it ships in the app. |
| `DAILY_BUDGET_USD` | default 3 | Stops new drawings for the day once the server has spent this much. |
| `PETS_PER_DEVICE_PER_DAY` | default 3 | New pets one phone can start per day. |
| `FREE_REDRAWS` | default 1 | Redraws per pet. |
| `MAX_TRIES` | default 2 | Images per drawing when the first one fails the checks. |
| `DATA_DIR` | default `./data` | Where photos and art are kept. Needs a persistent disk. |
| `PUBLIC_URL` | optional | The server's public address, if it's behind a proxy that hides it. |

## Run it locally

```bash
cd server
pip install -r requirements.txt
npm install -g tripo-cli
TRIPO_API_KEY=... uvicorn app:app --port 8787
# in the app folder:
EXPO_PUBLIC_PET_API_URL=http://<your computer's LAN IP>:8787 npx expo start
```

Tests (offline, no keys): `python -m unittest discover server/tests`

## Deploy (Fly.io, about $2–5 a month)

Any host that runs a Docker image with a persistent disk works. With Fly.io:

```bash
cd server
fly launch --no-deploy --copy-config      # pick a free app name, keep fly.toml
fly volumes create pet_art --size 1
fly secrets set TRIPO_API_KEY=...          # type it in your own terminal, never in chat
fly secrets set GEMINI_API_KEY=...         # optional
fly deploy
```

Then point the app at it, for EAS builds:

```bash
npx eas-cli@latest env:set --name EXPO_PUBLIC_PET_API_URL --value https://<app>.fly.dev \
  --environment production --environment preview --environment development --visibility plaintext
```

and for local runs put `EXPO_PUBLIC_PET_API_URL=https://<app>.fly.dev` in `.env.local`.

Why not a Supabase Edge Function: the cut step is image processing in numpy/scipy,
and Edge Functions allow about 2 s of CPU per request. A small container is simpler.
