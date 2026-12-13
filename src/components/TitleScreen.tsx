import React from 'react';
import { LabyrinthCrestSvg } from './GameIcons';
import type { MazeDifficulty } from '../game/types';

interface TitleScreenProps {
  difficulty: MazeDifficulty;
  onSelectDifficulty: (d: MazeDifficulty) => void;
  onStart: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  difficulty,
  onSelectDifficulty,
  onStart,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Left-third negative-space warm vignette scrim leaving right 60% live 3D labyrinth open */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(16, 12, 9, 0.90) 0%, rgba(16, 12, 9, 0.72) 34%, rgba(16, 12, 9, 0.24) 60%, rgba(16, 12, 9, 0.08) 100%)',
        }}
      />

      {/* Main Asymmetric Left Lockup */}
      <main className="relative z-10 flex-1 flex items-center px-8 md:px-16 max-w-[600px]">
        <div className="pointer-events-auto flex flex-col items-start gap-6">
          <div className="flex items-center gap-4">
            <LabyrinthCrestSvg className="w-16 h-16 shrink-0" />
            <div>
              <h1 className="font-display text-4xl md:text-5xl font-bold tracking-wider text-[#f7ebd4] hud-text-shadow leading-tight">
                石穹迷境
              </h1>
              <p className="text-sm md:text-base text-[#d5be98] tracking-widest mt-1 hud-text-shadow">
                3D 立体迷宫密室逃脱
              </p>
            </div>
          </div>

          <p className="text-sm md:text-[15px] text-[#e1d1b7] leading-relaxed max-w-md hud-text-shadow">
            仰望暮色苍穹，穿行古石高墙。迷宫每一处死胡同都藏有奇物、密码卷轴与机关宝箱——集齐日轮、月纹、星辰三枚圣印，启开石穹大门走出迷宫。
          </p>

          {/* Maze Scale Segmented Selector */}
          <div className="flex items-center gap-2" role="group" aria-label="迷宫规模选择">
            <button
              type="button"
              onClick={() => onSelectDifficulty('standard')}
              className={`px-4 py-2 text-sm rounded font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                difficulty === 'standard'
                  ? 'bg-[#c88b3a] text-[#171009] border border-[#f2c882]'
                  : 'stone-button text-[#dac9ae]'
              }`}
            >
              标准迷宫 (7×7)
            </button>
            <button
              type="button"
              onClick={() => onSelectDifficulty('deep')}
              className={`px-4 py-2 text-sm rounded font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                difficulty === 'deep'
                  ? 'bg-[#c88b3a] text-[#171009] border border-[#f2c882]'
                  : 'stone-button text-[#dac9ae]'
              }`}
            >
              深层迷宫 (9×9)
            </button>
          </div>

          {/* Primary Start Action */}
          <div className="pt-1">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="bronze-button px-9 py-3.5 rounded text-base font-bold tracking-widest cursor-pointer whitespace-nowrap"
            >
              开始探索
            </button>
          </div>
        </div>
      </main>

      {/* Flat borderless bottom control hint line */}
      <footer className="relative z-10 px-8 md:px-16 pb-6 text-xs md:text-sm text-[#cfc0a6] tracking-wide hud-text-shadow">
        WASD 移动 · 方向键或鼠标拖动 环顾四周 · E 或左键 调查与拾取 · P 暂停
      </footer>
    </div>
  );
};
