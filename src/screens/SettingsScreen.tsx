import { StyleSheet, Switch, Text, View } from 'react-native';
import { colors, spacing } from '../theme';
import { ArcadeButton, Body, Title } from '../shell/ui';

export function SettingsScreen({
  soundEnabled,
  hapticsEnabled,
  saving,
  onToggleSound,
  onToggleHaptics,
  onBack,
}: {
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  saving: boolean;
  onToggleSound: (value: boolean) => void;
  onToggleHaptics: (value: boolean) => void;
  onBack: () => void;
}) {
  return (
    <View style={styles.root}>
      <Title>Settings</Title>
      <Body muted>These preferences apply to every game and persist across launches.</Body>
      <View style={styles.row}>
        <Text style={styles.label}>Sound</Text>
        <Switch
          value={soundEnabled}
          onValueChange={onToggleSound}
          disabled={saving}
          accessibilityLabel="Sound"
        />
      </View>
      <View style={styles.row}>
        <Text style={styles.label}>Haptics</Text>
        <Switch
          value={hapticsEnabled}
          onValueChange={onToggleHaptics}
          disabled={saving}
          accessibilityLabel="Haptics"
        />
      </View>
      <ArcadeButton label="Back" tone="ghost" onPress={onBack} disabled={saving} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingTop: spacing.md, gap: spacing.md },
  row: {
    backgroundColor: colors.panel,
    borderRadius: 16,
    padding: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: { color: colors.text, fontSize: 18, fontWeight: '700' },
});
