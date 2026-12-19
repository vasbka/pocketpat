import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SPECIES, TRAITS } from '../game/data';
import { HAPPY_HEAD } from '../pet/rig';
import type { Species, TraitKey } from '../game/types';
import { colors, shadow } from './theme';

interface Props {
  onDone: (opts: { name: string; species: Species; photoUri: string | null; traits: TraitKey[] }) => void;
}

const MAX_TRAITS = 3;

export function Onboarding({ onDone }: Props) {
  const [name, setName] = useState('');
  const [species, setSpecies] = useState<Species>('dog');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [traits, setTraits] = useState<TraitKey[]>([]);

  const toggleTrait = (t: TraitKey) =>
    setTraits((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : cur.length < MAX_TRAITS ? [...cur, t] : cur));

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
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
        <Text style={styles.note}>
          In the full game your photo becomes your own cartoon pet. In this prototype every pet uses the Bichon art, and your photo hangs on the wall.
        </Text>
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
        <Text style={styles.ctaText}>📦 Open the box</Text>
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
  cta: { backgroundColor: colors.accent, borderRadius: 18, padding: 18, alignItems: 'center', ...shadow },
  ctaText: { color: 'white', fontSize: 20, fontWeight: '800' },
});
