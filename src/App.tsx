import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import {
  CipherChestModal,
  ClueNotebookModal,
  InspectionModal,
  PauseModal,
  VictoryModal,
} from './components/GameModals';
import { TitleScreen } from './components/TitleScreen';
import { EscapeAudio } from './game/audio';
import { MazeEngine, type VirtualInputState } from './game/MazeEngine';
import { generateMazeLayout } from './game/mazeGenerator';
import {
  applyItemInteraction,
  attemptUnlockCipherChest,
  countCollectedRelics,
  createInitialGameState,
  createVictorySnapshot,
} from './game/rules';
import type {
  EscapeGameState,
  InteractableItem,
  MazeDifficulty,
  VictorySnapshot,
} from './game/types';

function readAutostartParam(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

export default function App() {
  const autostart = useMemo(() => readAutostartParam(), []);
  const [seed, setSeed] = useState(1);
  const [difficulty, setDifficulty] = useState<MazeDifficulty>('standard');
  const layout = useMemo(() => generateMazeLayout(seed, difficulty), [seed, difficulty]);

  const [gameState, setGameState] = useState<EscapeGameState>(() =>
    createInitialGameState(layout, autostart),
  );
  const [victorySnapshot, setVictorySnapshot] = useState<VictorySnapshot | null>(null);
  const [cluesOpen, setCluesOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [playerPos, setPlayerPos] = useState(() => ({
    x: layout.spawn.worldX,
    z: layout.spawn.worldZ,
    yaw: layout.spawn.yaw,
  }));

  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MazeEngine | null>(null);
  const audioRef = useRef<EscapeAudio | null>(null);
  const layoutRef = useRef(layout);
  const stateRef = useRef(gameState);
  const toastTimerRef = useRef<number | null>(null);

  layoutRef.current = layout;
  stateRef.current = gameState;

  const scheduleToastClear = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setGameState((prev) => ({ ...prev, toastMessage: null }));
    }, 3600);
  }, []);

  // Mirror state machine & summary metrics onto document.body dataset
  useEffect(() => {
    document.body.dataset.state = gameState.phase;
    document.body.dataset.relics = `${countCollectedRelics(gameState.relics)}/3`;
    document.body.dataset.deadends = `${gameState.visitedDeadEnds.length}/${layout.deadEnds.length}`;
  }, [gameState.phase, gameState.relics, gameState.visitedDeadEnds.length, layout.deadEnds.length]);

  useEffect(() => {
    document.body.dataset.pos = `${playerPos.x.toFixed(1)},${playerPos.z.toFixed(1)},${playerPos.yaw.toFixed(2)}`;
  }, [playerPos]);

  // Mount Three.js MazeEngine once in isolated container ref
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const audio = new EscapeAudio();
    audioRef.current = audio;

    const engine = new MazeEngine(mount, layoutRef.current, audio, {
      onTargetChange: (item: InteractableItem | null) => {
        setGameState((prev) => ({
          ...prev,
          activePrompt: item
            ? {
                id: item.id,
                name: item.name,
                actionLabel: item.actionLabel,
                kind: item.kind,
              }
            : null,
        }));
      },
      onDiscoverCells: (cellKeys: string[], deadEndId: string | null) => {
        setGameState((prev) => {
          const cellSet = new Set(prev.discoveredCells);
          let changed = false;
          for (const k of cellKeys) {
            if (!cellSet.has(k)) {
              cellSet.add(k);
              changed = true;
            }
          }
          let nextDeadEnds = prev.visitedDeadEnds;
          let toastMessage = prev.toastMessage;
          if (deadEndId && !prev.visitedDeadEnds.includes(deadEndId)) {
            nextDeadEnds = [...prev.visitedDeadEnds, deadEndId];
            changed = true;
            const room = layoutRef.current.deadEnds.find((r) => r.id === deadEndId);
            if (room) {
              toastMessage = `进入死胡同：${room.name}（${room.subtitle}）`;
              scheduleToastClear();
            }
          }
          if (!changed) return prev;
          return {
            ...prev,
            discoveredCells: Array.from(cellSet),
            visitedDeadEnds: nextDeadEnds,
            toastMessage,
          };
        });
      },
      onInteractRequest: (item: InteractableItem) => {
        const res = applyItemInteraction(stateRef.current, item, layoutRef.current);
        setGameState(res.state);
        if (res.state.toastMessage) {
          scheduleToastClear();
        }
        if (res.sound === 'relic') audio.playRelic();
        else if (res.sound === 'pickup') audio.playPickup();
        else if (res.sound === 'inspect') audio.playInspect();
        else if (res.sound === 'gate_locked') audio.playGateLocked();
        else if (res.sound === 'gate_open') audio.playGateOpen();
      },
      onEscapeReached: () => {
        audio.playVictory();
        const snap = createVictorySnapshot(stateRef.current, layoutRef.current);
        setVictorySnapshot(snap);
        setGameState((prev) => ({
          ...prev,
          phase: 'gameover',
          activePrompt: null,
          cipherModalOpen: false,
          activeInspection: null,
        }));
      },
      onPlayerMoveHud: (x, z, yaw, elapsedDelta) => {
        setPlayerPos({ x, z, yaw });
        if (elapsedDelta > 0) {
          setGameState((prev) =>
            prev.phase === 'playing'
              ? { ...prev, elapsedSeconds: prev.elapsedSeconds + elapsedDelta }
              : prev,
          );
        }
      },
      onPointerLockChange: (locked) => {
        setPointerLocked(locked);
      },
      onPauseRequest: () => {
        setGameState((prev) =>
          prev.phase === 'playing' ? { ...prev, phase: 'paused' } : prev,
        );
      },
    });

    engineRef.current = engine;
    engine.setPhase(stateRef.current.phase);

    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      engine.dispose();
      audio.dispose();
      engineRef.current = null;
      audioRef.current = null;
    };
  }, [scheduleToastClear]);

  // Rebuild 3D maze when seed or difficulty changes
  const isFirstLayout = useRef(true);
  useEffect(() => {
    if (isFirstLayout.current) {
      isFirstLayout.current = false;
      return;
    }
    engineRef.current?.rebuildMaze(layout);
    setPlayerPos({
      x: layout.spawn.worldX,
      z: layout.spawn.worldZ,
      yaw: layout.spawn.yaw,
    });
  }, [layout]);

  // Keep engine synchronized with phase, modal status, and collected items
  useEffect(() => {
    engineRef.current?.setPhase(gameState.phase);
  }, [gameState.phase]);

  useEffect(() => {
    const anyModal = Boolean(
      gameState.cipherModalOpen || gameState.activeInspection || cluesOpen,
    );
    engineRef.current?.setModalOpen(anyModal);
  }, [gameState.cipherModalOpen, gameState.activeInspection, cluesOpen]);

  useEffect(() => {
    engineRef.current?.syncCollectedState(
      gameState.collectedIds,
      gameState.relics,
      gameState.chestUnlocked,
      gameState.exitUnlocked,
      gameState.hasLantern,
    );
  }, [
    gameState.collectedIds,
    gameState.relics,
    gameState.chestUnlocked,
    gameState.exitUnlocked,
    gameState.hasLantern,
  ]);

  const handleStartGame = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setVictorySnapshot(null);
    setCluesOpen(false);
    document.body.dataset.state = 'playing';
    setGameState((prev) => ({
      ...prev,
      phase: 'playing',
    }));
  }, []);

  const handleSelectDifficulty = useCallback(
    (d: MazeDifficulty) => {
      setDifficulty(d);
      const nextLayout = generateMazeLayout(seed, d);
      setGameState(createInitialGameState(nextLayout, false));
    },
    [seed],
  );

  const handleRestartSame = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setVictorySnapshot(null);
    setCluesOpen(false);
    const fresh = createInitialGameState(layout, true);
    engineRef.current?.rebuildMaze(layout);
    engineRef.current?.setPhase('playing');
    setPlayerPos({
      x: layout.spawn.worldX,
      z: layout.spawn.worldZ,
      yaw: layout.spawn.yaw,
    });
    setGameState(fresh);
  }, [layout]);

  const handleStartNewMaze = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const nextSeed = seed + 1;
    const nextLayout = generateMazeLayout(nextSeed, difficulty);
    setSeed(nextSeed);
    setVictorySnapshot(null);
    setCluesOpen(false);
    setGameState(createInitialGameState(nextLayout, true));
  }, [seed, difficulty]);

  const handleBackToTitle = useCallback(() => {
    setVictorySnapshot(null);
    setCluesOpen(false);
    const fresh = createInitialGameState(layout, false);
    engineRef.current?.rebuildMaze(layout);
    setGameState(fresh);
  }, [layout]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleCipherSubmit = useCallback((digits: [number, number, number]): boolean => {
    const res = attemptUnlockCipherChest(stateRef.current, digits, layoutRef.current);
    if (res.unlocked) {
      audioRef.current?.playChestOpen();
      setGameState(res.state);
      scheduleToastClear();
      return true;
    }
    audioRef.current?.playGateLocked();
    return false;
  }, [scheduleToastClear]);

  const handleVirtualInput = useCallback((input: Partial<VirtualInputState>) => {
    engineRef.current?.setVirtualInput(input);
  }, []);

  // Global keyboard shortcuts for Title start (Enter/Space), Mute (M), Clue Notebook (B), and Pause/Resume (P/Escape)
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      const phase = stateRef.current.phase;
      if (phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handleStartGame();
        return;
      }
      if ((e.code === 'KeyM' || e.key === 'm' || e.key === 'M') && !e.repeat) {
        handleToggleMute();
        return;
      }
      const isPauseKey = e.code === 'KeyP' || e.key === 'p' || e.key === 'P';
      if (phase === 'paused' && (isPauseKey || e.code === 'Escape') && !e.repeat) {
        e.preventDefault();
        setGameState((prev) => ({ ...prev, phase: 'playing' }));
        return;
      }
      if (phase === 'playing') {
        if ((e.code === 'KeyB' || e.key === 'b' || e.key === 'B') && !e.repeat && !stateRef.current.cipherModalOpen) {
          e.preventDefault();
          setCluesOpen((o) => !o);
          return;
        }
        if (e.code === 'Escape') {
          if (stateRef.current.cipherModalOpen) {
            setGameState((prev) => ({ ...prev, cipherModalOpen: false }));
          } else if (stateRef.current.activeInspection) {
            setGameState((prev) => ({ ...prev, activeInspection: null }));
          } else if (cluesOpen) {
            setCluesOpen(false);
          } else if (!pointerLocked) {
            e.preventDefault();
            setGameState((prev) => ({ ...prev, phase: 'paused' }));
          }
          return;
        }
        if (isPauseKey && !e.repeat) {
          e.preventDefault();
          setGameState((prev) => ({ ...prev, phase: 'paused' }));
        }
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [cluesOpen, pointerLocked, handleStartGame, handleToggleMute]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#120f0c]">
      {/* Dedicated isolated WebGL canvas container (never unmounted by HUD updates) */}
      <div
        ref={mountRef}
        data-testid="maze-canvas-container"
        className="w-full h-full"
      />

      {gameState.phase === 'title' && (
        <TitleScreen
          difficulty={difficulty}
          onSelectDifficulty={handleSelectDifficulty}
          onStart={handleStartGame}
        />
      )}

      {gameState.phase === 'playing' && (
        <GameHud
          layout={layout}
          state={gameState}
          playerPos={playerPos}
          muted={muted}
          pointerLocked={pointerLocked}
          onToggleMute={handleToggleMute}
          onPause={() => setGameState((prev) => ({ ...prev, phase: 'paused' }))}
          onOpenClues={() => setCluesOpen(true)}
          onInteractClick={() => engineRef.current?.triggerInteract()}
          onRequestPointerLock={() => engineRef.current?.requestPointerLock()}
          onVirtualInput={handleVirtualInput}
        />
      )}

      {gameState.phase === 'playing' && gameState.cipherModalOpen && (
        <CipherChestModal
          discoveredCode={gameState.discoveredCipherCode}
          onDialClick={() => audioRef.current?.playDialClick()}
          onSubmit={handleCipherSubmit}
          onClose={() => setGameState((prev) => ({ ...prev, cipherModalOpen: false }))}
        />
      )}

      {gameState.phase === 'playing' && gameState.activeInspection && (
        <InspectionModal
          title={gameState.activeInspection.title}
          body={gameState.activeInspection.body}
          highlight={gameState.activeInspection.highlight}
          onClose={() => setGameState((prev) => ({ ...prev, activeInspection: null }))}
        />
      )}

      {gameState.phase === 'playing' && cluesOpen && (
        <ClueNotebookModal
          clues={gameState.clues}
          onClose={() => setCluesOpen(false)}
        />
      )}

      {gameState.phase === 'paused' && (
        <PauseModal
          onResume={() => setGameState((prev) => ({ ...prev, phase: 'playing' }))}
          onRestart={handleRestartSame}
          onBackToTitle={handleBackToTitle}
        />
      )}

      {gameState.phase === 'gameover' && victorySnapshot && (
        <VictoryModal
          snapshot={victorySnapshot}
          onReplaySame={handleRestartSame}
          onNewMaze={handleStartNewMaze}
        />
      )}
    </div>
  );
}
