import { StyleSheet, View } from 'react-native';
import { colors } from '../theme';

export function GameArtwork({ kind, accent }: { kind: 'tetris' | 'pacman' | 'generic'; accent: string }) {
  if (kind === 'tetris') {
    return (
      <View style={[styles.art, { borderColor: accent }]}>
        <View style={styles.tetrisRow}>
          <View style={[styles.block, { backgroundColor: '#00E5FF' }]} />
          <View style={[styles.block, { backgroundColor: '#00E5FF' }]} />
          <View style={[styles.block, { backgroundColor: '#00E5FF' }]} />
        </View>
        <View style={styles.tetrisRow}>
          <View style={[styles.block, { backgroundColor: '#FFE600' }]} />
          <View style={[styles.block, { backgroundColor: '#B24CFF' }]} />
          <View style={[styles.block, { backgroundColor: '#FF8C1A' }]} />
        </View>
      </View>
    );
  }
  if (kind === 'pacman') {
    return (
      <View style={[styles.art, { borderColor: accent }]}>
        <View style={styles.maze}>
          <View style={styles.mazeWall} />
          <View style={styles.pac} />
          <View style={styles.pellet} />
          <View style={styles.ghost} />
        </View>
      </View>
    );
  }
  return <View style={[styles.art, { borderColor: accent, backgroundColor: colors.panelAlt }]} />;
}

const styles = StyleSheet.create({
  art: {
    width: 86,
    height: 86,
    borderRadius: 18,
    borderWidth: 1,
    backgroundColor: '#101024',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },
  tetrisRow: {
    flexDirection: 'row',
    gap: 4,
    marginVertical: 2,
  },
  block: {
    width: 16,
    height: 16,
    borderRadius: 3,
  },
  maze: {
    width: 64,
    height: 64,
    borderWidth: 3,
    borderColor: colors.mazeWall,
    borderRadius: 8,
    justifyContent: 'center',
  },
  mazeWall: {
    position: 'absolute',
    left: 28,
    top: 8,
    width: 6,
    height: 28,
    backgroundColor: colors.mazeWall,
  },
  pac: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.pacman,
    marginLeft: 8,
  },
  pellet: {
    position: 'absolute',
    right: 16,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.pellet,
  },
  ghost: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FF4D6D',
  },
});
