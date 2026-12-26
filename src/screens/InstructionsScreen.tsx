import { StyleSheet, Text, View } from 'react-native';
import { GameDefinition } from '../games/types';
import { colors, spacing } from '../theme';
import { ArcadeButton, Title } from '../shell/ui';

export function InstructionsScreen({ game, onBack, onPlay }: { game: GameDefinition; onBack: () => void; onPlay: () => void }) {
  return (
    <View style={styles.root}>
      <Title>{game.title}</Title>
      {game.instructions.map((line) => (
        <Text key={line} style={styles.line}>
          {line}
        </Text>
      ))}
      <ArcadeButton label="Play" onPress={onPlay} />
      <ArcadeButton label="Back" tone="ghost" onPress={onBack} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingTop: spacing.md, gap: spacing.md },
  line: {
    color: colors.text,
    backgroundColor: colors.panel,
    padding: spacing.md,
    borderRadius: 14,
    lineHeight: 22,
  },
});
