import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../theme';
import { normalizeInitials } from './leaderboard';
import { ArcadeButton, Overlay } from './ui';

export function InitialsPrompt({
  gameTitle,
  saving,
  onSave,
  onSkip,
}: {
  gameTitle: string;
  saving: boolean;
  onSave: (initials: string) => Promise<string | null>;
  onSkip: () => void;
}) {
  const [value, setValue] = useState('AAA');
  const [error, setError] = useState<string | null>(null);

  return (
    <Overlay>
      <Text style={styles.title}>New {gameTitle} score</Text>
      <Text style={styles.body}>Enter 1–3 initials for the local top 10.</Text>
      <TextInput
        value={value}
        onChangeText={(text) => setValue(text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3))}
        autoCapitalize="characters"
        maxLength={3}
        editable={!saving}
        accessibilityLabel="Initials"
        style={styles.input}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.row}>
        <ArcadeButton
          label="Save"
          disabled={saving}
          onPress={async () => {
            const initials = normalizeInitials(value);
            if (!initials) {
              setError('Use 1–3 letters or numbers.');
              return;
            }
            const result = await onSave(initials);
            if (result) setError(result);
          }}
        />
        <ArcadeButton label="Skip" tone="ghost" disabled={saving} onPress={onSkip} />
      </View>
    </Overlay>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 22, fontWeight: '800' },
  body: { color: colors.textMuted },
  input: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    color: colors.text,
    fontSize: 24,
    letterSpacing: 8,
    textAlign: 'center',
    paddingVertical: 10,
    fontVariant: ['tabular-nums'],
  },
  error: { color: colors.danger },
  row: { gap: 8 },
});
