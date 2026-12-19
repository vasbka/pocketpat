# Pocket Paws — MVP Spec

> **One photo. A whole new life together.**

Status: draft v0.2 · 2026-12-19 · Owner: vasyl

This spec turns the "first version" scope from the game concept (section 18) into something buildable: what's in and out, screens, data model, balance numbers, tech stack, how photo-to-cartoon works, and a milestone plan. All numbers are starting values meant to be tuned in playtests, and they live in one config file (`src/game/balance.ts`) so they can change without code changes elsewhere.

---

## 1. Goals and non-goals

### What the MVP must prove

1. **Recognition.** Players upload a photo and say "that's actually my pet." Target: ≥ 70% of players keep the first generated pet (no regenerate / no abandon).
2. **Attachment.** Players come back several times a day to see what their pet is up to. Target: ≥ 3 sessions/day for D1 players, D1 retention ≥ 40%, D7 ≥ 15%.
3. **Progression.** Players want to give the pet a better life. Target: median player reaches level 10 in their first week and buys ≥ 5 furniture items.

### In scope (from section 18)

| Feature | MVP shape |
|---|---|
| Personalized pet from a photo | Dogs and cats only. Upload 1 photo → AI generates a 2.5D cartoon pet in 4–6 poses on a body template. "Adopt" path for people without a pet. |
| Feeding, sleeping, playing, bathing | 6 needs, 6 care actions, offline decay with a safety floor. |
| Pet emotions and reactions | Mood from needs + personality; per-action reactions; personality-specific refusals. |
| Growth and leveling | Levels 1–20 in MVP (Baby, Toddler, Junior). XP curve defined to 100 for later. |
| One customizable room | One room, 6×6 placement grid, 6 wallpapers, 6 floors. |
| 30 furniture items | Full list in §6.1. Each has a pet interaction. |
| 30 accessories | Full list in §6.2. 5 slots, 4 rarity tiers in MVP. |
| 3 mini-games | Fetch, Food Catcher, Memory Match. |
| 5 adventure locations | Neighborhood, Local Park, Forest, Beach, Mountains, with choice events. |
| Daily rewards and missions | 7-day login calendar + 3 daily missions. |
| Random funny events | 25 events in the library, 2–4 per day, each with player responses. |

### Out of scope for MVP

Memory album, cooking/crafting, multiple pets, family mode, social, dream world, specializations (level 36+), extra rooms, seasonal events, real-world walk sync, real-money purchases and ads (the economy is built ready for them, see §8.5). Levels 21+ are locked behind a "more coming soon" cap.

### Key decisions made in this spec

| Decision | Why |
|---|---|
| **6 needs instead of 8.** Thirst is folded into Hunger (bowl = food + water); Activity is folded into Fun. | 8 bars on a phone screen is noisy and doubles the chores. Thirst and Activity come back with the kitchen and garden rooms. |
| **Level cap 20.** | Covers 3 life stages (~7 weeks of play), enough to test retention. Later stages need content we don't have yet. |
| **No IAP or ads at launch.** Gems are earn-only. | Validate fun first. Store review is simpler. Wiring is in place for M6. |
| **2.5D pet** (decided by vasyl): AI-generated base poses cut into layers and animated in code on a few body templates. No 3D. | Best likeness and lowest cost in our tests (~$0.10/image vs ~$1.55/pet for 3D). See §9.3. |
| **Dogs and cats only** at launch. | Body templates only need to cover 8 body types. |
| **iOS and Android together** (decided by vasyl). | Expo builds both from one codebase. |
| **English, Russian and Spanish** at launch (decided by vasyl). | See §9.6. |
| **Name: Pocket Paws** (decided by vasyl). | Still needs a store and domain availability check. |
| **Supabase backend.** | Auth, Postgres, storage and server functions in one service, with a generous free tier. |

---

## 2. Core loop

```
Open app → see what the pet is doing (event / reaction / adventure result)
  → care for needs (+XP, +hearts)
  → play a mini-game or send on adventure (+coins, +XP)
  → spend coins on furniture / accessories
  → pet uses the new stuff on its own (surprise)
  → close app → push notification later ("Bruno is back from the forest!")
```

Session targets: 1–3 min quick visits, 5–10 min optional decorating/mini-game sessions.

---

## 3. Screens

Navigation: one main **Home** screen with the pet; everything else is a bottom sheet or a modal screen pushed over it. A 4-button bottom bar: **Home · Adventure · Shop · Wardrobe**, plus a top bar with currencies and a menu.

| # | Screen | Purpose | Key elements |
|---|---|---|---|
| S1 | **Splash / Welcome** | First launch | Logo, "Bring your pet home" / "Adopt a pet" buttons, sign-in later. |
| S2 | **Photo capture** | Get the source photo | Camera or library picker, framing guide, tips ("face visible, good light, one pet"). |
| S3 | **Pet details** | Onboarding form | Name, species (dog or cat, auto-detected), body type (auto-detected, editable), gender, birthday, favorite food (pick 1 of 8), personality (pick up to 3 traits), favorite activity (pick 1), "Start as a baby" toggle. |
| S4 | **Generating** | Hide ~30–90 s wait | Progress animation, fun facts, the form from S3 is shown here to fill while waiting (S2 → S4 with S3 inside). |
| S5 | **Reveal & confirm** | Recognition moment | Generated pet, already animated in the three-quarter view, "That's them!" / "Try again" (2 free retries) / change body type. |
| S6 | **Adopt** | No-photo path | Pick dog or cat, body type and colour presets, then S3. |
| S7 | **Arrival cutscene** | First session | Cardboard box opens: blanket, toy, welcome letter written in the pet's voice using its name and traits. |
| S8 | **Home (room)** | Main screen | Room with furniture, pet walking/idling, need ring around the pet's avatar button, care action dock (Feed, Sleep, Play, Bathe, Pet, Explore). Event bubble when a random event is pending. |
| S9 | **Pet card** | Stats | Level and XP bar, life stage, 6 need bars, mood, personality radar (10 traits), hearts, days together. |
| S10 | **Feed picker** | Choose food | Food inventory row, buy more inline. Favorite food marked. |
| S11 | **Decorate mode** | Edit room | Grid overlay, drag/rotate/store furniture, wallpaper and floor tabs. |
| S12 | **Shop** | Spend coins/gems | Tabs: Food, Furniture, Accessories, Room (wallpaper/floor). Items locked by level show the level. |
| S13 | **Wardrobe** | Dress the pet | 5 slots, owned items grid, preview on pet, rarity frames. |
| S14 | **Adventure map** | Send pet out | 5 locations (locked ones greyed with level), duration, reward hints, "Send" button. Timer when the pet is away. |
| S15 | **Adventure choice event** | Mid-adventure decision | Shown on next open if triggered: story card + 3–4 choices. |
| S16 | **Adventure results** | Payoff | Short story text, loot reveal, XP/coins. |
| S17 | **Mini-game hub** | Pick a game | 3 games, plays left at full reward today. |
| S18 | **Mini-games** (×3) | Play | See §7.4. Result screen with coins/XP/trait gain. |
| S19 | **Random event card** | Funny moment | Illustration/animation, text, 2–3 response buttons, result. |
| S20 | **Daily** | Retention | 7-day login calendar + 3 daily missions with claim buttons. |
| S21 | **Welcome back** | Absence summary | "While you were away…" list: caretaker visits, what the pet did, items found. |
| S22 | **Level up / stage up** | Celebration | Unlocked items/locations; stage-up shows the pet "growing" (see §9.3). |
| S23 | **Settings / Account** | Housekeeping | Sign in with Apple/Google (to keep the pet across devices), notifications, sound, delete account and data, privacy policy. |

### Pet behavior on Home (S8)

The pet is never static. A simple behavior picker runs every 8–15 s while the app is open:

1. If a need is < 25 → show that need's "ask" animation (bowl nudge, yawn, scratch, bring toy).
2. Else, with weights from personality, pick an idle behavior: wander, sit, sleep on furniture, use a furniture item (§6.1 interaction), play with a toy, look at the player, zoomies.
3. Lazy pets prefer sofa/bed; Playful pets bring toys; Curious pets inspect new furniture first; Mischievous pets sometimes knock things over (cosmetic only).

---

## 4. Pet simulation

### 4.1 Needs

All needs are 0–100. 100 = fully satisfied. Decay is per real hour.

| Need | Icon | Decay/h (awake) | Decay/h (asleep) | Satisfied by | Gain |
|---|---|---:|---:|---|---:|
| Hunger | 🍗 | 8 | 3 | Feed (food item) | +20 to +60 by food |
| Energy | ⚡ | 6 | **+25 (recovers)** | Sleep (put to bed / naps on furniture) | +25/h asleep |
| Hygiene | 🛁 | 3 | 1 | Bathe (mini interaction: scrub foam, rinse) | → 100 |
| Fun | 🎾 | 7 | 0 | Play (toy, mini-game, furniture) | +15 per play, +30 per mini-game |
| Affection | 💕 | 5 | 0 | Pet / cuddle (rub gesture on the pet) | +5 per stroke, max +40 per session |
| Curiosity | 🧠 | 3 | 0 | Adventures, new furniture, events | +40 adventure, +15 new item |

Extra effects:
- Adventures: Hunger −15, Energy −10 to −30 (by length), Hygiene −10 to −30 (Forest/Beach/Mountains are "muddy").
- Mini-games: Energy −8, Hunger −5.
- Personality modifiers: Lazy −25% Energy decay but −20% Fun from active play; Playful +25% Fun decay; Affectionate +30% Affection decay and +50% Affection gain; Foodie +20% Hunger decay and +50% gain from favorite food; Independent −40% Affection decay; Curious +40% Curiosity decay.

### 4.2 Offline rules (the pet never dies)

- Decay is computed on open from `last_tick_at` (server time), capped per need.
- **Floor while offline: 20.** No need drops below 20 from offline decay. Only in-session decay can go lower (to 0).
- **> 12 h away:** a virtual caretaker (Granny Maple NPC) "visits" and raises any need under 40 to 40. Shown on S21.
- **> 72 h away:** the pet goes on vacation. Needs freeze at their values; on return, all needs reset to ≥ 60, the pet returns with a souvenir item and a story.
- At 0 the pet is just sad/sleepy/dirty. There is no sickness, no death, no running away.

### 4.3 Sleep

- Player can put the pet to bed any time Energy < 80. Waking is automatic at Energy 100 or manual.
- Night mode: between 22:00 and 07:00 local, if the app is closed, the pet is asleep (Energy recovers, other decays use the asleep column). This makes the morning check-in feel good.

### 4.4 Mood

```
care = weighted avg of needs  (Hunger .25, Energy .15, Hygiene .10, Fun .20, Affection .20, Curiosity .10)
mood_score = care + personality_bias + recent_event_bonus (±10, decays over 2 h)
```

| Mood | Score | Face / body |
|---|---|---|
| Ecstatic | ≥ 85 | Big smile, tail wag/purr, hops |
| Happy | 65–84 | Smile |
| Okay | 45–64 | Neutral |
| Grumpy | 25–44 | Ears down, turns away |
| Sad | < 25 | Teary eyes, lies down |

Overrides (shown even if mood is fine): **Sleepy** (Energy < 20), **Hungry** (Hunger < 20), **Dirty** (Hygiene < 25, visible dirt overlay), **Bored** (Fun < 20).

Mood effects: Ecstatic/Happy gives ×1.2 XP from care actions; Grumpy has a 25% chance to refuse non-favorite food or a bath ("hides under the bed"), Sad pets don't go on adventures until a need is fixed (gentle nudge, not a punishment).

### 4.5 Personality

- 10 traits (Lazy, Playful, Curious, Affectionate, Independent, Foodie, Mischievous, Intelligent, Brave, Shy), each 0–100.
- Onboarding: up to 3 picked traits start at 70–80; the rest start at a random 25–45.
- **Drift:** actions nudge traits. Playing → Playful +0.5; adventures → Brave +0.5 and Curious +0.3; cuddles → Affectionate +0.2; skipping bath for 2 days → Mischievous +0.5, etc. Cap ±5 per trait per week, and traits never drop below 10. The full mapping lives in `balance.ts`.
- Top 3 traits are shown as the pet's "personality" on S9.
- Traits influence: idle behaviors (§3), need decay (§4.1), reactions (§4.6), event outcomes (§7.6), adventure choices (§7.3), mini-game bonuses (Intelligent: Memory gets +1 peek; Playful: Fetch ball slower).

### 4.6 Reactions

Each care action has a reaction picked from (mood × top trait × need level). MVP needs ~60 short reaction lines + animation tags, for example:

- Feed favorite food while Hunger < 50 → "zoomies", text "Bruno inhales the chicken in 3 seconds."
- Feed broccoli to a Foodie with Hunger > 70 → refuses, pushes bowl away.
- Bathe a Shy/Grumpy pet → hides first; player taps the hiding spot to coax them out (+Affection).
- Pet a pet that's asleep → sleepy smile, small Affection gain, no wake.

---

## 5. Progression

### 5.1 XP sources

| Source | XP |
|---|---:|
| Care action that raises a need below 70 | 10 |
| Care action when the need is ≥ 70 | 2 |
| Mini-game | 15–40 (by score) |
| Adventure | 20 / 35 / 50 / 80 / 120 (by location) |
| Random event response | 10 |
| Daily mission | 50 each |
| Placing a new furniture item (first time) | 15 |

Expected engaged player: ~600 XP/day (12 care × 10, 5 mini-games × 30, 4 adventures × ~40, 3 missions × 50, 4 events × 10).

### 5.2 Level curve

`xp_to_next(L) = round(40 × L^1.5 / 5) × 5`

| Level | XP to next | Cumulative | ~Day reached (600 XP/day, first day boosted) |
|---:|---:|---:|---:|
| 1 | 40 | 40 | Day 1 |
| 5 | 445 | 1,130 | Day 2 |
| 6 (Toddler) | 590 | 1,720 | Day 3 |
| 10 | 1,265 | 5,710 | Day 9 |
| 11 (Junior) | 1,460 | 7,170 | Day 12 |
| 15 | 2,325 | 15,130 | Day 25 |
| 20 (MVP cap) | 3,580 | 30,445 | Day ~50 |

First-session boost: the first day's tutorial missions give 300 bonus XP so the player hits level 3–4 in the first session.

### 5.3 Life stages and unlocks

| Stage | Levels | Visual | Unlocks in MVP |
|---|---|---|---|
| 🍼 Baby | 1–5 | Baby proportions (head ×1.25, body ×0.8) | Feed, Sleep, Pet, Bathe, Neighborhood (L1), Park (L3) |
| 🧸 Toddler | 6–10 | Proportions tween toward adult | Play with toys, Fetch (L6), Forest (L6), Food Catcher (L8), Beach (L10) |
| 🎾 Junior | 11–20 | Adult proportions | Memory Match (L11), Mountains (L15), trick animations (L12, L16, L20) |

"Keep baby look" toggle (S23) keeps the baby look forever. Baby and Toddler looks come from the same layers (bigger head, smaller body and legs), so they cost nothing extra to generate.

Each level up gives 50 coins + 2 gems; each stage up gives 200 coins + 10 gems + 1 exclusive accessory.

### 5.4 Hearts

- Earned only from care: +1 per care action that fixes a need < 50, +1 per 10 strokes, +5 for responding kindly to a random event. Daily cap 30.
- Never purchasable.
- Spent on **relationship rewards**: unlock special interactions (high-five 50, hug animation 100, "sleep in your lap" 200, trick "spin" 300, custom nickname call 400) and the "Best friends" badge (1,000).

---

## 6. Content

Rarity tiers in MVP: ⚪ Common, 🟢 Uncommon, 🔵 Rare, 🟣 Epic. (Legendary and Mythical are reserved for later and for paid content.)

### 6.1 Furniture (30)

Each item has a footprint on the 6×6 grid and an optional interaction the pet uses on its own.

| # | Item | Size | Price | Unlock | Rarity | Pet interaction |
|---:|---|---|---:|---:|---|---|
| 1 | Cardboard box | 1×1 | starter | – | ⚪ | Sleeps inside (Energy, Fun +) |
| 2 | Old blanket | 1×1 | starter | – | ⚪ | Naps |
| 3 | Food & water bowl | 1×1 | starter | – | ⚪ | Eats here (required for Feed) |
| 4 | Squeaky toy | 1×1 | starter | – | ⚪ | Plays (Fun +) |
| 5 | Basic pet bed | 2×1 | 150 | 1 | ⚪ | Sleeps (+10% Energy regen) |
| 6 | Round rug | 2×2 | 120 | 1 | ⚪ | Rolls on it |
| 7 | Small plant | 1×1 | 80 | 1 | ⚪ | Sniffs, Mischievous knocks it over |
| 8 | Floor lamp | 1×1 | 100 | 2 | ⚪ | – (decor) |
| 9 | Wall clock | wall | 90 | 2 | ⚪ | Watches pendulum |
| 10 | Window with curtains | wall | 200 | 2 | ⚪ | Looks outside (Curiosity +) |
| 11 | Scratching post / chew bone stand | 1×1 | 180 | 3 | ⚪ | Scratches/chews (Fun +) |
| 12 | Toy basket | 1×1 | 220 | 3 | 🟢 | Brings a toy to the player |
| 13 | Armchair | 1×1 | 350 | 4 | 🟢 | Curls up (Lazy loves it) |
| 14 | Bookshelf | 2×1 | 400 | 5 | 🟢 | Sniffs books (Intelligent +) |
| 15 | Cozy sofa | 3×1 | 600 | 5 | 🟢 | Sleeps & relaxes (+15% Energy regen) |
| 16 | Coffee table | 2×1 | 300 | 6 | 🟢 | Hides under it |
| 17 | Television | 2×1 | 700 | 6 | 🟢 | Watches cartoons (Fun +, falls asleep) |
| 18 | Aquarium | 2×1 | 800 | 7 | 🔵 | Watches fish (Curiosity +) |
| 19 | Mirror | wall | 350 | 7 | 🟢 | Discovers reflection (event trigger) |
| 20 | Tunnel tube | 2×1 | 450 | 8 | 🟢 | Runs through (Fun +) |
| 21 | Trampoline | 2×2 | 900 | 9 | 🔵 | Bounces (Fun ++) |
| 22 | Fluffy deluxe bed | 2×2 | 1,200 | 10 | 🔵 | Sleeps (+30% Energy regen) |
| 23 | Piano | 2×1 | 1,500 | 11 | 🔵 | Steps on keys (sound) |
| 24 | Computer desk | 2×1 | 1,300 | 12 | 🔵 | "Plays games" |
| 25 | Indoor tent | 2×2 | 1,000 | 13 | 🔵 | Camps (Curiosity +, Brave +) |
| 26 | Robot vacuum | 1×1 | 1,100 | 14 | 🔵 | Chases it or fears it (by trait) |
| 27 | Cat tree / climbing tower | 2×2 | 1,600 | 15 | 🔵 | Climbs, sleeps on top |
| 28 | Fireplace | 2×1 | 2,000 | 17 | 🟣 | Warms up (Energy regen, cozy aura) |
| 29 | Hammock | 2×1 | 30 gems | 10 | 🟣 | Swings and naps |
| 30 | Royal pet throne | 2×2 | 60 gems | 18 | 🟣 | Sits proudly (Ecstatic mood +5) |

Also: 6 wallpapers and 6 floors (1 starter each, 5 at 100–600 coins).
Total coin cost of all coin furniture ≈ 15,700 (plus ≈ 1,700 for wallpapers and floors).

### 6.2 Accessories (30)

Slots: **Head**, **Eyes**, **Neck**, **Body**, **Back**.

| # | Item | Slot | Price | Unlock | Rarity |
|---:|---|---|---:|---:|---|
| 1 | Red collar | Neck | starter | – | ⚪ |
| 2 | Bandana | Neck | 60 | 1 | ⚪ |
| 3 | Bow tie | Neck | 80 | 2 | ⚪ |
| 4 | Bell collar | Neck | 120 | 3 | ⚪ |
| 5 | Flower crown | Head | 150 | 3 | 🟢 |
| 6 | Baseball cap | Head | 100 | 2 | ⚪ |
| 7 | Beanie | Head | 120 | 4 | ⚪ |
| 8 | Party hat | Head | 90 | 1 | ⚪ |
| 9 | Round glasses | Eyes | 110 | 3 | ⚪ |
| 10 | Sunglasses | Eyes | 200 | 5 | 🟢 |
| 11 | Heart glasses | Eyes | 250 | 6 | 🟢 |
| 12 | Sleep mask | Eyes | 180 | 4 | 🟢 |
| 13 | Striped sweater | Body | 250 | 4 | 🟢 |
| 14 | Raincoat | Body | 300 | 6 | 🟢 |
| 15 | Pajamas (Cozy Sunday) | Body | 350 | 7 | 🟢 |
| 16 | Hawaiian shirt | Body | 400 | 10 | 🟢 |
| 17 | Hoodie | Body | 380 | 8 | 🟢 |
| 18 | Little backpack | Back | 300 | 6 | 🟢 |
| 19 | Explorer hat | Head | 500 | Adventure drop (Forest) | 🔵 |
| 20 | Seashell necklace | Neck | – | Adventure drop (Beach) | 🔵 |
| 21 | Crystal pendant | Neck | – | Adventure drop (Mountains) | 🔵 |
| 22 | Pirate hat | Head | 700 | 12 | 🔵 |
| 23 | Wizard hat | Head | 800 | 14 | 🔵 |
| 24 | Superhero cape | Back | 900 | 13 | 🔵 |
| 25 | Bee wings | Back | 25 gems | 8 | 🔵 |
| 26 | Astronaut helmet | Head | 40 gems | 15 | 🟣 |
| 27 | Tuxedo (Little Businessman) | Body | 45 gems | 16 | 🟣 |
| 28 | Fairy wings | Back | 50 gems | 18 | 🟣 |
| 29 | Toddler stage badge | Neck | – | Stage reward (L6) | 🔵 |
| 30 | Junior crown | Head | – | Stage reward (L11) | 🟣 |

Accessories are separate layers attached to anchors on the body template (head top, eye line, neck, back) and follow that layer as it moves. Body-slot items (sweaters, shirts) need one fitted version per body template (8), so keep that slot small in MVP. See §9.3.

### 6.3 Food (8)

| Food | Hunger | Price | Notes |
|---|---:|---:|---|
| Kibble | +25 | 5 | Always available |
| Chicken | +40 | 12 | |
| Fish | +40 | 12 | |
| Carrot | +20 | 6 | Some pets refuse |
| Apple slices | +20 | 6 | |
| Broccoli | +25 | 6 | Most pets refuse unless very hungry (comedy) |
| Cheese treat | +15, Fun +10 | 10 | |
| Birthday cake | +50, Fun +30 | 40 | Mood +10 for 2 h |

Favorite food (chosen at onboarding) gives ×1.5 Hunger and +5 Affection.
Starter inventory: 10 kibble, 3 of the favorite food.

---

## 7. Systems

### 7.1 Economy summary

| Currency | Earn | Spend | Expected/day (engaged) |
|---|---|---|---:|
| 🪙 Coins | Mini-games, adventures, missions, login, level ups | Food, furniture, accessories, room styles | ~500 |
| 💎 Gems | Level ups, stage ups, login day 7, weekly mission chest, rare adventure drops | Premium cosmetics (items 29–30, 25–28), adventure skip (later) | ~4 |
| ❤ Hearts | Care only (§5.4) | Relationship rewards | ~20–30 |

Sinks vs faucets: food costs ~40–80 coins/day for a player who feeds 4–6 times, so net ~420 coins/day goes to furniture/accessories. All coin furniture (≈ 15.7k) + room styles (≈ 1.7k) + coin accessories (≈ 6.3k) ≈ 23.7k coins take ~55–60 days, a bit longer than reaching level 20 (~50 days), so there is always something to buy.

Start balance: 300 coins, 10 gems.

### 7.2 Daily rewards and missions

**Login calendar (7-day loop, resets if a day is missed only after 2 missed days):**
50 coins · 1 favorite food ×3 · 100 coins · 5 gems · 150 coins · random accessory (⚪/🟢) · 15 gems + 200 coins.

**Daily missions:** 3 per day from a pool of ~20, each 50 XP + 40 coins. Completing all 3 gives a small chest (50 coins or 2 gems). Examples: "Feed 3 times", "Bathe your pet", "Play Fetch once", "Send your pet on 2 adventures", "Respond to a funny event", "Pet your pet for 30 seconds", "Place a furniture item".
Missions refresh at 04:00 local.

### 7.3 Adventures

One adventure at a time in MVP. The pet is shown as "away" in the room (empty bed, note on the floor).

| Location | Unlock | Duration | Energy | XP | Coins | Loot table (pick 2–3 rolls) |
|---|---:|---:|---:|---:|---:|---|
| Neighborhood | L1 | 5 min | −10 | 20 | 15–30 | Stick, pebble, lost sock, coin pouch (+20) |
| Local Park | L3 | 15 min | −15 | 35 | 30–60 | Ball, flower, feather, bandana (2%) |
| Forest | L6 | 30 min | −20 | 50 | 50–90 | Mushroom, berry, pinecone, Explorer hat (3%) |
| Beach | L10 | 1 h | −25 | 80 | 80–140 | Shell, starfish, sunglasses (5%), Seashell necklace (3%) |
| Mountains | L15 | 2 h | −30 | 120 | 120–220 | Crystal, rare stone, 1–3 gems (10%), Crystal pendant (3%) |

- MVP loot items other than accessories are **collectibles** shown on a "Treasures" shelf (S9 tab) and sellable for 5–30 coins. They become cooking/crafting ingredients in the next update.
- Brave trait ≥ 60: +10% coins. Curious ≥ 60: +1 loot roll on 30% of trips.
- **Choice events:** 35% chance per adventure. The adventure pauses at the midpoint; a push says "Bruno found something! What should he do?" The player picks on S15 (if they don't pick within the remaining time, the pet decides by its top trait). Each event has 3–4 choices; each choice has an outcome table where traits shift the odds. MVP needs 4 events per location (20 total).

Example (Forest):
> Bruno discovered a mysterious hole underneath an old tree.
> - **Dig deeper** → 60% (+20% if Brave ≥ 60) mushroom ×3 + 30 coins; else muddy (Hygiene −20), funny story.
> - **Look for another entrance** → 50% (+20% if Curious ≥ 60) rare loot roll; else nothing, +Curiosity.
> - **Ask a squirrel for help** → 70% (−30% if Shy ≥ 60) a new squirrel friend memory line + berries.
> - **Return home** → safe, +10 coins, Affection +10 ("missed you").

### 7.4 Mini-games

All are 60–90 s, single-thumb, built with Reanimated/Skia. Full rewards for the first 5 plays/day across all games; after that, rewards are ×0.25 (XP still counts toward missions). Each costs Energy −8 and gives Fun +30.

| Game | Unlock | Mechanic | Score → reward | Trait |
|---|---:|---|---|---|
| 🎾 Fetch | L6 | Swipe to throw; the pet runs for it; tap at the right moment to catch frisbees/balls in a timing ring. 60 s. | 20 coins + 1/catch (max 60), XP 15–40 | Playful +0.5, Athletic later |
| 🍎 Food Catcher | L8 | Drag the pet left/right, catch falling food, avoid broccoli/bombs; speed ramps. 60 s. | 20 coins + 1 per 10 pts (max 60), XP 15–40 | Foodie +0.5 |
| 🧩 Memory Match | L11 | 4×4 cards with item icons, 3 star thresholds by moves/time. | 25/40/60 coins by stars, XP 20/30/40 | Intelligent +0.5 |

Tutorial unlock: the first Fetch session is available at L3 as a tutorial (one-time) so the player sees a mini-game in the first session.

### 7.5 Notifications (local, via expo-notifications)

- Adventure finished / choice event waiting.
- One "needs you" nudge per day max when 2+ needs < 30 (written in the pet's voice: "Bruno is staring at his empty bowl").
- Random event teaser, max 1/day.
- Hard cap: 3 notifications/day, none 22:00–08:00. All toggleable.

### 7.6 Random funny events

- Engine: on each app open and every 10 min in session, roll for an event if none is pending. Base chance 25%, max 4/day, min 90 min between events. Offline "events" are generated in the Welcome Back summary (S21), max 2.
- Each event has: trigger conditions (needs, traits, owned furniture, time of day), a one-line setup, an animation tag, 2–3 responses, and outcomes (needs, traits, coins, item, mood bonus).
- Responses usually map to **Laugh it off** / **Gently correct** / **Join in**. They nudge traits (correcting lowers Mischievous; joining in raises Playful; laughing raises Affection).
- Some events give a collectible (the stolen sock becomes a trophy on the Treasures shelf).

MVP library (25):

1. Steals a sock and refuses to return it.
2. Knocks the plant off the table. *(needs Small plant)*
3. Falls asleep inside the cardboard box. *(needs Cardboard box)*
4. Discovers its reflection in the mirror. *(needs Mirror)*
5. Brings you a mysterious gift (random collectible).
6. Accidentally orders 50 virtual pizzas (−0 coins, gets 1 pizza slice food).
7. Tries to cook breakfast (flour everywhere, Hygiene −20).
8. Becomes afraid of the robot vacuum. *(needs Robot vacuum)*
9. Secretly redecorates the room (one furniture item moved).
10. Sleeps on the expensive sofa instead of the new bed. *(needs Sofa + bed)*
11. Chases its own tail for 5 minutes.
12. Hides your slipper under the rug.
13. Gets stuck in the tunnel tube. *(needs Tunnel)*
14. Barks/meows at the TV villain. *(needs TV)*
15. Tries to catch fish in the aquarium. *(needs Aquarium)*
16. Plays the piano at 3 AM. *(needs Piano; Welcome Back only)*
17. Rolls in a mud puddle (after Forest/Beach).
18. Steals the last cheese treat from the fridge.
19. Builds a "nest" out of all its toys.
20. Sneezes at a flower and looks offended.
21. Brings a leaf as a "present" and waits for praise.
22. Stares at a wall for no reason (Curious).
23. Refuses to get off your keyboard. *(needs Computer desk)*
24. Learns to open the toy basket. *(needs Toy basket; Intelligent)*
25. Hiccups and is surprised by each one.

Events never take away purchased items or currency.

---

## 8. Data model

The client holds the full game state and simulates it locally (offline-first). The server stores the authoritative copy, validates spends and timers, and owns everything time-based (adventure completion, daily resets) using server time.

### 8.1 Client types (TypeScript)

```ts
type Species = 'dog' | 'cat';                          // more species later
type BodyTemplate = 'small_fluffy_dog' | 'small_shorthair_dog' | 'compact_dog'
                  | 'long_dog' | 'medium_dog' | 'large_dog'
                  | 'shorthair_cat' | 'longhair_cat';
type Trait = 'lazy' | 'playful' | 'curious' | 'affectionate' | 'independent'
           | 'foodie' | 'mischievous' | 'intelligent' | 'brave' | 'shy';
type NeedKey = 'hunger' | 'energy' | 'hygiene' | 'fun' | 'affection' | 'curiosity';
type Stage = 'baby' | 'toddler' | 'junior';           // more later
type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythical';
type Slot = 'head' | 'eyes' | 'neck' | 'body' | 'back';

interface Pet {
  id: string;
  ownerId: string;
  name: string;
  species: Species;
  breed?: string;
  bodyTemplate: BodyTemplate;
  gender: 'male' | 'female' | 'unknown';
  birthday?: string;               // ISO date
  adoptedAt: string;               // first day together
  favoriteFoodId: string;
  favoriteActivity: 'fetch' | 'cuddles' | 'walks' | 'naps' | 'treats' | 'exploring';
  keepBabyLook: boolean;
  appearance: PetAppearance;        // generated 2.5D layers
  traits: Record<Trait, number>;    // 0–100
  needs: Record<NeedKey, number>;   // 0–100
  isAsleep: boolean;
  level: number;
  xp: number;                       // xp into current level
  hearts: number;
  lastTickAt: string;               // server time of last simulation tick
  status: 'home' | 'adventure' | 'vacation';
}

interface PetAppearance {
  sourcePhotoPath: string;          // private storage path
  generationId: string;
  poses: Record<PoseKey, PoseLayers>;  // cut layers per base pose
  palette: { primary: string; secondary: string; eyes: string };  // for fallback/UI tint
  isTemplate: boolean;              // true for adopt / fallback pets
}
type PoseKey = 'stand_q34' | 'sit_front' | 'stand_side' | 'lie_q34' | 'sleep_side' | 'play_bow';
type LayerKey = 'head' | 'ear_l' | 'ear_r' | 'body' | 'legs_front' | 'legs_back' | 'tail';
interface PoseLayers {
  layers: Partial<Record<LayerKey, { url: string; x: number; y: number; pivotX: number; pivotY: number; z: number }>>;
  eyes: { l: { x: number; y: number; r: number }; r: { x: number; y: number; r: number } };  // painted blinks
  anchors: Partial<Record<Slot, { layer: LayerKey; x: number; y: number; scale: number; rot: number }>>;
}

interface Wallet { coins: number; gems: number; }

interface InventoryItem { itemId: string; qty: number; }       // food, collectibles
interface OwnedItem    { itemId: string; acquiredAt: string; } // furniture, accessories

interface RoomLayout {
  wallpaperId: string;
  floorId: string;
  placements: { itemId: string; x: number; y: number; rot: 0 | 90 | 180 | 270 }[];
}

interface Outfit { equipped: Partial<Record<Slot, string>>; }

interface Adventure {
  id: string;
  locationId: string;
  startedAt: string;
  endsAt: string;                   // server time
  choiceEvent?: { eventId: string; firesAt: string; chosen?: string; resolvedBy?: 'player' | 'pet' };
  result?: { coins: number; xp: number; loot: string[]; storyText: string };
  claimedAt?: string;
}

interface PetEvent {
  id: string;
  eventDefId: string;
  firedAt: string;
  response?: string;
  outcome?: object;
}

interface DailyState {
  date: string;                     // local date of the 04:00 reset
  missions: { defId: string; progress: number; target: number; claimed: boolean }[];
  loginStreakDay: number;           // 1–7
  miniGamePlaysAtFullReward: number;
  heartsEarnedToday: number;
  eventsFiredToday: number;
}
```

Static content (items, foods, locations, events, missions, reactions, balance numbers) is **data, not code**: JSON files in `src/content/` bundled with the app, with a `content_version`. Later these can move to a remote config.

### 8.2 Server tables (Postgres / Supabase)

| Table | Key columns | Notes |
|---|---|---|
| `profiles` | `id (= auth.uid)`, `created_at`, `timezone`, `locale`, `push_token` | One row per user. Anonymous auth on first launch, link Apple/Google later. |
| `pets` | `id`, `owner_id`, `name`, `species`, … `traits jsonb`, `needs jsonb`, `level`, `xp`, `hearts`, `status`, `last_tick_at`, `state_version int` | `state_version` for optimistic concurrency on sync. |
| `pet_generations` | `id`, `pet_id`, `status (queued/running/done/failed/rejected)`, `source_path`, `style`, `provider`, `model`, `cost_cents`, `error`, `created_at`, `finished_at` | One row per generation attempt. Counts retries. |
| `pet_poses` | `generation_id`, `pose_key`, `rig jsonb`, `layer_paths jsonb` | Cut layers (transparent WebP) and pivots/anchors per base pose. |
| `wallets` | `user_id`, `coins`, `gems` | Changes only through server functions. |
| `ledger` | `id`, `user_id`, `currency`, `delta`, `reason`, `ref_id`, `created_at` | Append-only; every currency change. Debugging and anti-cheat. |
| `inventory` | `user_id`, `item_id`, `qty` | Food and collectibles. |
| `owned_items` | `user_id`, `item_id`, `acquired_at` | Furniture and accessories. |
| `room_layouts` | `pet_id`, `layout jsonb`, `updated_at` | |
| `outfits` | `pet_id`, `equipped jsonb` | |
| `adventures` | `id`, `pet_id`, `location_id`, `started_at`, `ends_at`, `choice_event jsonb`, `result jsonb`, `claimed_at` | Server decides result at start (seeded) to block reroll cheating. |
| `pet_events` | `id`, `pet_id`, `event_def_id`, `fired_at`, `response`, `outcome jsonb` | Feeds the memory album later. |
| `daily_state` | `user_id`, `date`, `missions jsonb`, `login_streak_day`, … | |
| `analytics_events` | optional; prefer PostHog | |

Row-level security: every table is readable/writable only by its owner (`owner_id = auth.uid()`), and `wallets`/`ledger`/`adventures` are write-only through server functions.

### 8.3 Sync model

- Client simulates needs/mood/behavior locally for smooth play and offline use.
- Client sends batched **actions** (`feed`, `bathe`, `buy`, `place`, `equip`, `start_adventure`, `claim_adventure`, `minigame_result`, `event_response`, `claim_mission`) to a `sync` server function every 30 s and on background.
- The server replays actions against its copy with server time, clamps impossible values (e.g. mini-game score above a max for its duration, more than 5 full-reward plays), applies wallet changes, and returns the new state + `state_version`.
- Conflicts: server wins; client re-applies local-only cosmetic state (room layout) on top.

### 8.4 Server functions (Supabase Edge Functions)

| Function | Purpose |
|---|---|
| `POST /pets/generate` | Start a photo → cartoon generation job. |
| `GET /pets/:id/generation` | Poll job status (also via Realtime subscription). |
| `POST /sync` | Apply action batch, return state. |
| `POST /adventures/start`, `/claim`, `/choose` | Timed adventures with server time. |
| `POST /shop/buy` | Validate price/level, debit wallet, write ledger. |
| `POST /daily/claim` | Login reward and missions. |
| `cron: daily-reset` | Per-timezone daily rollover (or lazily on first sync of the day). |
| `cron: push-dispatch` | Server push for adventure done if local scheduling was missed. |

### 8.5 Monetization readiness (not active in MVP)

- `wallets.gems` and `ledger.reason='iap'` already exist; IAP via RevenueCat (`react-native-purchases`) can be added in M6 without schema changes.
- Store items carry `price: { coins?: number; gems?: number; sku?: string }`.
- Rewarded ads hooks: "double adventure loot" button slot on S16, "bonus chest" on S20, hidden behind a feature flag.

---

## 9. Tech stack

### 9.1 App

| Area | Choice | Notes |
|---|---|---|
| Framework | **Expo** (latest stable SDK, SDK 58 at time of writing; 59 is in beta), TypeScript, **EAS Build / Submit / Update** | EAS project id `2c123fc9-8cb5-4b18-b694-e96cd87a917e`. |
| Navigation | **expo-router** | File-based routes for S1–S23. |
| State | **Zustand** + `persist` middleware on MMKV (`react-native-mmkv`) | Single `gameStore` with slices: pet, wallet, inventory, room, daily, adventure. |
| Game loop | A pure TypeScript `simulate(state, fromTime, toTime)` module in `src/game/` | No React inside; unit tested with Jest. Same code runs in the Edge Function (Deno) for server replay. |
| Rendering & animation | **react-native-reanimated** + **@shopify/react-native-skia** | Room as depth-layered scenes; pet as a layered rig per body template (§9.3). The prototype's layered Bichon (`src/pet/`) is the starting point. |
| Gestures | **react-native-gesture-handler** | Petting (rub), dragging furniture, mini-games. |
| Images | **expo-image**, **expo-image-picker**, **expo-camera**, **expo-image-manipulator** | Resize source photo to ≤ 1536 px before upload. |
| Sound | **expo-audio** | SFX + 1 ambient loop. |
| Haptics | **expo-haptics** | Petting, catches, rewards. |
| Notifications | **expo-notifications** | Local scheduling + Expo push for server-sent. |
| Analytics | **PostHog** (React Native SDK) | Funnel: install → photo → reveal → keep → D1. |
| Crash reporting | **Sentry** (`@sentry/react-native`) | |
| Tests | Jest for `src/game/`, Maestro for 3 smoke flows (onboarding, feed, adventure). | |

### 9.2 Backend

**Supabase**: Postgres + Row Level Security, Auth (anonymous → Apple/Google linking), Storage (private bucket `pet-photos`, bucket `pet-art` served by signed URL), Edge Functions (Deno), Realtime (generation job status), cron (`pg_cron`).

Why not Firebase: SQL + RLS fits the ledger/economy well, and Edge Functions can share the TypeScript `simulate` module. Either would work.

### 9.3 Photo → 2.5D pet pipeline

**Decided (2026-12-19): the pet is 2.5D**, a soft, volumetric 2D cartoon (rounded shapes, soft shading and gradients, subtle fur, big expressive eyes, coloured outlines) animated as layers in code, with no 3D model. 2.5D is the game's long-term look; no 3D migration is planned. Real test on vasyl's Bichon: 2.5D ≈ $0.10 per image versus ≈ $1.55 per pet for the 3D route (image + 3D model + rig + one walk clip). Test page: [3D vs 2.5D pet](https://claude.ai/artifact/F5doQGXfiFPdsNNjNSFMVy). The exact style variant is still being chosen ([art styles page](https://claude.ai/artifact/Wp5LAkvLFhZKvbLyZ32MGe)).

**Goal:** from one photo, automatically produce a recognizable pet in 4–6 base poses, cut into layers, that fits one of a few body templates and can play 30–50 reusable animations. **Dogs and cats only at launch.**

#### Views and base poses

| Pose | View | Used for |
|---|---|---|
| Standing | Three-quarter (**main view**) | Default in the room, feeding, playing |
| Sitting | Front | Petting, reactions, eye contact with the player |
| Standing / walking | Side | Walking and running across the room, adventures |
| Lying down | Three-quarter | Resting, watching TV |
| Sleeping curled up | Side | Sleep, naps in boxes and beds |
| Play bow | Three-quarter | Play, fetch, excitement |

Back view is later. Eyes are always visible in the main view, because eye contact drives attachment.

#### Body templates

One rig per body type, not one rig for every animal. Each template defines the layer list (head, ears, body, front legs, back legs, tail, eyes, mouth), pivot points, accessory anchors and the animation clips.

| Template | Example breeds |
|---|---|
| Small fluffy dog | Bichon, Pomeranian, Maltese |
| Small short-haired dog | Chihuahua, Miniature Pinscher |
| Compact dog | French Bulldog, Pug |
| Long-bodied dog | Dachshund, Corgi |
| Medium athletic dog | Beagle, Border Collie |
| Large dog | Labrador, Golden Retriever |
| Short-haired cat | Siamese, domestic shorthair |
| Long-haired cat | Persian, Maine Coon |

The vision step picks the template from the photo; the player can change it on S5.

#### Pipeline

```
App                          Edge Function / worker                           Providers
───                          ──────────────────────                           ─────────
pick photo → resize/compress
upload to pet-photos/ ─────► POST /pets/generate
                              1. Validate: exactly one dog or cat?             vision model
                                 breed guess → body template, fur colours
                              2. MASTER: three-quarter standing pose from      image-to-image
                                 photo + style prompt, on flat #00FF00         (Nano Banana tested)
                              3. Other base poses with the master as the       image-to-image
                                 only reference (ideally 2–3 poses per call
                                 as a sprite sheet, to save cost)
                              4. Chroma-key → transparent PNG                  in code
                              5. Cut each pose into the template's layers,     segmentation / keypoint
                                 find pivots and accessory anchors             model + template masks
                              6. QA: similarity to master, clean alpha,        vision model
                                 layer count; retry a pose if it fails
                              7. Write layers + rig JSON, mark job done
app ◄──── Realtime update ────┘
reveal (S5)
```

- **Model.** Nano Banana (Google's Gemini image model) through Tripo was used in the tests: 10 credits ≈ $0.10 per image, and it keeps the head in the same place between poses, which makes pose swaps line up. Keep an `ImageProvider` interface so GPT Image or FLUX Kontext can be swapped in if they test better.
- **Consistency.** Every pose after the master uses the master (not the raw photo) as its only reference, plus the fixed style prompt and the vision description.
- **Blinks and expressions** are painted in code (eyelid layer, eye shine, mouth shapes), not generated. In testing, asking the model for closed eyes produced a wink.
- **Animation.** A layered skeletal rig per body template, driven by the 6 base poses: breathing, blinking, head tilt, ear twitch, tail wag, walk cycle, jump, eat, lean into a stroke, yawn, sniff, scratch, and so on. Target: 30–50 reusable clips. Personality sets how often each idle clip plays (a Lazy pet yawns and lies down more; a Playful one brings toys).
- **Life stages.** Baby look = the same layers with the head scaled up and body and legs scaled down, so no extra generation is needed.
- **Accessories** attach to template anchors (head top, eyes, neck, back) per pose and follow the layer they're attached to. Hats, glasses, collars, bow ties, crowns, wings and backpacks fit this; full-body costumes and shoes need per-template art and come later.
- **Fallbacks.** If validation fails (no dog or cat, several animals, people), ask for another photo. If generation fails twice or the player rejects 3 results, offer a hand-made template pet for their body type, tinted with the fur colours from step 1. The adopt path uses the same template pets.
- **Privacy.** Source photos are private, used only for generation, and deletable from Settings. Account deletion removes photos and art. Pick providers whose API terms don't train on uploads, and say so in the privacy policy and store privacy labels.

#### Targets and budget

| Metric | Target |
|---|---:|
| Average generation cost per pet, **including retries** | **≤ $0.50** (vasyl's budget) |
| Fully automatic success (no manual fixes) | ≥ 90% at first, manual fixes < 1% at scale |
| Time from upload to reveal | < 60 s |
| Owners who say "that's my pet" | ≥ 85% |
| Reusable animations | 30+ |

At ~$0.10 per image, 6 separate poses already cost ~$0.60–0.70 before retries, so the budget only works if poses are batched: e.g. 1 master + 2 sprite-sheet calls of 2–3 poses each ≈ $0.30, leaving room for one retry. Batching has to be proven in M2. Enforce a per-user limit (3 generations at launch), a global daily spend cap, and log `cost_cents` per job.

#### Validation tests before building on it (M2)

1. **Consistency:** 20 very different dogs and cats stay recognizable across standing, sitting and sleeping.
2. **Animation:** the Bichon walks, sits down, sleeps, eats, jumps, gets petted and plays with a ball.
3. **Accessories:** the same hat, collar and glasses fit several body templates while moving.
4. **Automatic generation:** a random photo becomes a fully animated pet with no manual editing (the most important test; cutting layers was done by hand so far).
5. **Economics:** measured cost including retries stays ≤ $0.50.

#### Rooms

Rooms are illustrated "dollhouse" scenes with a fixed camera and slight perspective, built from depth layers: background (sky, weather), back wall (windows, pictures), rear furniture, the pet's floor area, front furniture, foreground effects. The pet walks between these layers (behind the sofa, under the table, into the box). Players swipe between rooms; there is no free camera. MVP has one room.

### 9.4 Repo layout

```
app/                    expo-router screens (S1–S23)
src/
  game/                 pure TS: simulate, mood, xp, economy, events, adventures (shared with server)
  content/              JSON: items, foods, locations, events, missions, reactions, balance
  store/                Zustand slices
  components/           UI kit, PetView (Skia), RoomCanvas, NeedRing, CurrencyBar
  minigames/            fetch/, catcher/, memory/
  services/             supabase client, sync, notifications, analytics
supabase/
  migrations/           SQL schema + RLS
  functions/            generate, sync, adventures, shop, daily
assets/                 templates, furniture, accessories, SFX
docs/                   this spec
```

### 9.5 Art production for MVP

Needed besides generated pets: 8 body-template rigs (layer list, pivots, anchors, 30–50 animation clips shared across templates where possible), 8 template pets for adopt/fallback, 30 furniture items, 30 accessories (head/eyes/neck/back items fit all templates; body items need one version per template), 6 wallpapers, 6 floors, 8 foods, ~30 collectibles, 5 location backgrounds, 25 event illustrations (pet + 1 prop + text), UI kit and icons. Everything uses the same soft volumetric 2.5D style as the pets, drawn for the three-quarter room view. Use AI-assisted generation with a fixed style prompt plus manual cleanup, or a freelance illustrator for templates and furniture.

### 9.6 Languages

English, Russian and Spanish at launch.

- `expo-localization` picks the device language; `i18next` + `react-i18next` for UI strings; ICU plurals (Russian needs one/few/many forms).
- All content text (reactions, events, adventure stories, missions, item names) lives in the content JSON with `en`, `ru`, `es` keys. Budget ~25k words of content per language; write in English, translate with AI, then a native-speaker review pass before beta.
- Text that uses the pet's name and gender goes through templates with gendered variants for Russian and Spanish (e.g. "{name} нашёл/нашла…").
- Store listings, screenshots and the privacy policy in all three languages.
- UI must allow ~30% longer strings (Russian and Spanish run longer than English).

## 10. Milestones

Assumes 1–2 developers. Durations are rough.

| Milestone | Duration | Scope | Exit criteria |
|---|---:|---|---|
| **M0 — Foundations** | 1 wk | Expo app with expo-router, TS, lint, Jest, i18n setup (en/ru/es), EAS dev builds on iOS/Android, Supabase project, migrations, anonymous auth, Sentry, PostHog. Content JSON schema. | Dev build installs from EAS; CI runs tests. |
| **M1 — Living pet (core loop)** | 2 wk | `src/game/simulate` with needs/decay/offline rules/mood/traits; Home screen with a template pet, 6 care actions, reactions, sleep/night mode, Pet card, level/XP, hearts. Local persistence. (The prototype being built now feeds this milestone.) | Internal playtest: 5 people play for 3 days, pet feels alive, no dead time in the first session. |
| **M2 — Photo → pet** | 3 wk | Run the 5 validation tests in §9.3 first. Then onboarding S1–S7, generation pipeline with provider abstraction, chroma-key, automatic layer cutting and anchors, 8 body templates, reveal/retry, template fallback, adopt path, cost logging, limits. | Targets in §9.3 met on 20+ real dog and cat photos: ≥ 90% automatic, < 60 s, ≤ $0.50 per pet with retries, ≥ 85% "that's my pet". |
| **M3 — Home, shop, wardrobe** | 2 wk | Room canvas with grid placement, 30 furniture + interactions, wallpapers/floors, Shop, wallet, ledger, server `shop/buy`, 30 accessories on anchor points, Wardrobe. | Buy → place → pet uses item on its own within 2 min. Accessories sit right on 90% of test pets. |
| **M4 — Adventures & mini-games** | 3 wk | 5 locations, timers on server time, loot, 20 choice events, results, local notifications; Fetch, Food Catcher, Memory Match with rewards and daily caps. | Full day loop playable; adventures survive app kill/restart and clock changes. |
| **M5 — Life & retention** | 2 wk | Random events engine + 25 events, Welcome Back summary, caretaker/vacation, daily login calendar, missions, sync function with server replay, push notifications, settings/account linking/delete. | 1-week closed beta (TestFlight + Play internal testing) with 20–50 players; analytics funnel works. |
| **M6 — Polish & soft launch** | 2 wk | Tuning from beta data, SFX/music, onboarding polish, Russian/Spanish review pass, store listings in 3 languages, privacy policy, App Store/Play review. Optional: RevenueCat + first cosmetic packs behind a flag. | Soft launch in 1–2 test markets. Watch D1/D7 and generation cost. |

**Total: ~15 weeks.**

### Launch metrics dashboard

Install → photo uploaded → generation success → kept pet → first feed → first adventure → D1 → D7; sessions/day; mini-game plays/day; events responded; coins earned vs spent; generation cost per kept pet.

---

## 11. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Generated pet doesn't look like the real one | Kills the core promise | Validation tests before M2; master-portrait reference; 2 free retries; template fallback. |
| Automatic layer cutting fails on some breeds | Manual work per pet, doesn't scale | Body-template masks guide the cut; QA step retries bad poses; template fallback. Tested in M2 before anything else is built on it. |
| One rig looks wrong across very different breeds | Unnatural movement | 8 body templates instead of one rig. |
| Inconsistent sprites (pet looks different in each pose) | Breaks immersion | Generate poses from the master; sprite-sheet option; keep pose count small; reject on similarity score below a threshold. |
| Generation cost above $0.50 per pet | Burns money pre-revenue | Batch poses into sprite sheets, per-user limit, global daily cap, chroma-key instead of a background-removal model. |
| Care loop gets repetitive | Retention drop after D3 | Events, reactions and pet-driven furniture use are first-class; tune event frequency from data. |
| Time cheating (device clock) | Free adventure skips | Server time for adventures and daily resets; replay on sync. |
| App Store review: AI-generated content, user photos | Rejection / delays | Moderation step, report/regenerate, clear privacy policy, photo deletion. |
| Name availability ("Pocket Paws") | Rebrand cost | Run the name check before store listing (M5). |

## 12. Decisions and open questions

Decided by vasyl on 2026-12-19:

- iOS and Android together at launch.
- English, Russian and Spanish.
- Generation budget: up to $0.50 per pet.
- Name: Pocket Paws (availability check still to do).
- 2.5D pet in a soft volumetric cartoon style, three-quarter main view, body templates, dogs and cats only at launch.

Still open:

1. **Exact art style variant** within soft volumetric 2.5D. Six samples from the Bichon photo are on the [art styles page](https://claude.ai/artifact/Wp5LAkvLFhZKvbLyZ32MGe): soft plush, storybook gouache, chibi kawaii, clay toy, bold sticker, painterly glow. Recommendation: soft plush.
