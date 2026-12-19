import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useGame } from './src/game/useGame';
import { Home } from './src/ui/Home';
import { Onboarding } from './src/ui/Onboarding';
import { colors } from './src/ui/theme';

export default function App() {
  const game = useGame();

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container}>
        {!game.loaded ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : game.state ? (
          <Home game={game} />
        ) : (
          <Onboarding onDone={game.start} />
        )}
        <StatusBar style="dark" />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
