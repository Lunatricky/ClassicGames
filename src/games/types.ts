import { ComponentType } from 'react';

export interface GameStats {
  score: number;
  level: number;
  extra: Record<string, number>;
}

export interface GameScreenProps {
  onExitToMenu: () => void;
  onOpenLeaderboard: (gameId: string) => void;
  bestScore: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

export interface GameDefinition {
  id: string;
  title: string;
  description: string;
  accent: string;
  artwork: 'tetris' | 'pacman' | 'generic';
  instructions: string[];
  statsLabel: string;
  Screen: ComponentType<GameScreenProps>;
}
