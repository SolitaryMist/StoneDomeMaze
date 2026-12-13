export type Direction = 'n' | 's' | 'e' | 'w';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type MazeDifficulty = 'standard' | 'deep';

export type DeadEndTheme =
  | 'altar'
  | 'scholar'
  | 'vault'
  | 'artisan'
  | 'apothecary'
  | 'well'
  | 'stash';

export type RelicId = 'sun_key' | 'moon_key' | 'star_crystal';

export type InteractableKind =
  | 'relic'
  | 'chest'
  | 'scroll'
  | 'compass'
  | 'lantern'
  | 'curio'
  | 'inspect'
  | 'exit_gate';

export interface MazeCell {
  cx: number;
  cz: number;
  walls: Record<Direction, boolean>;
  distanceFromSpawn: number;
  isDeadEnd: boolean;
  openDirections: Direction[];
}

export interface WallBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  isExitDoor?: boolean;
}

export interface DeadEndRoom {
  id: string;
  cx: number;
  cz: number;
  worldX: number;
  worldZ: number;
  openingDir: Direction;
  theme: DeadEndTheme;
  name: string;
  subtitle: string;
}

export interface InteractableItem {
  id: string;
  kind: InteractableKind;
  relicId?: RelicId;
  name: string;
  actionLabel: string;
  description: string;
  worldX: number;
  worldY: number;
  worldZ: number;
  radius: number;
  roomId: string;
  collected: boolean;
  /** Optional dynamic cipher text or clue text */
  clueTitle?: string;
  clueBody?: string;
}

export interface ClueEntry {
  id: string;
  title: string;
  body: string;
  highlight?: string;
}

export interface MazeLayout {
  seed: number;
  difficulty: MazeDifficulty;
  cols: number;
  rows: number;
  cellSize: number;
  wallHeight: number;
  wallThickness: number;
  cells: MazeCell[][];
  walls: WallBox[];
  spawn: {
    cx: number;
    cz: number;
    worldX: number;
    worldZ: number;
    yaw: number;
    facingDir: Direction;
  };
  exit: {
    cx: number;
    cz: number;
    worldX: number;
    worldZ: number;
    outwardDir: Direction;
    gateWorldX: number;
    gateWorldZ: number;
    escapeZoneX: number;
    escapeZoneZ: number;
  };
  deadEnds: DeadEndRoom[];
  interactables: InteractableItem[];
  cipherCode: [number, number, number];
  archPositions: Array<{ worldX: number; worldZ: number; axis: 'x' | 'z' }>;
}

export interface EscapeGameState {
  phase: GamePhase;
  relics: Record<RelicId, boolean>;
  hasCompass: boolean;
  hasLantern: boolean;
  chestUnlocked: boolean;
  exitUnlocked: boolean;
  collectedIds: string[];
  curiosFound: number;
  totalCurios: number;
  discoveredCells: string[];
  visitedDeadEnds: string[];
  clues: ClueEntry[];
  discoveredCipherCode: [number, number, number] | null;
  elapsedSeconds: number;
  activePrompt: {
    id: string;
    name: string;
    actionLabel: string;
    kind: InteractableKind;
  } | null;
  activeInspection: {
    title: string;
    body: string;
    highlight?: string;
  } | null;
  cipherModalOpen: boolean;
  toastMessage: string | null;
}

export interface VictorySnapshot {
  elapsedSeconds: number;
  deadEndsVisited: number;
  totalDeadEnds: number;
  curiosFound: number;
  totalCurios: number;
  itemsCollected: number;
  difficulty: MazeDifficulty;
  seed: number;
}
