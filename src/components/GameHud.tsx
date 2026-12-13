import React from 'react';
import { BookOpen, Compass, Pause, Volume2, VolumeX } from 'lucide-react';
import { MoonKeyIcon, StarCrystalIcon, SunKeyIcon } from './GameIcons';
import { Minimap } from './Minimap';
import { countCollectedRelics, formatTimeMMSS } from '../game/rules';
import type { EscapeGameState, MazeLayout } from '../game/types';
import type { VirtualInputState } from '../game/MazeEngine';

interface GameHudProps {
  layout: MazeLayout;
  state: EscapeGameState;
  playerPos: { x: number; z: number; yaw: number };
  muted: boolean;
  pointerLocked: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenClues: () => void;
  onInteractClick: () => void;
  onRequestPointerLock: () => void;
  onVirtualInput: (input: Partial<VirtualInputState>) => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  layout,
  state,
  playerPos,
  muted,
  pointerLocked,
  onToggleMute,
  onPause,
  onOpenClues,
  onInteractClick,
  onRequestPointerLock,
  onVirtualInput,
}) => {
  const relicCount = countCollectedRelics(state.relics);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Top-Left World-Matched Relic Sockets & Progress */}
      <div className="absolute top-4 left-4 flex flex-col gap-2">
        <div className="stone-panel rounded-md px-3.5 py-2.5 flex items-center gap-4">
          <div className="flex items-center gap-2" aria-label={`封印圣物 ${relicCount}/3`}>
            <div title="日轮铜钥" className="flex flex-col items-center">
              <SunKeyIcon active={state.relics.sun_key} className="w-8 h-8" />
            </div>
            <div title="月纹银钥" className="flex flex-col items-center">
              <MoonKeyIcon active={state.relics.moon_key} className="w-8 h-8" />
            </div>
            <div title="星辰晶石" className="flex flex-col items-center">
              <StarCrystalIcon active={state.relics.star_crystal} className="w-8 h-8" />
            </div>
          </div>

          <div className="h-8 w-px bg-[#4a3b2c]" aria-hidden="true" />

          <div className="flex flex-col">
            <span className="text-[11px] text-[#baa688] tracking-wide">
              圣物 {relicCount}/3 · 死胡同 {state.visitedDeadEnds.length}/{layout.deadEnds.length}
            </span>
            <div className="flex items-baseline gap-2.5 mt-0.5">
              <span
                className="font-mono-num text-xl font-semibold text-[#f7ebd4] leading-none"
                data-testid="hud-timer"
              >
                {formatTimeMMSS(state.elapsedSeconds)}
              </span>
              <span className="text-[11px] text-[#d5a962]">
                奇物 {state.curiosFound}/{state.totalCurios}
              </span>
            </div>
          </div>
        </div>

        {/* Compact Active Objective Line */}
        <div className="px-1 text-xs text-[#e8d8bc] hud-text-shadow">
          {state.exitUnlocked
            ? '石穹大门已开启 · 穿过大门步入日光庭院逃脱'
            : relicCount === 3
              ? '已集齐全部圣物 · 前往石穹封印大门解锁出口'
              : '探索迷宫各处死胡同，搜寻 3 枚封印圣物与密码线索'}
        </div>
      </div>

      {/* Top-Right Compact Utility Controls */}
      <div className="absolute top-4 right-4 flex items-center gap-2 pointer-events-auto">
        {!pointerLocked && (
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRequestPointerLock();
            }}
            className="hidden md:flex items-center gap-1.5 stone-button rounded px-3 h-10 text-xs font-medium cursor-pointer whitespace-nowrap"
            aria-label="锁定鼠标环顾视角"
          >
            <Compass className="w-4 h-4 text-[#e7b462]" />
            <span>锁定视角</span>
          </button>
        )}

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenClues();
          }}
          className="stone-button rounded px-3 h-10 flex items-center gap-1.5 text-xs font-medium cursor-pointer whitespace-nowrap"
          aria-label="打开线索笔记"
        >
          <BookOpen className="w-4 h-4 text-[#e7b462]" />
          <span>线索</span>
          {state.clues.length > 0 && (
            <span className="font-mono-num text-[#f4c675]">({state.clues.length})</span>
          )}
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="stone-button rounded w-10 h-10 flex items-center justify-center cursor-pointer"
          aria-label={muted ? '取消静音' : '静音'}
        >
          {muted ? (
            <VolumeX className="w-4 h-4 text-[#b39d82]" />
          ) : (
            <Volume2 className="w-4 h-4 text-[#e7b462]" />
          )}
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          className="stone-button rounded w-10 h-10 flex items-center justify-center cursor-pointer"
          aria-label="暂停游戏"
        >
          <Pause className="w-4 h-4 text-[#f0dec0]" />
        </button>
      </div>

      {/* Top-Center Discovery Toast */}
      {state.toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="absolute top-20 left-1/2 -translate-x-1/2 stone-panel rounded px-5 py-2.5 text-sm text-[#fae9c8] font-medium tracking-wide max-w-[90vw] text-center"
        >
          {state.toastMessage}
        </div>
      )}

      {/* Exact Center Crosshair & Proximity Interaction Prompt */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none">
        <div
          className={`rounded-full transition-transform duration-150 ${
            state.activePrompt
              ? 'w-3.5 h-3.5 border-2 border-[#f7ca76] bg-[#f7ca76]/30 scale-110'
              : 'w-2 h-2 border border-[#f5e7cb]/85 bg-[#120d08]/40'
          }`}
        />
      </div>

      {state.activePrompt && !state.cipherModalOpen && !state.activeInspection && (
        <div className="fixed left-1/2 top-[56%] -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onInteractClick();
            }}
            data-testid="interact-prompt"
            className="stone-panel rounded px-4 py-2 flex items-center gap-2.5 text-sm text-[#faeccd] hover:border-[#f0c27b] cursor-pointer whitespace-nowrap"
          >
            <span className="font-mono-num text-xs font-bold px-1.5 py-0.5 rounded bg-[#c88b3a] text-[#171009]">
              E
            </span>
            <span className="font-medium">{state.activePrompt.actionLabel}</span>
          </button>
        </div>
      )}

      {/* Bottom-Left Fog-of-War Explorer Minimap */}
      <div className="absolute bottom-4 left-4 hidden sm:block">
        <Minimap
          layout={layout}
          playerX={playerPos.x}
          playerZ={playerPos.z}
          playerYaw={playerPos.yaw}
          discoveredCells={state.discoveredCells}
          visitedDeadEnds={state.visitedDeadEnds}
          hasCompass={state.hasCompass}
          exitUnlocked={state.exitUnlocked}
        />
      </div>

      {/* Compact Mobile Touch Controls (shown only on narrow viewports) */}
      <div className="absolute bottom-4 inset-x-4 flex sm:hidden items-end justify-between pointer-events-auto">
        <div className="grid grid-cols-3 gap-1.5">
          <div />
          <button
            type="button"
            aria-label="前进"
            onPointerDown={() => onVirtualInput({ forward: 1 })}
            onPointerUp={() => onVirtualInput({ forward: 0 })}
            onPointerLeave={() => onVirtualInput({ forward: 0 })}
            className="stone-button w-11 h-11 rounded text-sm font-bold"
          >
            ↑
          </button>
          <div />
          <button
            type="button"
            aria-label="左转"
            onPointerDown={() => onVirtualInput({ turn: 1 })}
            onPointerUp={() => onVirtualInput({ turn: 0 })}
            onPointerLeave={() => onVirtualInput({ turn: 0 })}
            className="stone-button w-11 h-11 rounded text-sm font-bold"
          >
            ↺
          </button>
          <button
            type="button"
            aria-label="后退"
            onPointerDown={() => onVirtualInput({ forward: -1 })}
            onPointerUp={() => onVirtualInput({ forward: 0 })}
            onPointerLeave={() => onVirtualInput({ forward: 0 })}
            className="stone-button w-11 h-11 rounded text-sm font-bold"
          >
            ↓
          </button>
          <button
            type="button"
            aria-label="右转"
            onPointerDown={() => onVirtualInput({ turn: -1 })}
            onPointerUp={() => onVirtualInput({ turn: 0 })}
            onPointerLeave={() => onVirtualInput({ turn: 0 })}
            className="stone-button w-11 h-11 rounded text-sm font-bold"
          >
            ↻
          </button>
        </div>

        <button
          type="button"
          onClick={onInteractClick}
          disabled={!state.activePrompt}
          className={`px-5 h-12 rounded font-bold text-sm ${
            state.activePrompt
              ? 'bronze-button'
              : 'stone-button opacity-45'
          }`}
        >
          {state.activePrompt ? '调查' : '探索中'}
        </button>
      </div>
    </div>
  );
};
