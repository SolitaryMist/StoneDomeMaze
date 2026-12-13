import { cellKey } from './mazeGenerator';
import type {
  EscapeGameState,
  InteractableItem,
  MazeLayout,
  RelicId,
  VictorySnapshot,
} from './types';

export function createInitialGameState(layout: MazeLayout, autostart = false): EscapeGameState {
  const totalCurios = layout.interactables.filter((i) => i.kind === 'curio').length;
  return {
    phase: autostart ? 'playing' : 'title',
    relics: {
      sun_key: false,
      moon_key: false,
      star_crystal: false,
    },
    hasCompass: false,
    hasLantern: false,
    chestUnlocked: false,
    exitUnlocked: false,
    collectedIds: [],
    curiosFound: 0,
    totalCurios,
    discoveredCells: [cellKey(layout.spawn.cx, layout.spawn.cz)],
    visitedDeadEnds: [],
    clues: [],
    discoveredCipherCode: null,
    elapsedSeconds: 0,
    activePrompt: null,
    activeInspection: null,
    cipherModalOpen: false,
    toastMessage: null,
  };
}

export function countCollectedRelics(relics: Record<RelicId, boolean>): number {
  return (relics.sun_key ? 1 : 0) + (relics.moon_key ? 1 : 0) + (relics.star_crystal ? 1 : 0);
}

export function hasAllRelics(relics: Record<RelicId, boolean>): boolean {
  return relics.sun_key && relics.moon_key && relics.star_crystal;
}

export interface InteractionResult {
  state: EscapeGameState;
  sound: 'pickup' | 'relic' | 'inspect' | 'chest_open' | 'gate_locked' | 'gate_open' | 'none';
  worldEffect?: {
    type: 'remove_item' | 'open_chest' | 'open_exit_gate';
    itemId: string;
  };
}

export function applyItemInteraction(
  state: EscapeGameState,
  item: InteractableItem,
  layout: MazeLayout,
): InteractionResult {
  if (state.collectedIds.includes(item.id)) {
    return { state, sound: 'none' };
  }

  if (item.kind === 'relic' && item.relicId) {
    const nextRelics = { ...state.relics, [item.relicId]: true };
    const collectedCount = countCollectedRelics(nextRelics);
    const nextState: EscapeGameState = {
      ...state,
      relics: nextRelics,
      collectedIds: [...state.collectedIds, item.id],
      toastMessage:
        collectedCount === 3
          ? `已集齐全部 3 枚圣物！前往石穹封印大门逃出迷宫`
          : `获得圣物：${item.name}（${collectedCount}/3）`,
    };
    return {
      state: nextState,
      sound: 'relic',
      worldEffect: { type: 'remove_item', itemId: item.id },
    };
  }

  if (item.kind === 'scroll') {
    const codeStr = layout.cipherCode.join(' - ');
    const clue = {
      id: item.id,
      title: item.clueTitle ?? '密室羊皮卷',
      body: item.clueBody ?? item.description,
      highlight: `宝箱密码：${codeStr}`,
    };
    const nextClues = state.clues.some((c) => c.id === clue.id)
      ? state.clues
      : [...state.clues, clue];
    return {
      state: {
        ...state,
        collectedIds: [...state.collectedIds, item.id],
        clues: nextClues,
        discoveredCipherCode: layout.cipherCode,
        activeInspection: {
          title: clue.title,
          body: clue.body,
          highlight: clue.highlight,
        },
        toastMessage: `记下宝箱密码：${codeStr}`,
      },
      sound: 'pickup',
      worldEffect: { type: 'remove_item', itemId: item.id },
    };
  }

  if (item.kind === 'compass') {
    return {
      state: {
        ...state,
        hasCompass: true,
        collectedIds: [...state.collectedIds, item.id],
        toastMessage: '获得星象铜罗盘：地图已标出死胡同奇物与出口方位',
      },
      sound: 'pickup',
      worldEffect: { type: 'remove_item', itemId: item.id },
    };
  }

  if (item.kind === 'lantern') {
    return {
      state: {
        ...state,
        hasLantern: true,
        collectedIds: [...state.collectedIds, item.id],
        toastMessage: '点亮古铜提灯：四周石廊照明大幅提升',
      },
      sound: 'pickup',
      worldEffect: { type: 'remove_item', itemId: item.id },
    };
  }

  if (item.kind === 'curio') {
    const nextCurios = state.curiosFound + 1;
    return {
      state: {
        ...state,
        curiosFound: nextCurios,
        collectedIds: [...state.collectedIds, item.id],
        toastMessage: `发现死胡同奇物：${item.name}（${nextCurios}/${state.totalCurios}）`,
      },
      sound: 'pickup',
      worldEffect: { type: 'remove_item', itemId: item.id },
    };
  }

  if (item.kind === 'inspect') {
    const clue = {
      id: item.id,
      title: item.clueTitle ?? item.name,
      body: item.clueBody ?? item.description,
    };
    const nextClues = state.clues.some((c) => c.id === clue.id)
      ? state.clues
      : [...state.clues, clue];
    return {
      state: {
        ...state,
        clues: nextClues,
        activeInspection: {
          title: clue.title,
          body: clue.body,
        },
      },
      sound: 'inspect',
    };
  }

  if (item.kind === 'chest') {
    if (state.chestUnlocked) {
      return { state, sound: 'none' };
    }
    return {
      state: {
        ...state,
        cipherModalOpen: true,
      },
      sound: 'inspect',
    };
  }

  if (item.kind === 'exit_gate') {
    if (!hasAllRelics(state.relics)) {
      const count = countCollectedRelics(state.relics);
      return {
        state: {
          ...state,
          toastMessage: `石门尚未解封：还差 ${3 - count} 枚封印圣物（已收集 ${count}/3）`,
        },
        sound: 'gate_locked',
      };
    }

    return {
      state: {
        ...state,
        exitUnlocked: true,
        collectedIds: [...state.collectedIds, item.id],
        toastMessage: '三印归位！石穹大门已轰然开启，快步走出迷宫！',
      },
      sound: 'gate_open',
      worldEffect: { type: 'open_exit_gate', itemId: item.id },
    };
  }

  return { state, sound: 'none' };
}

export function attemptUnlockCipherChest(
  state: EscapeGameState,
  inputDigits: [number, number, number],
  layout: MazeLayout,
): { unlocked: boolean; state: EscapeGameState } {
  const [a, b, c] = layout.cipherCode;
  const matches = inputDigits[0] === a && inputDigits[1] === b && inputDigits[2] === c;
  if (!matches) {
    return { unlocked: false, state };
  }

  const nextRelics = { ...state.relics, moon_key: true };
  const count = countCollectedRelics(nextRelics);
  const nextCollected = state.collectedIds.includes('chest_moon_key')
    ? state.collectedIds
    : [...state.collectedIds, 'chest_moon_key'];

  return {
    unlocked: true,
    state: {
      ...state,
      chestUnlocked: true,
      cipherModalOpen: false,
      relics: nextRelics,
      collectedIds: nextCollected,
      toastMessage:
        count === 3
          ? '宝箱开启并获得月纹银钥！已集齐全部 3 枚圣物，前往石门逃脱！'
          : `密码正确！从宝箱取出「月纹银钥」（圣物 ${count}/3）`,
    },
  };
}

export function createVictorySnapshot(
  state: EscapeGameState,
  layout: MazeLayout,
): VictorySnapshot {
  return {
    elapsedSeconds: Math.round(state.elapsedSeconds),
    deadEndsVisited: state.visitedDeadEnds.length,
    totalDeadEnds: layout.deadEnds.length,
    curiosFound: state.curiosFound,
    totalCurios: state.totalCurios,
    itemsCollected: state.collectedIds.length,
    difficulty: layout.difficulty,
    seed: layout.seed,
  };
}

export function formatTimeMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
