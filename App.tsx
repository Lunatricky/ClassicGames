import { useCallback, useEffect, useMemo, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GAME_REGISTRY, getGame } from './src/games/registry';
import { HomeScreen } from './src/screens/HomeScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { LeaderboardScreen } from './src/screens/LeaderboardScreen';
import { InstructionsScreen } from './src/screens/InstructionsScreen';
import { colors } from './src/theme';
import { loadSettings, saveSettings } from './src/shell/settings';
import { bestScore } from './src/shell/leaderboard';
import { configureAudio, setSoundEnabled } from './src/shell/audio';
import { setHapticsEnabled } from './src/shell/haptics';
import { DEFAULT_SETTINGS, SettingsData } from './src/shell/storage';

type Route =
  | { name: 'home' }
  | { name: 'game'; gameId: string }
  | { name: 'settings' }
  | { name: 'leaderboards'; gameId?: string }
  | { name: 'instructions'; gameId: string };

function Shell() {
  const insets = useSafeAreaInsets();
  const [route, setRoute] = useState<Route>({ name: 'home' });
  const [settings, setSettings] = useState<SettingsData>(DEFAULT_SETTINGS);
  const [saving, setSaving] = useState(false);
  const [bestScores, setBestScores] = useState<Record<string, number>>({});

  const refreshBests = useCallback(async () => {
    const next: Record<string, number> = {};
    for (const game of GAME_REGISTRY) {
      next[game.id] = await bestScore(game.id);
    }
    setBestScores(next);
  }, []);

  useEffect(() => {
    void configureAudio();
    loadSettings().then((loaded) => {
      setSettings(loaded);
      setSoundEnabled(loaded.soundEnabled);
      setHapticsEnabled(loaded.hapticsEnabled);
    });
    Promise.all(GAME_REGISTRY.map(async (game) => [game.id, await bestScore(game.id)] as const)).then((pairs) => {
      const next: Record<string, number> = {};
      for (const [id, score] of pairs) next[id] = score;
      setBestScores(next);
    }).catch(() => undefined);
  }, []);

  const persist = async (next: SettingsData) => {
    setSaving(true);
    setSettings(next);
    setSoundEnabled(next.soundEnabled);
    setHapticsEnabled(next.hapticsEnabled);
    await saveSettings(next);
    setSaving(false);
  };

  const game = route.name === 'game' || route.name === 'instructions' ? getGame(route.gameId) : undefined;
  const GameScreen = useMemo(() => game?.Screen, [game]);

  return (
    <View style={[styles.root, { paddingTop: route.name === 'game' ? 0 : insets.top, paddingBottom: route.name === 'game' ? 0 : insets.bottom }]}>
      <StatusBar style="light" />
      {route.name === 'home' ? (
        <HomeScreen
          games={GAME_REGISTRY}
          bestScores={bestScores}
          onPlay={(gameId) => setRoute({ name: 'game', gameId })}
          onInstructions={(gameId) => setRoute({ name: 'instructions', gameId })}
          onLeaderboards={() => setRoute({ name: 'leaderboards' })}
          onSettings={() => setRoute({ name: 'settings' })}
        />
      ) : null}
      {route.name === 'settings' ? (
        <SettingsScreen
          soundEnabled={settings.soundEnabled}
          hapticsEnabled={settings.hapticsEnabled}
          saving={saving}
          onToggleSound={(soundEnabled) => void persist({ ...settings, soundEnabled })}
          onToggleHaptics={(hapticsEnabled) => void persist({ ...settings, hapticsEnabled })}
          onBack={() => setRoute({ name: 'home' })}
        />
      ) : null}
      {route.name === 'leaderboards' ? (
        <LeaderboardScreen
          games={GAME_REGISTRY}
          initialGameId={route.gameId}
          onBack={() => setRoute({ name: 'home' })}
          onCleared={() => void refreshBests()}
        />
      ) : null}
      {route.name === 'instructions' && game ? (
        <InstructionsScreen game={game} onBack={() => setRoute({ name: 'home' })} onPlay={() => setRoute({ name: 'game', gameId: game.id })} />
      ) : null}
      {route.name === 'game' && GameScreen ? (
        <GameScreen
          bestScore={bestScores[route.gameId] ?? 0}
          soundEnabled={settings.soundEnabled}
          onToggleSound={() => void persist({ ...settings, soundEnabled: !settings.soundEnabled })}
          onExitToMenu={() => {
            void refreshBests();
            setRoute({ name: 'home' });
          }}
          onOpenLeaderboard={(gameId) => setRoute({ name: 'leaderboards', gameId })}
        />
      ) : null}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Shell />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
