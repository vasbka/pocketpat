# 🐾 Pocket Paws

**One photo. A whole new life together.** A virtual pet game where your real pet becomes the main character of a cozy little world.

This is the first playable prototype, built with Expo (SDK 58) and React Native. It runs on iOS, Android and the web.

## The living room

The pet is a **2.5D character**: a white Bichon drawn in a soft, volumetric cartoon style (generated with Nano Banana), cut into layers (head, ears, tail, legs) and animated in code. It lives in an illustrated three-quarter "dollhouse" room.

- **Idle life**: blinks, ear twitches, looking around, tail wags, yawns, sitting down, wandering, looking out of the window, walking up to say hi. Personality changes how often each habit happens.
- **Depth**: the pet gets smaller towards the back of the room and walks behind or in front of the plant, bowl, basket and bed.
- **Feed**: walks to the bowl and eats. **Play**: play bow, then leaps after a ball. **Bathe**: bubbles and a shake. **Sleep**: walks to bed, yawns, curls up; the lights dim.
- **Pet**: tap "Pet" and the pet comes to the front of the room and sits facing you. Stroke it with your finger to see happy eyes, a fast tail wag and hearts.
- The window shows day or night from your clock.

## Your pet, drawn from a photo

In onboarding the player picks a photo of their pet (with a tip to show the whole pet, from the side or at an angle). The app sends it to the **pet-art server** in `server/`, which paints the pet in six poses in the game's style (Nano Banana via Tripo, about $0.10 and 30 seconds), cuts them out and sends back the art. The app shows the drawn pet blinking; the player keeps it or uses **one free redraw** and picks the drawing they like best. That art then replaces the stand-in Bichon everywhere: the room, the HUD avatar and the dialogs.

The Tripo key stays on the server. The app only needs the server's address in `EXPO_PUBLIC_PET_API_URL` (see `.env.example` and `server/README.md`). Without it, the app works as before with the Bichon.

## What else is in the prototype

- **Onboarding**: photo of your pet (optional), species, name and up to 3 personality traits.
- **Needs** that drop over time: hunger, energy, fun, hygiene and love.
- **Care actions**: feed, play, bathe, cuddle and sleep. The pet reacts based on its personality and can refuse (too full, too tired, hides from the bath).
- **Moods** that follow the pet's lowest need, plus idle thoughts in a speech bubble.
- **Personality** with 10 traits as percentages. Traits change how fast needs drop, how actions land, and which events happen, and they drift slowly with how you raise the pet.
- **XP, levels and life stages** (Baby → Legendary) with coins and hearts.
- **The pet's own schedule**: it naps when tired and wakes up when rested.
- **10 random funny events** with choices (sock thief, 50 pizzas, robot vacuum...). Outcomes depend on personality.
- **Offline life**: when you come back, the pet tells you what it did. After 24 hours away a caretaker keeps it cozy. **The pet never dies.**
- **Diary** of everything that happened, saved on the device.
- **Test tools** tab to speed up time, skip hours or days, and force an event.

## Run it

```bash
npm install
npx expo start        # press w for web, or scan the QR code with Expo Go
npm test              # game engine tests
npm run typecheck
```

## Code layout

- `src/game/engine.ts` is the pure game logic (needs, actions, events, offline catch-up). No React in it, so it's easy to test and to move to a server later.
- `src/game/data.ts` holds the content: needs, traits, stages, room spots and events.
- `src/game/useGame.ts` is the React hook with the game loop and saving.
- `src/pet/brain.ts` decides what the pet does from moment to moment and turns it into animation frames (pure TypeScript, tested).
- `src/pet/rig.ts` and `src/pet/Puppet.tsx` hold the layered Bichon rig and draw it.
- `src/ui/room/` has the room art (vector, `react-native-svg`) and the living room scene.
- `src/pet/art.ts` turns either the Bichon or a pet's drawn art into the poses the puppet draws.
- `src/net/petArt.ts` talks to the pet-art server; `src/ui/DrawPet.tsx` is the "drawing your pet" screen with the redraw.
- `src/ui/` has the onboarding and home screens.
- `server/` is the pet-art server (FastAPI + the photo-to-pet pipeline).
- `tools/cut_pet_layers.py` cuts the generated pose images into the layers in `assets/pet/bichon/`.

## Screenshots

<img src="docs/screenshots/room.png" width="200" /> <img src="docs/screenshots/feed.png" width="200" /> <img src="docs/screenshots/pet.png" width="200" /> <img src="docs/screenshots/sleep.png" width="200" />
