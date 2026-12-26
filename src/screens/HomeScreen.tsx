import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { GameDefinition } from '../games/types';
import { colors, spacing } from '../theme';
import { GameArtwork } from '../shell/artwork';
import { ArcadeButton, Body, Title } from '../shell/ui';

export function HomeScreen({
  games,
  bestScores,
  onPlay,
  onInstructions,
  onLeaderboards,
  onSettings,
}: {
  games: GameDefinition[];
  bestScores: Record<string, number>;
  onPlay: (id: string) => void;
  onInstructions: (id: string) => void;
  onLeaderboards: () => void;
  onSettings: () => void;
}) {
  return (
    <View style={styles.root}>
      <Title>AMSTD ClassicGames</Title>
      <Body muted>A neon arcade collection. Play offline, chase local bests.</Body>
      <View style={styles.actions}>
        <ArcadeButton label="Leaderboards" tone="ghost" onPress={onLeaderboards} />
        <ArcadeButton label="Settings" tone="ghost" onPress={onSettings} />
      </View>
      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {games.map((game) => (
          <View key={game.id} style={[styles.card, { borderColor: game.accent }]}>
            <GameArtwork kind={game.artwork} accent={game.accent} />
            <View style={styles.cardBody}>
              <Text style={[styles.cardTitle, { color: game.accent }]}>{game.title}</Text>
              <Text style={styles.cardDesc}>{game.description}</Text>
              <Text style={styles.best}>Best {bestScores[game.id] ?? 0}</Text>
              <View style={styles.cardActions}>
                <ArcadeButton label="Play" onPress={() => onPlay(game.id)} accessibilityLabel={`Play ${game.title}`} />
                <ArcadeButton
                  label="How to Play"
                  tone="ghost"
                  onPress={() => onInstructions(game.id)}
                  accessibilityLabel={`${game.title} instructions`}
                />
              </View>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingTop: spacing.md, gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm },
  list: { paddingBottom: spacing.xl, gap: spacing.md },
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.panel,
    borderRadius: 20,
    borderWidth: 1,
    padding: spacing.md,
  },
  cardBody: { flex: 1, gap: 6 },
  cardTitle: { fontSize: 22, fontWeight: '800' },
  cardDesc: { color: colors.textMuted, lineHeight: 20 },
  best: { color: colors.text, fontVariant: ['tabular-nums'], fontWeight: '700' },
  cardActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
});
