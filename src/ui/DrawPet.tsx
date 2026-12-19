/**
 * "Drawing your pet": uploads the photo, waits for the pet-art server, then shows
 * the drawn pet. The player can keep it or use the one free redraw, and after a
 * redraw picks the drawing they like best.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { artFromServer, type ServerArt } from '../pet/art';
import { makePuppetValues, Puppet } from '../pet/Puppet';
import {
  getDrawing,
  prefetchArt,
  redraw,
  saveDraft,
  startDrawing,
  type Draft,
  type DrawJob,
  type DrawStage,
} from '../net/petArt';
import { colors, nativeDriver, shadow } from './theme';

interface Props {
  draft: Draft;
  onDone: (art: ServerArt | null, artId: string | null) => void;
  /** Back to onboarding to pick another photo. */
  onBack: () => void;
  /** Keep the drawing across app restarts (onboarding). Off when redrawing a pet you already have. */
  persist?: boolean;
}

const POLL_MS = 2500;

const STAGE_TEXT: Record<DrawStage, (n: string) => string> = {
  queued: () => 'Waiting for the painter…',
  looking: (n) => `Studying ${n}'s photo…`,
  painting: (n) => `Painting ${n} in six poses…`,
  cutting: () => 'Cutting out the poses…',
};

/** The drawn pet standing and blinking. */
export function PetPreview({ art, height }: { art: ServerArt; height: number }) {
  const pet = useMemo(() => artFromServer(art), [art]);
  const values = useMemo(makePuppetValues, []);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const blink = () => {
      if (!alive) return;
      values.blink.setValue(1);
      setTimeout(() => values.blink.setValue(0), 140);
      timer = setTimeout(blink, 2200 + Math.random() * 2500);
    };
    timer = setTimeout(blink, 1200);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [values]);
  const p = pet.poses.q34;
  const k = (height * 0.92) / (p.ground - p.headTop);
  return (
    <View style={{ height, width: '100%', alignItems: 'center' }}>
      <View style={{ position: 'absolute', left: '50%', top: height - 4 }}>
        <Puppet pose="q34" happy={false} k={k} values={values} art={pet} />
      </View>
    </View>
  );
}

function Waiting({ photoUri, text }: { photoUri: string; text: string }) {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 2400, easing: Easing.linear, useNativeDriver: nativeDriver }));
    a.start();
    return () => a.stop();
  }, [spin]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <View style={styles.center}>
      <View style={styles.photoRing}>
        <Image source={{ uri: photoUri }} style={styles.photo} />
        <Animated.Text style={[styles.brush, { transform: [{ rotate }] }]}>🖌️</Animated.Text>
      </View>
      <Text style={styles.title}>{text}</Text>
      <Text style={styles.note}>This takes about half a minute. You can leave the app, the drawing carries on.</Text>
      <ActivityIndicator color={colors.accent} style={{ marginTop: 8 }} />
    </View>
  );
}

export function DrawPet({ draft, onDone, onBack, persist = true }: Props) {
  const [job, setJob] = useState<DrawJob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const name = draft.name.trim() || 'your pet';

  // Upload once, or pick up a drawing that was already started.
  useEffect(() => {
    let cancelled = false;
    const begin = async () => {
      try {
        const j = draft.artId ? await getDrawing(draft.artId) : await startDrawing(draft.photoUri, draft.species);
        if (cancelled) return;
        if (!draft.artId && persist) await saveDraft({ ...draft, artId: j.id });
        setJob(j);
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      }
    };
    void begin();
    return () => {
      cancelled = true;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Poll while the server is drawing.
  const working = job?.status === 'working' || job?.status === 'queued';
  useEffect(() => {
    if (!job || !working) return;
    const t = setTimeout(async () => {
      try {
        setJob(await getDrawing(job.id));
      } catch {
        setJob({ ...job }); // poll again on a network blip
      }
    }, POLL_MS);
    return () => clearTimeout(t);
  }, [job, working]);

  // A new drawing arrived: load its images, then show the newest one.
  const latest = job?.versions[job.versions.length - 1];
  useEffect(() => {
    if (!latest || working) return;
    setReady(false);
    setPicked(latest.n);
    void prefetchArt(latest.art).then(() => setReady(true));
  }, [latest?.n, working]); // eslint-disable-line react-hooks/exhaustive-deps

  const doRedraw = async () => {
    if (!job) return;
    setBusy(true);
    try {
      setJob(await redraw(job.id));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (error && !job) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>We couldn't start drawing {name}</Text>
        <Text style={styles.note}>{error}</Text>
        <Pressable style={styles.cta} onPress={onBack}>
          <Text style={styles.ctaText}>Try again</Text>
        </Pressable>
        <Pressable style={styles.secondary} onPress={() => onDone(null, null)}>
          <Text style={styles.secondaryText}>Use a stand-in pet for now</Text>
        </Pressable>
      </View>
    );
  }

  if (!job || working || (latest && !ready)) {
    const text = !job ? 'Sending the photo…' : job.stage ? STAGE_TEXT[job.stage](name) : `Painting ${name}…`;
    return <Waiting photoUri={draft.photoUri} text={latest && !working ? `Here comes ${name}…` : text} />;
  }

  if (job.status === 'failed' || !latest) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>The painter got stuck on this photo</Text>
        <Text style={styles.note}>
          {job.photoIssue ? `${job.photoIssue}. ` : ''}A photo of the whole pet, from the side or at an angle, in good light works best.
        </Text>
        <Pressable style={styles.cta} onPress={doRedraw} disabled={busy}>
          <Text style={styles.ctaText}>Try this photo again</Text>
        </Pressable>
        <Pressable style={styles.secondary} onPress={onBack}>
          <Text style={styles.secondaryText}>Pick another photo</Text>
        </Pressable>
        <Pressable style={styles.secondary} onPress={() => onDone(null, null)}>
          <Text style={styles.secondaryText}>Use a stand-in pet for now</Text>
        </Pressable>
      </View>
    );
  }

  const chosen = job.versions.find((v) => v.n === picked) ?? latest;
  const several = job.versions.length > 1;

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Text style={styles.title}>{several ? `Which one is ${name}?` : `Meet ${name}!`}</Text>
      {several ? (
        <View style={styles.choices}>
          {job.versions.map((v) => (
            <Pressable
              key={v.n}
              onPress={() => setPicked(v.n)}
              style={[styles.choice, v.n === chosen.n && styles.choiceOn]}
              accessibilityRole="button"
              accessibilityLabel={`Drawing ${v.n}`}
            >
              <PetPreview art={v.art} height={190} />
            </Pressable>
          ))}
        </View>
      ) : (
        <View style={styles.stage}>
          <PetPreview art={chosen.art} height={300} />
        </View>
      )}
      <View style={styles.compare}>
        <Image source={{ uri: draft.photoUri }} style={styles.thumb} />
        <Text style={styles.note}>Drawn from your photo. Every pose, mood and outfit in the game uses this drawing.</Text>
      </View>
      {error && <Text style={[styles.note, { color: colors.accentDark }]}>{error}</Text>}
      <Pressable style={styles.cta} onPress={() => onDone(chosen.art, job.id)} accessibilityRole="button">
        <Text style={styles.ctaText}>That's {name}! 🐾</Text>
      </Pressable>
      {job.redrawsLeft > 0 && (
        <Pressable style={styles.secondary} onPress={doRedraw} disabled={busy} accessibilityRole="button">
          <Text style={styles.secondaryText}>{busy ? 'Asking the painter…' : 'Not quite? Redraw (1 free)'}</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 20, paddingBottom: 60, gap: 14, maxWidth: 560, width: '100%', alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12, maxWidth: 560, width: '100%', alignSelf: 'center' },
  title: { fontSize: 24, fontWeight: '800', color: colors.ink, textAlign: 'center', marginTop: 8 },
  note: { fontSize: 14, color: colors.muted, textAlign: 'center', flexShrink: 1 },
  photoRing: { width: 150, height: 150, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  photo: { width: 130, height: 130, borderRadius: 65, borderWidth: 4, borderColor: 'white' },
  brush: { position: 'absolute', top: -6, right: -6, fontSize: 34 },
  stage: { backgroundColor: colors.card, borderRadius: 24, paddingTop: 16, paddingBottom: 8, overflow: 'hidden', ...shadow },
  choices: { flexDirection: 'row', gap: 10 },
  choice: { flex: 1, backgroundColor: colors.card, borderRadius: 20, paddingTop: 12, borderWidth: 3, borderColor: 'transparent', overflow: 'hidden', ...shadow },
  choiceOn: { borderColor: colors.accent },
  compare: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4 },
  thumb: { width: 56, height: 56, borderRadius: 28 },
  cta: { backgroundColor: colors.accent, borderRadius: 18, padding: 18, alignItems: 'center', alignSelf: 'stretch', ...shadow },
  ctaText: { color: 'white', fontSize: 20, fontWeight: '800' },
  secondary: { padding: 12, alignItems: 'center', alignSelf: 'stretch' },
  secondaryText: { color: colors.accentDark, fontSize: 16, fontWeight: '700' },
});
