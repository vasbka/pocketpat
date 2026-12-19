import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { NEEDS } from '../game/data';
import { eventById, eventText, MOOD_INFO, moodOf, stageFor, traitList, xpForLevel } from '../game/engine';
import type { ActionKey } from '../game/types';
import { SPEEDS, type Game } from '../game/useGame';
import * as ImagePicker from 'expo-image-picker';
import { canDrawPets, type Draft } from '../net/petArt';
import { useArt } from '../pet/art';
import { DrawPet } from './DrawPet';
import { LivingRoom, type LivingRoomHandle } from './room/LivingRoom';
import { essentialsDone, essentialsOwned, moveItem, moveWindow, placeStored, setupHome, storeItem } from '../game/home';
import { DEFAULT_STYLE } from '../room/styles';
import { RoomDesigner } from './RoomDesigner';
import { buyError, Shop } from './Shop';
import { colors, nativeDriver, shadow } from './theme';

type Tab = 'diary' | 'personality' | 'debug';

function NeedRing({ value, color, emoji, label }: { value: number; color: string; emoji: string; label: string }) {
  const r = 19;
  const c = 2 * Math.PI * r;
  const low = value < 30;
  return (
    <View style={styles.ring} accessibilityLabel={`${label} ${Math.round(value)} percent`}>
      <Svg width={46} height={46} viewBox="0 0 46 46" style={StyleSheet.absoluteFill}>
        <Circle cx={23} cy={23} r={r} stroke="rgba(143,114,98,0.18)" strokeWidth={5} fill="rgba(255,255,255,0.92)" />
        <Circle
          cx={23}
          cy={23}
          r={r}
          stroke={low ? '#E86A5F' : color}
          strokeWidth={5}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${(c * Math.max(0.02, value / 100)).toFixed(1)} ${c.toFixed(1)}`}
          transform="rotate(-90 23 23)"
        />
      </Svg>
      <Text style={{ fontSize: 18 }}>{emoji}</Text>
    </View>
  );
}

export function Home({ game }: { game: Game }) {
  const state = game.state!;
  if (!state.home) {
    return (
      <RoomDesigner
        first
        petName={state.pet.name}
        initial={DEFAULT_STYLE}
        windowAt={2}
        onDone={(style) => game.apply((s) => setupHome(s, style))}
      />
    );
  }
  return <HomeRoom game={game} />;
}

function HomeRoom({ game }: { game: Game }) {
  const state = game.state!;
  const home = state.home!;
  const art = useArt();
  const pet = state.pet;
  const [menu, setMenu] = useState<Tab | null>(null);
  const [shop, setShop] = useState(false);
  const [styling, setStyling] = useState(false);
  const [arrange, setArrange] = useState(false);
  const [roomMenu, setRoomMenu] = useState(false);
  const owned = essentialsOwned(home);
  const settled = essentialsDone(home);
  const [drawing, setDrawing] = useState<Draft | null>(null);
  const [whyNoArt, setWhyNoArt] = useState(false);

  /** Draw the pet you already have from a photo, keeping all its progress. */
  const drawFromPhoto = async () => {
    setMenu(null);
    setWhyNoArt(false);
    if (!canDrawPets) {
      setWhyNoArt(true);
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.7 });
    const uri = res.canceled ? null : res.assets[0]?.uri;
    if (!uri) return;
    setDrawing({ name: pet.name, species: pet.species, photoUri: uri, traits: [], artId: null });
  };
  const [caption, setCaption] = useState<string | null>(null);
  const roomRef = useRef<LivingRoomHandle>(null);
  const pending = eventById(state.pendingEventId);
  const stage = stageFor(pet.level);
  const need = xpForLevel(pet.level);
  const mood = MOOD_INFO[moodOf(pet)];

  useEffect(() => {
    if (!game.reaction) return;
    setCaption(game.reaction.text);
    const id = setTimeout(() => setCaption(null), 3200);
    return () => clearTimeout(id);
  }, [game.reaction]);

  const rewards = (r: { coins: number; hearts: number }) => {
    if (r.hearts > 0) roomRef.current?.popup(`+${r.hearts} ❤️`);
    if (r.coins > 0) setTimeout(() => roomRef.current?.popup(`+${r.coins} 🪙`), 250);
  };

  const doAction = (key: ActionKey) => {
    if (key === 'feed' && !owned.has('bowl')) {
      setCaption(`${pet.name} needs a food bowl first. Get one in the shop.`);
      setShop(true);
      return;
    }
    const res = game.doAction(key);
    const room = roomRef.current;
    if (!res || !room) return;
    if (!res.reaction.ok) {
      room.command(res.reaction.emoji === '🙈' ? 'hide' : 'refuse');
      return;
    }
    if (key === 'feed') room.command('feed');
    if (key === 'play') room.command('play');
    if (key === 'bathe') room.command('bathe');
    if (key === 'sleep') room.command(res.asleep ? 'sleep' : 'wake');
    rewards(res);
  };

  const onPet = useCallback(() => {
    const res = game.doAction('cuddle');
    if (res?.reaction.ok) rewards(res);
  }, [game]); // eslint-disable-line react-hooks/exhaustive-deps

  const callOver = () => {
    if (pet.asleep) {
      setCaption(`${pet.name} is asleep. Wake them up first.`);
      return;
    }
    roomRef.current?.command('approach');
    setCaption(`Stroke ${pet.name} with your finger to pet them.`);
  };

  const dock: { key: string; emoji: string; label: string; onPress: () => void }[] = [
    { key: 'feed', emoji: '🍗', label: 'Feed', onPress: () => doAction('feed') },
    { key: 'play', emoji: '🎾', label: 'Play', onPress: () => doAction('play') },
    { key: 'pet', emoji: '🤗', label: 'Pet', onPress: callOver },
    { key: 'bathe', emoji: '🛁', label: 'Bathe', onPress: () => doAction('bathe') },
    { key: 'sleep', emoji: pet.asleep ? '☀️' : '🌙', label: pet.asleep ? 'Wake' : 'Sleep', onPress: () => doAction('sleep') },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: '#FBEBDD' }}>
      <LivingRoom
        ref={roomRef}
        pet={pet}
        home={home}
        arrange={arrange}
        topInset={150}
        onPet={onPet}
        onMove={(uid, to) => game.apply((s) => moveItem(s, uid, to))}
        onMoveWindow={(at) => game.apply((s) => moveWindow(s, at))}
        onStore={(uid) => game.apply((s) => storeItem(s, uid))}
      />

      {/* Top HUD over the room */}
      <View style={styles.hud} pointerEvents="box-none">
        <View style={styles.topRow} pointerEvents="box-none">
          <View style={styles.nameCard}>
            <View style={styles.avatar}>
              <Image source={art.avatar} style={{ width: 40, height: 46 }} resizeMode="contain" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>
                {pet.name} <Text style={styles.mood}>{mood.emoji}</Text>
              </Text>
              <Text style={styles.sub}>
                Lv {pet.level} · {stage.emoji} {stage.name}
              </Text>
              <View style={styles.xpTrack}>
                <View style={[styles.xpFill, { width: `${Math.min(100, (pet.xp / need) * 100)}%` }]} />
              </View>
            </View>
          </View>
          <View style={{ gap: 6, alignItems: 'flex-end' }}>
            <View style={styles.pill}>
              <Text style={styles.pillText}>🪙 {state.coins}</Text>
            </View>
            <View style={styles.pill}>
              <Text style={styles.pillText}>❤️ {state.hearts}</Text>
            </View>
          </View>
          <Pressable onPress={() => setMenu('diary')} style={styles.menuBtn} accessibilityRole="button" accessibilityLabel="Menu">
            <Text style={{ fontSize: 20 }}>☰</Text>
          </Pressable>
        </View>
        <View style={styles.needsRow} pointerEvents="box-none">
          <View style={styles.needs}>
            {NEEDS.map((n) => (
              <NeedRing key={n.key} value={pet.needs[n.key]} color={n.color} emoji={n.emoji} label={n.label} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Pressable onPress={() => setShop(true)} style={styles.menuBtn} accessibilityRole="button" accessibilityLabel="Shop">
              <Text style={{ fontSize: 19 }}>🛍️</Text>
            </Pressable>
            <Pressable onPress={() => setRoomMenu((v) => !v)} style={styles.menuBtn} accessibilityRole="button" accessibilityLabel="Room">
              <Text style={{ fontSize: 19 }}>🛋️</Text>
            </Pressable>
          </View>
        </View>
        {roomMenu && (
          <View style={styles.roomMenu}>
            <Pressable
              onPress={() => {
                setRoomMenu(false);
                setArrange(true);
              }}
              style={styles.roomMenuItem}
            >
              <Text style={styles.roomMenuText}>✋ Move furniture</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setRoomMenu(false);
                setStyling(true);
              }}
              style={styles.roomMenuItem}
            >
              <Text style={styles.roomMenuText}>🎨 Walls, floor and window</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setRoomMenu(false);
                setShop(true);
              }}
              style={styles.roomMenuItem}
            >
              <Text style={styles.roomMenuText}>🛍️ Shop</Text>
            </Pressable>
          </View>
        )}
      </View>

      {!pet.art && !arrange && settled && !roomMenu && (
        <Pressable onPress={() => setWhyNoArt(true)} style={styles.standIn} accessibilityRole="button">
          <Text style={styles.standInText}>🖌️ This is a stand-in. Tap to draw {pet.name} from a photo</Text>
        </Pressable>
      )}

      {caption && (
        <View style={styles.caption} pointerEvents="none">
          <Text style={styles.captionText}>{caption}</Text>
        </View>
      )}

      {!settled && !arrange && (
        <Pressable onPress={() => setShop(true)} style={styles.settle} accessibilityRole="button">
          <Text style={styles.settleTitle}>🏠 Help {pet.name} settle in</Text>
          <Text style={styles.settleText}>
            {owned.has('bed') ? '✅' : '🛏️'} Bed {owned.has('bowl') ? '✅' : '🥣'} Bowl {owned.has('toilet') ? '✅' : '🚽'} Toilet
          </Text>
          <Text style={styles.settleCta}>Open the shop ›</Text>
        </Pressable>
      )}

      {arrange && (
        <View style={styles.arrangeBar}>
          <Text style={styles.arrangeText}>Drag furniture to move it, or the window along its wall. Tap a piece to put it away. Swipe the floor to look around.</Text>
          <Pressable onPress={() => setArrange(false)} style={styles.arrangeDone} accessibilityRole="button">
            <Text style={styles.ctaText}>Done</Text>
          </Pressable>
        </View>
      )}

      <Shop
        visible={shop}
        state={state}
        onClose={() => setShop(false)}
        onBuy={(id) => {
          const res = game.buyItem(id);
          return res.ok ? null : buyError(res.reason, pet.name);
        }}
        onPlaceStored={(id) => game.apply((s) => placeStored(s, id))}
      />

      <Modal visible={styling} animationType="slide" onRequestClose={() => setStyling(false)}>
        <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: 24 }}>
          <RoomDesigner
            first={false}
            petName={pet.name}
            initial={home.style}
            windowAt={home.windowAt}
            onCancel={() => setStyling(false)}
            onDone={(style) => {
              game.apply((s) => setupHome(s, style));
              // A different window may need room on the wall: keep it where it fits.
              game.apply((s) => moveWindow(s, s.home!.windowAt));
              setStyling(false);
            }}
          />
        </View>
      </Modal>

      {/* Action dock */}
      <View style={[styles.dock, arrange && { display: 'none' }]}>
        {dock.map((a) => (
          <Pressable
            key={a.key}
            onPress={a.onPress}
            style={({ pressed }) => [styles.dockBtn, pressed && { transform: [{ scale: 0.92 }] }]}
            accessibilityRole="button"
            accessibilityLabel={a.label}
          >
            <View style={styles.dockIcon}>
              <Text style={{ fontSize: 26 }}>{a.emoji}</Text>
            </View>
            <Text style={styles.dockLabel}>{a.label}</Text>
          </Pressable>
        ))}
      </View>

      {/* Why the pet still looks like the stand-in, and drawing it from a photo */}
      <Modal visible={whyNoArt} transparent animationType="fade" onRequestClose={() => setWhyNoArt(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>{canDrawPets ? `Draw ${pet.name} from a photo` : 'Pet drawing is switched off'}</Text>
            {canDrawPets ? (
              <Text style={styles.note}>
                Pick a photo that shows all of {pet.name}, from the side or at an angle, in good light. It takes about half a minute,
                and you get one free redraw. {pet.name} keeps their level, coins and diary.
              </Text>
            ) : (
              <Text style={styles.note}>
                This build of the app doesn't know where the pet painter (the pet-art server) is, so every pet uses the stand-in
                Bichon. To switch it on, put the server online and build the app with EXPO_PUBLIC_PET_API_URL set to its address
                (see server/README.md). Then come back here and draw {pet.name}.
              </Text>
            )}
            {canDrawPets && (
              <Pressable onPress={() => void drawFromPhoto()} style={styles.drawBtn} accessibilityRole="button">
                <Text style={styles.drawBtnText}>📸 Pick a photo</Text>
              </Pressable>
            )}
            <Pressable onPress={() => setWhyNoArt(false)} style={{ padding: 10, alignItems: 'center' }} accessibilityRole="button">
              <Text style={{ color: colors.accentDark, fontWeight: '700' }}>{canDrawPets ? 'Not now' : 'OK'}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={!!drawing} animationType="slide" onRequestClose={() => setDrawing(null)}>
        <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: 24 }}>
          {drawing && (
            <DrawPet
              draft={drawing}
              persist={false}
              onDone={(art, artId) => {
                if (art) game.setArt(art, artId, drawing.photoUri);
                setDrawing(null);
              }}
              onBack={() => setDrawing(null)}
            />
          )}
        </View>
      </Modal>

      {/* Menu sheet: diary, personality, test tools */}
      <Modal visible={menu !== null} transparent animationType="slide" onRequestClose={() => setMenu(null)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setMenu(null)} />
        <View style={styles.sheet}>
          <View style={styles.tabs}>
            {(['diary', 'personality', 'debug'] as Tab[]).map((t) => (
              <Pressable key={t} onPress={() => setMenu(t)} style={[styles.tab, menu === t && styles.tabOn]}>
                <Text style={[styles.tabText, menu === t && { color: 'white' }]}>
                  {t === 'diary' ? '📖 Diary' : t === 'personality' ? '✨ Personality' : '🛠 Test tools'}
                </Text>
              </Pressable>
            ))}
          </View>
          <ScrollView contentContainerStyle={{ gap: 8, paddingBottom: 30 }}>
            {menu === 'diary' &&
              state.log.slice(0, 20).map((l, i) => (
                <Text key={`${l.at}-${i}`} style={styles.logLine}>
                  <Text style={styles.logTime}>{new Date(l.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} </Text>
                  {l.text}
                </Text>
              ))}

            {menu === 'personality' && (
              <>
                <Text style={styles.note}>Personality shapes {pet.name}'s habits in the room and shifts slowly with how you raise them.</Text>
                {traitList(pet.traits).map((t) => (
                  <View key={t.key} style={styles.traitRow}>
                    <Text style={styles.traitLabel}>
                      {t.emoji} {t.label}
                    </Text>
                    <View style={styles.traitTrack}>
                      <View style={[styles.traitFill, { width: `${t.value}%` }]} />
                    </View>
                    <Text style={styles.traitVal}>{t.value}%</Text>
                  </View>
                ))}
              </>
            )}

            {menu === 'debug' && (
              <>
                <Text style={styles.note}>Time speed (in-game time per real second):</Text>
                <View style={styles.row}>
                  {SPEEDS.map((s) => (
                    <Pressable key={s} onPress={() => game.setSpeed(s)} style={[styles.small, game.speed === s && styles.tabOn]}>
                      <Text style={[styles.smallText, game.speed === s && { color: 'white' }]}>
                        {s === 1 ? '1s (real)' : s === 60 ? '1 min' : '10 min'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.note}>Pretend you closed the app for:</Text>
                <View style={styles.row}>
                  {[1, 8, 72].map((h) => (
                    <Pressable
                      key={h}
                      onPress={() => {
                        setMenu(null);
                        game.skipTime(h);
                      }}
                      style={styles.small}
                    >
                      <Text style={styles.smallText}>{h < 24 ? `${h}h` : `${h / 24} days`}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={styles.row}>
                  <Pressable
                    onPress={() => {
                      setMenu(null);
                      game.triggerEvent();
                    }}
                    style={styles.small}
                  >
                    <Text style={styles.smallText}>🎲 Random event now</Text>
                  </Pressable>
                  <Pressable onPress={() => void drawFromPhoto()} style={styles.small}>
                    <Text style={styles.smallText}>🖌️ {pet.art ? 'Redraw' : 'Draw'} {pet.name} from a photo</Text>
                  </Pressable>
                  <Pressable onPress={() => void game.reset()} style={[styles.small, { borderColor: '#E57373' }]}>
                    <Text style={[styles.smallText, { color: '#C62828' }]}>Start over</Text>
                  </Pressable>
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* Random funny event */}
      <Modal visible={!!pending && !game.outcome && !game.away && menu === null} transparent animationType="fade">
        <View style={styles.backdrop}>
          {pending && (
            <View style={styles.modal}>
              <Text style={styles.modalEmoji}>{pending.emoji}</Text>
              <Text style={styles.modalText}>{eventText(pending, pet)}</Text>
              {pending.choices.map((c, i) => (
                <Pressable key={c.label} onPress={() => game.choose(i)} style={styles.choice}>
                  <Text style={styles.choiceText}>{c.label}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </Modal>

      {/* Event outcome */}
      <Modal visible={!!game.outcome} transparent animationType="fade">
        <View style={styles.backdrop}>
          {game.outcome && (
            <View style={styles.modal}>
              <Text style={styles.modalText}>{game.outcome.text}</Text>
              <Text style={styles.rewards}>
                {[
                  game.outcome.xp ? `+${game.outcome.xp} XP` : null,
                  game.outcome.coins ? `${game.outcome.coins > 0 ? '+' : ''}${game.outcome.coins} 🪙` : null,
                  game.outcome.hearts ? `+${game.outcome.hearts} ❤️` : null,
                ]
                  .filter(Boolean)
                  .join('   ')}
              </Text>
              <Pressable onPress={game.dismissOutcome} style={styles.cta}>
                <Text style={styles.ctaText}>Aww</Text>
              </Pressable>
            </View>
          )}
        </View>
      </Modal>

      {/* Welcome back */}
      <Modal visible={!!game.away} transparent animationType="slide">
        <View style={styles.backdrop}>
          {game.away && (
            <View style={styles.modal}>
              <Image source={art.avatar} style={{ width: 90, height: 104, alignSelf: 'center' }} resizeMode="contain" />
              <Text style={styles.modalTitle}>{pet.name} missed you!</Text>
              <Text style={styles.note}>
                You were away for {game.away.hours < 24 ? `${Math.round(game.away.hours)} hours` : `${Math.round(game.away.hours / 24)} days`}.
                While you were gone:
              </Text>
              {game.away.happenings.map((h) => (
                <Text key={h} style={styles.logLine}>
                  • {h}
                </Text>
              ))}
              {game.away.coinsFound > 0 && <Text style={styles.rewards}>Found {game.away.coinsFound} 🪙 along the way</Text>}
              <Pressable
                onPress={() => {
                  game.dismissAway();
                  if (!pet.asleep) roomRef.current?.command('approach');
                }}
                style={styles.cta}
              >
                <Text style={styles.ctaText}>Hug {pet.name}</Text>
              </Pressable>
            </View>
          )}
        </View>
      </Modal>

      <LevelUpToast count={game.levelUp} text={`Level ${pet.level}! ${stage.emoji}`} />
    </View>
  );
}

function LevelUpToast({ count, text }: { count: number; text: string }) {
  const anim = useRef(new Animated.Value(0)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    anim.setValue(0);
    Animated.sequence([
      Animated.spring(anim, { toValue: 1, useNativeDriver: nativeDriver }),
      Animated.delay(1600),
      Animated.timing(anim, { toValue: 0, duration: 300, useNativeDriver: nativeDriver }),
    ]).start();
  }, [count, anim]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.toast, { opacity: anim, transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]}
    >
      <Text style={styles.toastText}>🎉 {text}</Text>
    </Animated.View>
  );
}

const glass = { backgroundColor: 'rgba(255,255,255,0.86)', borderWidth: 1, borderColor: 'rgba(143,114,98,0.15)' };

const styles = StyleSheet.create({
  hud: { position: 'absolute', left: 0, right: 0, top: 0, padding: 12, gap: 10 },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  nameCard: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 20, padding: 8, paddingRight: 14, ...glass, ...shadow },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#FFE9DC', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  name: { fontSize: 18, fontWeight: '800', color: colors.ink },
  mood: { fontSize: 16 },
  sub: { fontSize: 12, color: colors.muted, fontWeight: '600', marginBottom: 4 },
  xpTrack: { height: 6, borderRadius: 3, backgroundColor: '#F0E2D6', overflow: 'hidden' },
  xpFill: { height: '100%', backgroundColor: '#9B7BD8', borderRadius: 3 },
  pill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, ...glass, ...shadow },
  pillText: { fontSize: 14, fontWeight: '800', color: colors.ink },
  menuBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', ...glass, ...shadow },
  needs: { flexDirection: 'row', gap: 6, alignSelf: 'flex-start' },
  needsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  roomMenu: { alignSelf: 'flex-end', backgroundColor: 'white', borderRadius: 16, padding: 6, ...shadow },
  roomMenuItem: { paddingHorizontal: 12, paddingVertical: 10 },
  roomMenuText: { fontSize: 15, fontWeight: '700', color: colors.ink },
  settle: { position: 'absolute', left: 16, right: 16, bottom: 104, backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: 18, padding: 12, alignItems: 'center', gap: 2, ...shadow },
  settleTitle: { fontSize: 16, fontWeight: '800', color: colors.ink },
  settleText: { fontSize: 14, color: colors.ink },
  settleCta: { fontSize: 14, fontWeight: '800', color: colors.accentDark },
  arrangeBar: { position: 'absolute', left: 12, right: 12, bottom: 16, backgroundColor: 'rgba(255,255,255,0.96)', borderRadius: 18, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10, ...shadow },
  arrangeText: { flex: 1, fontSize: 13, color: colors.ink, fontWeight: '600' },
  arrangeDone: { backgroundColor: colors.accent, borderRadius: 14, paddingHorizontal: 18, paddingVertical: 10 },
  ring: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  caption: { position: 'absolute', left: 20, right: 20, top: 136, alignItems: 'center' },
  captionText: {
    backgroundColor: 'rgba(60,40,32,0.82)',
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    overflow: 'hidden',
    textAlign: 'center',
  },
  dock: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
    paddingTop: 10,
    paddingBottom: 12,
    backgroundColor: '#FFF8F1',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    marginTop: -22,
    ...shadow,
  },
  dockBtn: { alignItems: 'center', width: 64 },
  dockIcon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFE7D8',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#F7CDB5',
  },
  dockLabel: { fontSize: 12, fontWeight: '800', color: colors.ink, marginTop: 4 },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(40,25,20,0.35)' },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, maxHeight: '70%', gap: 12 },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: { flex: 1, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.card, alignItems: 'center', borderWidth: 2, borderColor: colors.border },
  tabOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  tabText: { fontSize: 13, fontWeight: '700', color: colors.ink },
  logLine: { fontSize: 14, color: colors.ink, lineHeight: 20 },
  logTime: { color: colors.muted, fontSize: 12 },
  note: { fontSize: 13, color: colors.muted },
  standIn: { position: 'absolute', alignSelf: 'center', top: 150, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, ...shadow },
  standInText: { fontSize: 13, fontWeight: '700', color: colors.accentDark },
  drawBtn: { backgroundColor: colors.accent, borderRadius: 16, padding: 14, alignItems: 'center', marginTop: 6 },
  drawBtnText: { color: 'white', fontSize: 17, fontWeight: '800' },
  traitRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  traitLabel: { width: 130, fontSize: 14, color: colors.ink, fontWeight: '600' },
  traitTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: '#F3EAE2', overflow: 'hidden' },
  traitFill: { height: '100%', borderRadius: 5, backgroundColor: '#B39DDB' },
  traitVal: { width: 40, textAlign: 'right', fontSize: 13, color: colors.muted },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  small: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 2, borderColor: colors.border },
  smallText: { fontSize: 13, fontWeight: '700', color: colors.ink },
  backdrop: { flex: 1, backgroundColor: 'rgba(40,25,20,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  modal: { backgroundColor: colors.card, borderRadius: 22, padding: 20, gap: 10, width: '100%', maxWidth: 420, ...shadow },
  modalEmoji: { fontSize: 54, textAlign: 'center' },
  modalTitle: { fontSize: 22, fontWeight: '800', color: colors.ink, textAlign: 'center' },
  modalText: { fontSize: 17, color: colors.ink, textAlign: 'center', lineHeight: 24 },
  rewards: { fontSize: 15, fontWeight: '700', color: colors.accentDark, textAlign: 'center' },
  choice: { borderWidth: 2, borderColor: colors.accent, borderRadius: 14, padding: 12, alignItems: 'center' },
  choiceText: { fontSize: 16, fontWeight: '700', color: colors.accentDark },
  cta: { backgroundColor: colors.accent, borderRadius: 14, padding: 14, alignItems: 'center', marginTop: 4 },
  ctaText: { color: 'white', fontSize: 17, fontWeight: '800' },
  toast: { position: 'absolute', top: 140, alignSelf: 'center', backgroundColor: '#7E57C2', borderRadius: 999, paddingHorizontal: 20, paddingVertical: 10, ...shadow },
  toastText: { color: 'white', fontWeight: '800', fontSize: 18 },
});
