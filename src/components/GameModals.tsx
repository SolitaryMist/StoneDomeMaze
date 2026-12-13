import React, { useState } from 'react';
import { formatTimeMMSS } from '../game/rules';
import type { ClueEntry, VictorySnapshot } from '../game/types';

interface CipherModalProps {
  discoveredCode: [number, number, number] | null;
  onDialClick: () => void;
  onSubmit: (digits: [number, number, number]) => boolean;
  onClose: () => void;
}

export const CipherChestModal: React.FC<CipherModalProps> = ({
  discoveredCode,
  onDialClick,
  onSubmit,
  onClose,
}) => {
  const [digits, setDigits] = useState<[number, number, number]>([1, 1, 1]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const stepDigit = (idx: 0 | 1 | 2, delta: number) => {
    onDialClick();
    setErrorMsg(null);
    setDigits((prev) => {
      const next: [number, number, number] = [...prev] as [number, number, number];
      next[idx] = ((next[idx] - 1 + delta + 9) % 9) + 1;
      return next;
    });
  };

  const handleConfirm = () => {
    const ok = onSubmit(digits);
    if (!ok) {
      setErrorMsg('石轮纹路未能咬合，密码不正确。请检查观星书斋死胡同的羊皮卷线索。');
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="铁箍密码宝箱"
    >
      <div className="stone-panel rounded-lg p-6 w-full max-w-md flex flex-col gap-5">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#f7ebd4]">铁箍密码宝箱</h2>
          <p className="text-sm text-[#cbb899] mt-1">
            拨动三枚古石数字轮，解锁藏在箱中的「月纹银钥」。
          </p>
        </div>

        {/* 3 Rotating Stone Dials */}
        <div className="grid grid-cols-3 gap-4 py-2">
          {([0, 1, 2] as const).map((idx) => (
            <div
              key={idx}
              className="flex flex-col items-center gap-2 bg-[#17120d] border border-[#4a3a2a] rounded-md py-3"
            >
              <button
                type="button"
                onClick={() => stepDigit(idx, 1)}
                aria-label={`第 ${idx + 1} 位加一`}
                className="stone-button w-10 h-9 rounded text-sm font-bold cursor-pointer"
              >
                ▲
              </button>
              <span
                className="font-mono-num text-3xl font-bold text-[#f4c675] py-1"
                data-testid={`cipher-digit-${idx}`}
              >
                {digits[idx]}
              </span>
              <button
                type="button"
                onClick={() => stepDigit(idx, -1)}
                aria-label={`第 ${idx + 1} 位减一`}
                className="stone-button w-10 h-9 rounded text-sm font-bold cursor-pointer"
              >
                ▼
              </button>
            </div>
          ))}
        </div>

        {discoveredCode ? (
          <div className="text-xs text-[#e8c682] bg-[#241b12] border border-[#5a452b] rounded px-3.5 py-2.5 flex items-center justify-between">
            <span>已抄录羊皮卷密码：</span>
            <span className="font-mono-num text-sm font-bold tracking-widest">
              {discoveredCode.join(' - ')}
            </span>
          </div>
        ) : (
          <div className="text-xs text-[#b8a58b]">
            尚未找到密码线索？去迷宫的「观星书斋」死胡同桌案上翻找羊皮卷。
          </div>
        )}

        {errorMsg && (
          <div role="alert" className="text-xs text-[#f29b8a] font-medium">
            {errorMsg}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="stone-button px-4 py-2.5 rounded text-sm font-medium cursor-pointer"
          >
            暂离宝箱
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="bronze-button px-6 py-2.5 rounded text-sm font-bold cursor-pointer"
          >
            确认解锁
          </button>
        </div>
      </div>
    </div>
  );
};

interface InspectionModalProps {
  title: string;
  body: string;
  highlight?: string;
  onClose: () => void;
}

export const InspectionModal: React.FC<InspectionModalProps> = ({
  title,
  body,
  highlight,
  onClose,
}) => (
  <div
    className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4"
    role="dialog"
    aria-modal="true"
    aria-label={title}
  >
    <div className="stone-panel rounded-lg p-6 w-full max-w-md flex flex-col gap-4">
      <h2 className="font-display text-2xl font-bold text-[#f7ebd4]">{title}</h2>
      <p className="text-sm leading-relaxed text-[#e3d3b8]">{body}</p>
      {highlight && (
        <div className="bg-[#261c12] border border-[#725734] rounded px-4 py-3 font-mono-num text-base font-bold text-[#f6ca78] text-center tracking-widest">
          {highlight}
        </div>
      )}
      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={onClose}
          className="bronze-button px-6 py-2 rounded text-sm font-bold cursor-pointer"
        >
          收好线索
        </button>
      </div>
    </div>
  </div>
);

interface ClueNotebookModalProps {
  clues: ClueEntry[];
  onClose: () => void;
}

export const ClueNotebookModal: React.FC<ClueNotebookModalProps> = ({ clues, onClose }) => (
  <div
    className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4"
    role="dialog"
    aria-modal="true"
    aria-label="密室线索笔记"
  >
    <div className="stone-panel rounded-lg p-6 w-full max-w-lg flex flex-col gap-4 max-h-[80vh]">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-2xl font-bold text-[#f7ebd4]">探索线索笔记</h2>
        <span className="text-xs text-[#bba88a] font-mono-num">共 {clues.length} 条</span>
      </div>

      <div className="overflow-y-auto flex flex-col gap-3 pr-1">
        {clues.length === 0 ? (
          <p className="text-sm text-[#b9a68b] py-6 text-center">
            尚未收集到线索。探索迷宫死胡同里的桌案、羊皮卷、木箱与石壁刻痕即可记录线索。
          </p>
        ) : (
          clues.map((c) => (
            <div key={c.id} className="bg-[#18130e] border border-[#433526] rounded p-3.5">
              <div className="text-sm font-semibold text-[#f1c473]">{c.title}</div>
              <p className="text-xs text-[#dfd0b8] leading-relaxed mt-1">{c.body}</p>
              {c.highlight && (
                <div className="mt-2 font-mono-num text-xs font-bold text-[#f7d288]">
                  {c.highlight}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={onClose}
          className="bronze-button px-6 py-2 rounded text-sm font-bold cursor-pointer"
        >
          返回迷宫
        </button>
      </div>
    </div>
  </div>
);

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onBackToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onBackToTitle,
}) => (
  <div
    className="fixed inset-0 z-30 flex items-center justify-center bg-black/68 p-4"
    role="dialog"
    aria-modal="true"
    aria-label="游戏暂停"
  >
    <div className="stone-panel rounded-lg p-7 w-full max-w-sm flex flex-col gap-5 text-center">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#f7ebd4]">探索已暂停</h2>
        <p className="text-xs text-[#baa688] mt-1">
          按 P 键或点击下方按钮继续在石穹迷宫中探索
        </p>
      </div>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="bronze-button w-full py-3 rounded text-sm font-bold cursor-pointer"
        >
          继续探索
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="stone-button w-full py-2.5 rounded text-sm font-medium cursor-pointer"
        >
          重新开始本局
        </button>
        <button
          type="button"
          onClick={onBackToTitle}
          className="stone-button w-full py-2.5 rounded text-sm font-medium cursor-pointer"
        >
          返回标题界面
        </button>
      </div>
    </div>
  </div>
);

interface VictoryModalProps {
  snapshot: VictorySnapshot;
  onReplaySame: () => void;
  onNewMaze: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  snapshot,
  onReplaySame,
  onNewMaze,
}) => (
  <div
    className="fixed inset-0 z-30 flex items-center justify-center bg-black/68 p-4"
    role="dialog"
    aria-modal="true"
    aria-label="成功逃出迷宫"
  >
    <div className="stone-panel rounded-lg p-7 w-full max-w-md flex flex-col gap-6 text-center">
      <div>
        <div className="text-xs tracking-widest text-[#e6b35e] font-medium">逃脱成功</div>
        <h2 className="font-display text-3xl font-bold text-[#faf0dc] mt-1">
          走出石穹迷境
        </h2>
        <p className="text-sm text-[#ccb899] mt-2">
          你解开了死胡同中的秘密，集齐三枚古印并步出迷宫庭院。
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="bg-[#17120d] border border-[#443627] rounded p-3">
          <div className="text-[11px] text-[#a9967a]">逃脱用时</div>
          <div className="font-mono-num text-xl font-bold text-[#f7ca76] mt-1">
            {formatTimeMMSS(snapshot.elapsedSeconds)}
          </div>
        </div>
        <div className="bg-[#17120d] border border-[#443627] rounded p-3">
          <div className="text-[11px] text-[#a9967a]">探明死胡同</div>
          <div className="font-mono-num text-xl font-bold text-[#f7ebd4] mt-1">
            {snapshot.deadEndsVisited}/{snapshot.totalDeadEnds}
          </div>
        </div>
        <div className="bg-[#17120d] border border-[#443627] rounded p-3">
          <div className="text-[11px] text-[#a9967a]">奇物收藏</div>
          <div className="font-mono-num text-xl font-bold text-[#74e2b0] mt-1">
            {snapshot.curiosFound}/{snapshot.totalCurios}
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <button
          type="button"
          data-start="true"
          onClick={onNewMaze}
          className="bronze-button flex-1 py-3 rounded text-sm font-bold cursor-pointer"
        >
          探索全新迷宫
        </button>
        <button
          type="button"
          onClick={onReplaySame}
          className="stone-button flex-1 py-3 rounded text-sm font-medium cursor-pointer"
        >
          重玩当前迷宫
        </button>
      </div>
    </div>
  </div>
);
