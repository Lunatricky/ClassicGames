import { GameDefinition } from './types';
import { TetrisGame } from './tetris/TetrisGame';
import { PacManGame } from './pacman/PacManGame';

export const GAME_REGISTRY: GameDefinition[] = [
  {
    id: 'tetris',
    title: 'Tetris',
    description: 'Rotate, drop, and clear neon lines with classic SRS handling.',
    accent: '#00E5FF',
    artwork: 'tetris',
    statsLabel: 'Lines',
    instructions: [
      'Tap the board or press Rotate to turn the falling piece clockwise.',
      'Swipe or use Left/Right to move. Drag down or hold Soft to descend faster.',
      'Drop locks the piece immediately. Hold stores one piece per drop.',
      'Clear lines to score. The run ends if a new piece cannot spawn.',
    ],
    Screen: TetrisGame,
  },
  {
    id: 'pacman',
    title: 'Pac-Man',
    description: 'Clear the maze, dodge hunters, and turn the chase with power pellets.',
    accent: '#FFE600',
    artwork: 'pacman',
    statsLabel: 'Pellets',
    instructions: [
      'Swipe or use the pad to choose a direction. Movement continues until blocked.',
      'Eat every pellet. Power pellets make ghosts vulnerable for a short time.',
      'Red, Pink, Cyan, and Orange each hunt with a different target.',
      'You start with 3 lives. Clear the maze to advance to the next level.',
    ],
    Screen: PacManGame,
  },
];

export function getGame(id: string): GameDefinition | undefined {
  return GAME_REGISTRY.find((game) => game.id === id);
}

export function createRegistry(games: GameDefinition[]): GameDefinition[] {
  return [...games];
}
