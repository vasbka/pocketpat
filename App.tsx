import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import type { Species, TraitKey } from './src/game/types';
import { useGame } from './src/game/useGame';
import { canDrawPets, loadDraft, saveDraft, type Draft } from './src/net/petArt';
import { ArtContext, artFromServer, BICHON_ART } from './src/pet/art';
import { DrawPet } from './src/ui/DrawPet';
import { Home } from './src/ui/Home';
import { Onboarding } from './src/ui/Onboarding';
import { colors } from './src/ui/theme';

export default function App() {
  const game = useGame();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [lastAnswers, setLastAnswers] = useState<Draft | null>(null);

  // A pet whose drawing was under way when the app closed picks up where it left off.
  useEffect(() => {
    void loadDraft().then((d) => {
      setDraft(d);
      setDraftLoaded(true);
    });
  }, []);

  const savedArt = game.state?.pet.art;
  const art = useMemo(() => (savedArt ? artFromServer(savedArt) : BICHON_ART), [savedArt]);

  const onOnboarded = (opts: { name: string; species: Species; photoUri: string | null; traits: TraitKey[] }) => {
    if (opts.photoUri && canDrawPets) {
      const d: Draft = { ...opts, photoUri: opts.photoUri, artId: null };
      void saveDraft(d);
      setDraft(d);
    } else {
      game.start(opts);
    }
  };

  let screen;
  if (!game.loaded || !draftLoaded) {
    screen = (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  } else if (game.state) {
    screen = (
      <ArtContext.Provider value={art}>
        <Home game={game} />
      </ArtContext.Provider>
    );
  } else if (draft) {
    screen = (
      <DrawPet
        draft={draft}
        onDone={(petArt, artId) => {
          game.start({
            name: draft.name,
            species: draft.species as Species,
            photoUri: draft.photoUri,
            traits: draft.traits as TraitKey[],
            art: petArt,
            artId,
          });
          void saveDraft(null);
          setDraft(null);
        }}
        onBack={() => {
          void saveDraft(null);
          setLastAnswers(draft);
          setDraft(null);
        }}
      />
    );
  } else {
    screen = (
      <Onboarding
        onDone={onOnboarded}
        initial={
          lastAnswers
            ? { name: lastAnswers.name, species: lastAnswers.species as Species, traits: lastAnswers.traits as TraitKey[] }
            : undefined
        }
      />
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container}>
        {screen}
        <StatusBar style="dark" />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
