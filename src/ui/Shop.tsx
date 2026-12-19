/**
 * The furniture shop. A new pet needs three things first: somewhere to sleep,
 * a food bowl and a toilet. Once those are bought, the rest of the shop opens.
 */
import { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { furnitureById } from '../game/furniture';
import { essentialsDone, essentialsOwned } from '../game/home';
import type { GameState } from '../game/types';
import { CATALOG, ESSENTIALS, type CatalogItem, type Essential, type ShopSection } from '../room/catalog';
import { vectorItem } from './room/VectorItem';
import type { RoomView } from './room/view';
import { colors, shadow } from './theme';

const ESSENTIAL_INFO: Record<Essential, { emoji: string; label: string }> = {
  bed: { emoji: '🛏️', label: 'A place to sleep' },
  bowl: { emoji: '🥣', label: 'A food bowl' },
  toilet: { emoji: '🚽', label: 'A toilet' },
};

const SECTIONS: { key: ShopSection; title: string }[] = [
  { key: 'furniture', title: 'Furniture' },
  { key: 'decor', title: 'Rugs, plants and lamps' },
  { key: 'wall', title: 'For the walls' },
];

/** A small picture of a shop item. */
function Thumb({ item, size = 64 }: { item: CatalogItem; size?: number }) {
  if (item.vector) {
    // Draw the vector item at the middle of the room with a scale that fits the thumbnail.
    const view: RoomView = { S: 1000, W: 0, H: 0, ox: 0, oy: 0 };
    const probe = vectorItem(item.vector, 2.7, 2.7, view);
    const S = (1000 * size * 0.9) / Math.max(probe.box.w, probe.box.h);
    const vi = vectorItem(item.vector, 2.7, 2.7, { ...view, S });
    return (
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: vi.box.w, height: vi.box.h }}>{vi.element}</View>
      </View>
    );
  }
  const art = furnitureById(item.id);
  return art ? <Image source={art.image} style={{ width: size, height: size }} resizeMode="contain" /> : <View style={{ width: size, height: size }} />;
}

interface Props {
  visible: boolean;
  state: GameState;
  onClose: () => void;
  onBuy: (id: string) => string | null;
  onPlaceStored: (id: string) => boolean;
}

export function Shop({ visible, state, onClose, onBuy, onPlaceStored }: Props) {
  const [note, setNote] = useState<string | null>(null);
  const home = state.home;
  const owned = essentialsOwned(home);
  const open = essentialsDone(home);
  const species = state.pet.species;

  const buy = (item: CatalogItem) => {
    const err = onBuy(item.id);
    setNote(err ?? `${item.name} is in the room. Use Arrange to move it.`);
  };

  const card = (item: CatalogItem, locked: boolean) => {
    const poor = state.coins < item.price;
    return (
      <Pressable
        key={item.id}
        onPress={() => (locked ? setNote(`First get ${state.pet.name} a bed, a bowl and a toilet.`) : buy(item))}
        style={[styles.card, (locked || poor) && { opacity: 0.55 }]}
        accessibilityRole="button"
        accessibilityLabel={`${item.name}, ${item.price} coins`}
      >
        <Thumb item={item} />
        <Text style={styles.cardName} numberOfLines={2}>
          {item.name}
        </Text>
        <Text style={styles.price}>{locked ? '🔒' : `🪙 ${item.price}`}</Text>
      </Pressable>
    );
  };

  const stored = home?.stored ?? [];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.head}>
          <Text style={styles.title}>🛍️ Shop</Text>
          <View style={styles.pill}>
            <Text style={styles.pillText}>🪙 {state.coins}</Text>
          </View>
          <Pressable onPress={onClose} style={styles.close} accessibilityRole="button" accessibilityLabel="Close">
            <Text style={{ fontSize: 18 }}>✕</Text>
          </Pressable>
        </View>
        {note && <Text style={styles.note}>{note}</Text>}
        <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 30 }}>
          <View style={styles.essentials}>
            <Text style={styles.h}>{open ? `${state.pet.name}'s essentials ✓` : `Start here: what ${state.pet.name} needs`}</Text>
            <View style={styles.checks}>
              {ESSENTIALS.map((e) => (
                <Text key={e} style={[styles.check, owned.has(e) && styles.checkDone]}>
                  {owned.has(e) ? '✅' : ESSENTIAL_INFO[e].emoji} {ESSENTIAL_INFO[e].label}
                </Text>
              ))}
            </View>
            <View style={styles.grid}>
              {CATALOG.filter((c) => c.section === 'essentials')
                .sort((a, b) => Number(!!b.for?.includes(species)) - Number(!!a.for?.includes(species)) || (a.for ? 1 : 0) - (b.for ? 1 : 0))
                .map((c) => card(c, false))}
            </View>
          </View>

          {stored.length > 0 && (
            <View style={{ gap: 8 }}>
              <Text style={styles.h}>Put away</Text>
              <View style={styles.grid}>
                {stored.map((id, i) => {
                  const item = CATALOG.find((c) => c.id === id);
                  if (!item) return null;
                  return (
                    <Pressable
                      key={`${id}-${i}`}
                      onPress={() => setNote(onPlaceStored(id) ? `${item.name} is back in the room.` : 'No free space for that. Move something first.')}
                      style={styles.card}
                    >
                      <Thumb item={item} />
                      <Text style={styles.cardName}>{item.name}</Text>
                      <Text style={styles.price}>Place</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {SECTIONS.map((s) => (
            <View key={s.key} style={{ gap: 8 }}>
              <Text style={styles.h}>
                {s.title}
                {!open && <Text style={styles.lockNote}>  · opens after the essentials</Text>}
              </Text>
              <View style={styles.grid}>{CATALOG.filter((c) => c.section === s.key).map((c) => card(c, !open))}</View>
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

export const buyError = (reason: 'coins' | 'essentials' | 'unknown', petName: string) =>
  reason === 'coins' ? 'Not enough coins yet. Care for your pet to earn more.' : reason === 'essentials' ? `First get ${petName} a bed, a bowl and a toilet.` : 'That can’t be bought right now.';

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(40,25,20,0.35)' },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, maxHeight: '80%', gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontSize: 22, fontWeight: '800', color: colors.ink },
  pill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: 'white', ...shadow },
  pillText: { fontSize: 14, fontWeight: '800', color: colors.ink },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'white' },
  note: { fontSize: 14, fontWeight: '700', color: colors.accentDark, textAlign: 'center' },
  essentials: { gap: 8, backgroundColor: '#FFEBDD', borderRadius: 18, padding: 12 },
  h: { fontSize: 16, fontWeight: '800', color: colors.ink },
  lockNote: { fontSize: 13, fontWeight: '600', color: colors.muted },
  checks: { gap: 2 },
  check: { fontSize: 14, color: colors.ink },
  checkDone: { color: colors.muted, textDecorationLine: 'line-through' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { width: 104, alignItems: 'center', backgroundColor: 'white', borderRadius: 16, padding: 8, gap: 2, ...shadow },
  cardName: { fontSize: 12, fontWeight: '700', color: colors.ink, textAlign: 'center', minHeight: 30 },
  price: { fontSize: 13, fontWeight: '800', color: colors.accentDark },
});
