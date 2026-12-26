import { PieceType } from './constants';

export type Cell = { x: number; y: number };
export type Rotation = 0 | 1 | 2 | 3;

/** Spawn-orientation cells relative to the SRS bounding box origin. y grows downward. */
const SPAWN: Record<PieceType, Cell[]> = {
  I: [
    { x: 0, y: 1 },
    { x: 1, y: 1 },
    { x: 2, y: 1 },
    { x: 3, y: 1 },
  ],
  O: [
    { x: 1, y: 0 },
    { x: 2, y: 0 },
    { x: 1, y: 1 },
    { x: 2, y: 1 },
  ],
  T: [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: 1, y: 1 },
    { x: 2, y: 1 },
  ],
  S: [
    { x: 1, y: 0 },
    { x: 2, y: 0 },
    { x: 0, y: 1 },
    { x: 1, y: 1 },
  ],
  Z: [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 2, y: 1 },
  ],
  J: [
    { x: 0, y: 0 },
    { x: 0, y: 1 },
    { x: 1, y: 1 },
    { x: 2, y: 1 },
  ],
  L: [
    { x: 2, y: 0 },
    { x: 0, y: 1 },
    { x: 1, y: 1 },
    { x: 2, y: 1 },
  ],
};

function rotateCw(cell: Cell, size: number): Cell {
  return { x: size - 1 - cell.y, y: cell.x };
}

function buildRotations(type: PieceType): Cell[][] {
  if (type === 'O') {
    return [SPAWN.O, SPAWN.O, SPAWN.O, SPAWN.O];
  }
  const size = type === 'I' ? 4 : 3;
  const states: Cell[][] = [SPAWN[type]];
  for (let i = 1; i < 4; i += 1) {
    states.push(states[i - 1].map((cell) => rotateCw(cell, size)));
  }
  return states;
}

export const PIECE_ROTATIONS: Record<PieceType, Cell[][]> = {
  I: buildRotations('I'),
  O: buildRotations('O'),
  T: buildRotations('T'),
  S: buildRotations('S'),
  Z: buildRotations('Z'),
  J: buildRotations('J'),
  L: buildRotations('L'),
};

export function cellsFor(type: PieceType, rotation: Rotation): Cell[] {
  return PIECE_ROTATIONS[type][rotation];
}

export function occupiedCells(type: PieceType, rotation: Rotation, x: number, y: number): Cell[] {
  return cellsFor(type, rotation).map((cell) => ({ x: cell.x + x, y: cell.y + y }));
}
