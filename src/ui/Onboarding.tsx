import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SPECIES, TRAITS } from '../game/data';
import { canDrawPets } from '../net/petArt';
import { HAPPY_HEAD } from '../pet/rig';
import type { Species, TraitKey } from '../game/types';
import { colors, shadow } from './theme';

interface Props {
  onDone: (opts: { name: string; species: Species; photoUri: string | null; traits: TraitKey[] }) => void;
  /** Answers from a previous go, when coming back to pick another photo. */
  initial?: { name: string; species: Species; traits: TraitKey[] };
}

const MAX_TRAITS = 3;

export function Onboarding({ onDone, initial }: Props) {
  const [name, setName] = useState(initial?.name ?? '');
  const [species, setSpecies] = useState<Species>(initial?.species ?? 'dog');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [traits, setTraits] = useState<TraitKey[]>(initial?.traits ?? []);

  const toggleTrait = (t: TraitKey) =>
    setTraits((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : cur.length < MAX_TRAITS ? [...cur, t] : cur));

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      // No square crop: the painter needs the whole body, paws and tail included.
      allowsEditing: false,
      quality: 0.7,
    });
    if (!res.canceled && res.assets[0]) setPhotoUri(res.assets[0].uri);
  };

  const ready = name.trim().length > 0 && traits.length > 0;

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Text style={styles.title}>🐾 Pocket Paws</Text>
      <Text style={styles.tagline}>One photo. A whole new life together.</Text>

      <View style={styles.card}>
        <Text style={styles.h}>1. Your pet's photo</Text>
        <Pressable style={styles.photo} onPress={pickPhoto} accessibilityRole="button" accessibilityLabel="Choose a photo">
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.photoImg} />
          ) : (
            <Image source={HAPPY_HEAD} style={styles.photoPet} resizeMode="contain" />
          )}
          <Text style={styles.photoHint}>{photoUri ? 'Change photo' : 'Add a photo (optional)'}</Text>
        </Pressable>
        {canDrawPets ? (
          <View style={styles.tip}>
            <Text style={styles.tipTitle}>📸 For the best likeness</Text>
            <Text style={styles.tipText}>• The whole pet in the photo, from nose to tail and down to the paws</Text>
            <Text style={styles.tipText}>• From the side or at an angle, not only the face</Text>
            <Text style={styles.tipText}>• Good light, one pet, nothing covering them</Text>
            <Text style={styles.note}>We paint your pet from this photo. If it's not quite right, you get one free redraw.</Text>
          </View>
        ) : (
          <Text style={styles.note}>
            Drawing pets from photos isn't switched on in this build, so your pet uses the stand-in art and your photo hangs on the wall.
          </Text>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.h}>2. What kind of pet?</Text>
        <View style={styles.row}>
          {SPECIES.filter((s) => s.key === 'dog' || s.key === 'cat').map((s) => (
            <Pressable
              key={s.key}
              onPress={() => setSpecies(s.key)}
              style={[styles.chip, species === s.key && styles.chipOn]}
            >
              <Text style={styles.chipText}>
                {s.emoji} {s.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.h}>3. Name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="e.g. Bruno"
          placeholderTextColor={colors.muted}
          style={styles.input}
          maxLength={16}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.h}>4. Personality (pick up to {MAX_TRAITS})</Text>
        <Text style={styles.note}>The first pick is the strongest. Personality keeps changing as you raise them.</Text>
        <View style={styles.row}>
          {TRAITS.map((t) => {
            const idx = traits.indexOf(t.key);
            return (
              <Pressable key={t.key} onPress={() => toggleTrait(t.key)} style={[styles.trait, idx >= 0 && styles.chipOn]}>
                <Text style={styles.chipText}>
                  {t.emoji} {t.label} {idx >= 0 ? `#${idx + 1}` : ''}
                </Text>
                <Text style={styles.traitBlurb}>{t.blurb}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Pressable
        disabled={!ready}
        onPress={() => onDone({ name, species, photoUri, traits })}
        style={[styles.cta, !ready && { opacity: 0.4 }]}
        accessibilityRole="button"
      >
        <Text style={styles.ctaText}>{photoUri && canDrawPets ? `🖌️ Draw ${name.trim() || 'my pet'}` : '📦 Open the box'}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 20, paddingBottom: 60, gap: 14, maxWidth: 560, width: '100%', alignSelf: 'center' },
  title: { fontSize: 34, fontWeight: '800', color: colors.ink, textAlign: 'center', marginTop: 12 },
  tagline: { fontSize: 15, color: colors.muted, textAlign: 'center', marginBottom: 6 },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 16, gap: 10, ...shadow },
  h: { fontSize: 17, fontWeight: '700', color: colors.ink },
  note: { fontSize: 13, color: colors.muted },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: colors.bg, borderWidth: 2, borderColor: colors.border },
  chipOn: { borderColor: colors.accent, backgroundColor: '#FFE7DD' },
  chipText: { fontSize: 15, color: colors.ink, fontWeight: '600' },
  trait: { width: '48%', flexGrow: 1, padding: 10, borderRadius: 14, backgroundColor: colors.bg, borderWidth: 2, borderColor: colors.border },
  traitBlurb: { fontSize: 12, color: colors.muted, marginTop: 2 },
  input: { borderWidth: 2, borderColor: colors.border, borderRadius: 12, padding: 12, fontSize: 18, color: colors.ink },
  photo: { alignItems: 'center', gap: 6 },
  photoImg: { width: 120, height: 120, borderRadius: 60 },
  photoPet: { width: 110, height: 126 },
  photoHint: { color: colors.accentDark, fontWeight: '700' },
  tip: { backgroundColor: '#FFF3E8', borderRadius: 12, padding: 12, gap: 3 },
  tipTitle: { fontSize: 14, fontWeight: '700', color: colors.ink, marginBottom: 2 },
  tipText: { fontSize: 13, color: colors.ink },
  cta: { backgroundColor: colors.accent, borderRadius: 18, padding: 18, alignItems: 'center', ...shadow },
  ctaText: { color: 'white', fontSize: 20, fontWeight: '800' },
});
