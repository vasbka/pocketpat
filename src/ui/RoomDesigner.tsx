/**
 * Design the room: wall colour, wallpaper, floor and window, with a live
 * preview of the whole room. Shown once when a pet moves in, and again from the
 * room menu whenever the player wants a change (free of charge).
 */
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FLOORS, WALL_COLORS, WALL_PATTERNS, WINDOWS, type RoomStyle } from '../room/styles';
import { RoomShell } from './room/RoomShell';
import { makeView } from './room/view';
import { colors, shadow } from './theme';

interface Props {
  petName: string;
  initial: RoomStyle;
  windowAt: number;
  first: boolean;
  onDone: (style: RoomStyle) => void;
  onCancel?: () => void;
}

export function RoomDesigner({ petName, initial, windowAt, first, onDone, onCancel }: Props) {
  const [style, setStyle] = useState<RoomStyle>(initial);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const view = box.w ? makeView(box.w, box.h, 0, true) : null;
  const set = <K extends keyof RoomStyle>(k: K, v: RoomStyle[K]) => setStyle((s) => ({ ...s, [k]: v }));

  const row = (title: string, children: ReactNode) => (
    <View style={styles.section}>
      <Text style={styles.h}>{title}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {children}
      </ScrollView>
    </View>
  );

  const chip = (on: boolean, label: string, onPress: () => void, swatch?: string) => (
    <Pressable key={label} onPress={onPress} style={[styles.chip, on && styles.chipOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
      {swatch && <View style={[styles.swatch, { backgroundColor: swatch }]} />}
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{first ? `Make a home for ${petName}` : 'Room style'}</Text>
      <Text style={styles.sub}>{first ? 'Pick the colours and the window. You can change them any time.' : 'Changing the look is free.'}</Text>
      <View style={styles.preview} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {view && (
          <View style={{ position: 'absolute', left: (box.w - view.W) / 2, top: box.h - view.H, width: view.W, height: view.H }}>
            <RoomShell view={view} style={style} windowAt={windowAt} night={false} />
          </View>
        )}
      </View>
      <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 4 }}>
        {row(
          'Wall colour',
          (Object.keys(WALL_COLORS) as (keyof typeof WALL_COLORS)[]).map((k) => chip(style.wall === k, WALL_COLORS[k].name, () => set('wall', k), WALL_COLORS[k].base)),
        )}
        {row(
          'Wallpaper',
          (Object.keys(WALL_PATTERNS) as (keyof typeof WALL_PATTERNS)[]).map((k) => chip(style.pattern === k, WALL_PATTERNS[k].name, () => set('pattern', k))),
        )}
        {row(
          'Floor',
          (Object.keys(FLOORS) as (keyof typeof FLOORS)[]).map((k) => chip(style.floor === k, FLOORS[k].name, () => set('floor', k), FLOORS[k].a)),
        )}
        {row(
          'Window',
          (Object.keys(WINDOWS) as (keyof typeof WINDOWS)[]).map((k) => chip(style.window === k, WINDOWS[k].name, () => set('window', k))),
        )}
      </ScrollView>
      <View style={styles.buttons}>
        {onCancel && (
          <Pressable onPress={onCancel} style={[styles.cta, styles.ghost]} accessibilityRole="button">
            <Text style={[styles.ctaText, { color: colors.accentDark }]}>Cancel</Text>
          </Pressable>
        )}
        <Pressable onPress={() => onDone(style)} style={[styles.cta, { flex: 1 }]} accessibilityRole="button">
          <Text style={styles.ctaText}>{first ? 'Move in 🏡' : 'Save'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.bg, padding: 16, gap: 8 },
  title: { fontSize: 24, fontWeight: '800', color: colors.ink, textAlign: 'center' },
  sub: { fontSize: 14, color: colors.muted, textAlign: 'center' },
  preview: { flex: 1, minHeight: 220, borderRadius: 22, overflow: 'hidden', backgroundColor: '#FFF4E8', ...shadow },
  section: { gap: 6, marginTop: 6 },
  h: { fontSize: 14, fontWeight: '800', color: colors.ink },
  row: { gap: 8, paddingRight: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.card },
  chipOn: { borderColor: colors.accent, backgroundColor: '#FFE7D8' },
  chipText: { fontSize: 13, fontWeight: '700', color: colors.ink },
  chipTextOn: { color: colors.accentDark },
  swatch: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)' },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 6 },
  cta: { backgroundColor: colors.accent, borderRadius: 16, padding: 14, alignItems: 'center' },
  ghost: { backgroundColor: 'transparent', borderWidth: 2, borderColor: colors.accent, paddingHorizontal: 20 },
  ctaText: { color: 'white', fontSize: 17, fontWeight: '800' },
});
