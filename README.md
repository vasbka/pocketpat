# 🐾 Pocket Paws

**One photo. A whole new life together.** A virtual pet game where your real pet becomes the main character of a cozy little world.

This is the first playable prototype, built with Expo (SDK 58) and React Native. It runs on iOS, Android and the web.

## What's in the prototype

- **Onboarding**: photo of your pet (optional), species, name and up to 3 personality traits.
- **Needs** that drop over time: hunger, energy, fun, hygiene and love.
- **Care actions**: feed, play, bathe, cuddle and sleep. The pet reacts based on its personality and can refuse (too full, too tired, hides from the bath).
- **Moods** that follow the pet's lowest need, plus idle thoughts in a speech bubble.
- **Personality** with 10 traits as percentages. Traits change how fast needs drop, how actions land, and which events happen, and they drift slowly with how you raise the pet.
- **XP, levels and life stages** (Baby → Legendary) with coins and hearts.
- **One room** where the pet wanders on its own, naps when tired (sometimes on the sofa instead of the bed) and wakes up when rested.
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
- `src/ui/` has the screens: onboarding, home and the room.

## Screenshots

<img src="docs/screenshots/2-home.png" width="260" /> <img src="docs/screenshots/4-event.png" width="260" /> <img src="docs/screenshots/6-away.png" width="260" />
