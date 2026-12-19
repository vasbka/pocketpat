import { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ACTIONS, NEEDS } from '../game/data';
import { eventById, eventText, stageFor, traitList, xpForLevel } from '../game/engine';
import { SPEEDS, type Game } from '../game/useGame';
import { Room } from './Room';
import { colors, nativeDriver, shadow } from './theme';

type Tab = 'diary' | 'personality' | 'debug';

export function Home({ game }: { game: Game }) {
  const state = game.state!;
  const pet = state.pet;
  const [tab, setTab] = useState<Tab>('diary');
  const pending = eventById(state.pendingEventId);
  const stage = stageFor(pet.level);
  const need = xpForLevel(pet.level);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.wrap}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{pet.name}</Text>
            <Text style={styles.sub}>
              Level {pet.level} · {stage.emoji} {stage.name}
            </Text>
            <View style={styles.xpTrack}>
              <View style={[styles.xpFill, { width: `${Math.min(100, (pet.xp / need) * 100)}%` }]} />
            </View>
          </View>
          <View style={styles.wallet}>
            <Text style={styles.money}>🪙 {state.coins}</Text>
            <Text style={styles.money}>❤️ {state.hearts}</Text>
          </View>
        </View>

        <Room pet={pet} reaction={game.reaction} onReactionShown={game.clearReaction} />

        <View style={styles.card}>
          {NEEDS.map((n) => (
            <View key={n.key} style={styles.needRow}>
              <Text style={styles.needLabel}>
                {n.emoji} {n.label}
              </Text>
              <View style={styles.needTrack}>
                <View
                  style={[
                    styles.needFill,
                    { width: `${pet.needs[n.key]}%`, backgroundColor: pet.needs[n.key] < 30 ? '#E57373' : n.color },
                  ]}
                />
              </View>
              <Text style={styles.needVal}>{Math.round(pet.needs[n.key])}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          {ACTIONS.map((a) => {
            const label = a.key === 'sleep' && pet.asleep ? 'Wake' : a.label;
            const emoji = a.key === 'sleep' && pet.asleep ? '☀️' : a.emoji;
            return (
              <Pressable
                key={a.key}
                onPress={() => game.doAction(a.key)}
                style={({ pressed }) => [styles.action, pressed && { transform: [{ scale: 0.94 }] }]}
                accessibilityRole="button"
                accessibilityLabel={label}
              >
                <Text style={styles.actionEmoji}>{emoji}</Text>
                <Text style={styles.actionLabel}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.tabs}>
          {(['diary', 'personality', 'debug'] as Tab[]).map((t) => (
            <Pressable key={t} onPress={() => setTab(t)} style={[styles.tab, tab === t && styles.tabOn]}>
              <Text style={[styles.tabText, tab === t && { color: 'white' }]}>
                {t === 'diary' ? '📖 Diary' : t === 'personality' ? '✨ Personality' : '🛠 Test tools'}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.card}>
          {tab === 'diary' &&
            state.log.slice(0, 15).map((l, i) => (
              <Text key={`${l.at}-${i}`} style={styles.logLine}>
                <Text style={styles.logTime}>{new Date(l.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} </Text>
                {l.text}
              </Text>
            ))}

          {tab === 'personality' && (
            <>
              <Text style={styles.note}>Personality shifts slowly with how you raise {pet.name}.</Text>
              {traitList(pet.traits).map((t) => (
                <View key={t.key} style={styles.needRow}>
                  <Text style={[styles.needLabel, { width: 130 }]}>
                    {t.emoji} {t.label}
                  </Text>
                  <View style={styles.needTrack}>
                    <View style={[styles.needFill, { width: `${t.value}%`, backgroundColor: '#B39DDB' }]} />
                  </View>
                  <Text style={styles.needVal}>{t.value}%</Text>
                </View>
              ))}
            </>
          )}

          {tab === 'debug' && (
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
                  <Pressable key={h} onPress={() => game.skipTime(h)} style={styles.small}>
                    <Text style={styles.smallText}>{h < 24 ? `${h}h` : `${h / 24} days`}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.row}>
                <Pressable onPress={game.triggerEvent} style={styles.small}>
                  <Text style={styles.smallText}>🎲 Random event now</Text>
                </Pressable>
                <Pressable onPress={() => void game.reset()} style={[styles.small, { borderColor: '#E57373' }]}>
                  <Text style={[styles.smallText, { color: '#C62828' }]}>Start over</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </ScrollView>

      {/* Random funny event */}
      <Modal visible={!!pending && !game.outcome && !game.away} transparent animationType="fade">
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
              <Text style={styles.modalEmoji}>🏡</Text>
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
              <Pressable onPress={game.dismissAway} style={styles.cta}>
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

const styles = StyleSheet.create({
  wrap: { padding: 16, paddingBottom: 40, gap: 12, maxWidth: 560, width: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontSize: 28, fontWeight: '800', color: colors.ink },
  sub: { fontSize: 14, color: colors.muted, marginBottom: 6 },
  xpTrack: { height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden' },
  xpFill: { height: '100%', backgroundColor: '#7E57C2' },
  wallet: { alignItems: 'flex-end', gap: 2 },
  money: { fontSize: 16, fontWeight: '700', color: colors.ink },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 14, gap: 8, ...shadow },
  needRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  needLabel: { width: 96, fontSize: 14, color: colors.ink, fontWeight: '600' },
  needTrack: { flex: 1, height: 12, borderRadius: 6, backgroundColor: '#F3EAE2', overflow: 'hidden' },
  needFill: { height: '100%', borderRadius: 6 },
  needVal: { width: 40, textAlign: 'right', fontSize: 13, color: colors.muted },
  actions: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  action: { flex: 1, backgroundColor: colors.card, borderRadius: 16, paddingVertical: 12, alignItems: 'center', ...shadow },
  actionEmoji: { fontSize: 28 },
  actionLabel: { fontSize: 13, fontWeight: '700', color: colors.ink, marginTop: 2 },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: { flex: 1, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.card, alignItems: 'center', borderWidth: 2, borderColor: colors.border },
  tabOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  tabText: { fontSize: 13, fontWeight: '700', color: colors.ink },
  logLine: { fontSize: 14, color: colors.ink, lineHeight: 20 },
  logTime: { color: colors.muted, fontSize: 12 },
  note: { fontSize: 13, color: colors.muted },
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
  toast: { position: 'absolute', top: 60, alignSelf: 'center', backgroundColor: '#7E57C2', borderRadius: 999, paddingHorizontal: 20, paddingVertical: 10, ...shadow },
  toastText: { color: 'white', fontWeight: '800', fontSize: 18 },
});
