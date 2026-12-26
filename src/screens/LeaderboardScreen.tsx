import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { GameDefinition } from '../games/types';
import { colors, spacing } from '../theme';
import { ArcadeButton, Body, Title } from '../shell/ui';
import { clearLeaderboard, LeaderboardEntry, loadLeaderboard } from '../shell/leaderboard';

export function LeaderboardScreen({
  games,
  initialGameId,
  onBack,
  onCleared,
}: {
  games: GameDefinition[];
  initialGameId?: string;
  onBack: () => void;
  onCleared: () => void;
}) {
  const [gameId, setGameId] = useState(initialGameId ?? games[0]?.id ?? '');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(true);
  const game = games.find((item) => item.id === gameId);

  useEffect(() => {
    let cancelled = false;
    loadLeaderboard(gameId).then((result) => {
      if (cancelled) return;
      setBusy(false);
      if (!result.ok || !result.value) {
        setError(result.error ?? 'Could not load scores');
        setEntries([]);
        return;
      }
      setError(null);
      setEntries(result.value.entries);
    });
    return () => {
      cancelled = true;
    };
  }, [gameId]);

  return (
    <View style={styles.root}>
      <Title>Leaderboards</Title>
      <View style={styles.selector}>
        {games.map((item) => (
          <ArcadeButton
            key={item.id}
            label={item.title}
            tone={item.id === gameId ? 'accent' : 'ghost'}
            onPress={() => {
              setBusy(true);
              setGameId(item.id);
            }}
            disabled={busy}
          />
        ))}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <ScrollView contentContainerStyle={styles.list}>
        {entries.length === 0 ? (
          <Body muted>No scores yet for {game?.title ?? 'this game'}. Finish a run to claim a place.</Body>
        ) : (
          entries.map((entry, index) => (
            <View key={entry.id} style={styles.row}>
              <Text style={[styles.rank, rankColor(index)]}>{index + 1}</Text>
              <Text style={styles.initials}>{entry.initials}</Text>
              <Text style={styles.score}>{entry.score}</Text>
              <Text style={styles.level}>Lv {entry.level}</Text>
            </View>
          ))
        )}
      </ScrollView>
      {confirm ? (
        <View style={styles.confirm}>
          <Text style={styles.confirmText}>Clear {game?.title} scores? Other games and settings stay unchanged.</Text>
          <ArcadeButton
            label="Clear Scores"
            tone="danger"
            disabled={busy}
            onPress={async () => {
              setBusy(true);
              const result = await clearLeaderboard(gameId);
              setBusy(false);
              if (!result.ok) {
                setError(result.error ?? 'Could not clear scores');
                return;
              }
              setEntries([]);
              setConfirm(false);
              onCleared();
            }}
          />
          <ArcadeButton label="Cancel" tone="ghost" disabled={busy} onPress={() => setConfirm(false)} />
        </View>
      ) : (
        <ArcadeButton label={`Clear ${game?.title ?? 'Game'} Scores`} tone="ghost" onPress={() => setConfirm(true)} disabled={busy} />
      )}
      <ArcadeButton label="Back" tone="ghost" onPress={onBack} disabled={busy} />
    </View>
  );
}

function rankColor(index: number) {
  if (index === 0) return { color: colors.gold };
  if (index === 1) return { color: colors.silver };
  if (index === 2) return { color: colors.bronze };
  return { color: colors.text };
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingTop: spacing.md, gap: spacing.sm },
  selector: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  list: { gap: 8, paddingBottom: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.panel,
    borderRadius: 12,
    padding: 12,
    gap: 12,
  },
  rank: { width: 28, fontWeight: '800', fontVariant: ['tabular-nums'] },
  initials: { width: 56, color: colors.text, fontWeight: '800', letterSpacing: 1 },
  score: { flex: 1, color: colors.text, fontVariant: ['tabular-nums'], fontWeight: '700' },
  level: { color: colors.textMuted, fontVariant: ['tabular-nums'] },
  error: { color: colors.danger },
  confirm: { gap: 8, backgroundColor: colors.panel, padding: 12, borderRadius: 12 },
  confirmText: { color: colors.text },
});
