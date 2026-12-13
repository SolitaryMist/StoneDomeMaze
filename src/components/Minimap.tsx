import React, { useMemo } from 'react';
import { cellKey } from '../game/mazeGenerator';
import type { MazeLayout } from '../game/types';

interface MinimapProps {
  layout: MazeLayout;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  discoveredCells: string[];
  visitedDeadEnds: string[];
  hasCompass: boolean;
  exitUnlocked: boolean;
}

function yawToChineseHeading(yaw: number): string {
  // yaw = 0 faces North (-Z), +PI/2 faces West (-X), -PI/2 faces East (+X), PI faces South (+Z)
  const norm = (((-yaw * 180) / Math.PI) % 360 + 360) % 360;
  if (norm >= 337.5 || norm < 22.5) return '正北 N';
  if (norm < 67.5) return '东北 NE';
  if (norm < 112.5) return '正东 E';
  if (norm < 157.5) return '东南 SE';
  if (norm < 202.5) return '正南 S';
  if (norm < 247.5) return '西南 SW';
  if (norm < 292.5) return '正西 W';
  return '西北 NW';
}

export const Minimap: React.FC<MinimapProps> = ({
  layout,
  playerX,
  playerZ,
  playerYaw,
  discoveredCells,
  visitedDeadEnds,
  hasCompass,
  exitUnlocked,
}) => {
  const discoveredSet = useMemo(() => new Set(discoveredCells), [discoveredCells]);
  const visitedDeadSet = useMemo(() => new Set(visitedDeadEnds), [visitedDeadEnds]);

  const size = 148;
  const pad = 10;
  const inner = size - pad * 2;
  const cellPx = inner / Math.max(layout.cols, layout.rows);
  const offsetX = pad + (inner - layout.cols * cellPx) / 2;
  const offsetZ = pad + (inner - layout.rows * cellPx) / 2;

  const px = offsetX + (playerX / layout.cellSize) * cellPx;
  const pz = offsetZ + (playerZ / layout.cellSize) * cellPx;
  const deg = (-playerYaw * 180) / Math.PI;

  const exitCellKey = cellKey(layout.exit.cx, layout.exit.cz);
  const showExitPin = hasCompass || discoveredSet.has(exitCellKey) || exitUnlocked;

  return (
    <div className="stone-panel rounded-md p-2.5 w-[170px] pointer-events-none">
      <div className="flex items-center justify-between text-[11px] text-[#cbb899] mb-1.5 px-0.5">
        <span className="font-medium tracking-wide">探索石图</span>
        <span className="font-mono-num text-[#ecc173]">{yawToChineseHeading(playerYaw)}</span>
      </div>

      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="block rounded bg-[#110d0a] border border-[#3a2f24]"
        aria-label="迷宫探索地图"
      >
        {/* Discovered corridor cells */}
        {layout.cells.map((row) =>
          row.map((cell) => {
            const key = cellKey(cell.cx, cell.cz);
            const seen = discoveredSet.has(key);
            if (!seen) return null;

            const x = offsetX + cell.cx * cellPx;
            const y = offsetZ + cell.cz * cellPx;

            return (
              <g key={key}>
                <rect
                  x={x + 0.5}
                  y={y + 0.5}
                  width={cellPx - 1}
                  height={cellPx - 1}
                  fill={cell.isDeadEnd ? '#33261b' : '#251e18'}
                />
                {cell.walls.n && (
                  <line x1={x} y1={y} x2={x + cellPx} y2={y} stroke="#b69362" strokeWidth="1.6" />
                )}
                {cell.walls.s && (
                  <line
                    x1={x}
                    y1={y + cellPx}
                    x2={x + cellPx}
                    y2={y + cellPx}
                    stroke="#b69362"
                    strokeWidth="1.6"
                  />
                )}
                {cell.walls.w && (
                  <line x1={x} y1={y} x2={x} y2={y + cellPx} stroke="#b69362" strokeWidth="1.6" />
                )}
                {cell.walls.e && (
                  <line
                    x1={x + cellPx}
                    y1={y}
                    x2={x + cellPx}
                    y2={y + cellPx}
                    stroke="#b69362"
                    strokeWidth="1.6"
                  />
                )}
              </g>
            );
          }),
        )}

        {/* Dead-end markers (visible once discovered, or hinted via Astral Compass) */}
        {layout.deadEnds.map((room) => {
          const seen = discoveredSet.has(cellKey(room.cx, room.cz));
          if (!seen && !hasCompass) return null;
          const visited = visitedDeadSet.has(room.id);
          const rx = offsetX + (room.cx + 0.5) * cellPx;
          const ry = offsetZ + (room.cz + 0.5) * cellPx;
          return (
            <circle
              key={room.id}
              cx={rx}
              cy={ry}
              r={visited ? 2.4 : 3.1}
              fill={visited ? '#756654' : '#e7ab4a'}
              stroke="#140f0b"
              strokeWidth="0.9"
            />
          );
        })}

        {/* Exit gate marker */}
        {showExitPin && (
          <g
            transform={`translate(${offsetX + (layout.exit.cx + 0.5) * cellPx}, ${offsetZ + (layout.exit.cz + 0.5) * cellPx})`}
          >
            <rect
              x="-4"
              y="-4"
              width="8"
              height="8"
              transform="rotate(45)"
              fill={exitUnlocked ? '#5ee8a2' : '#57d4f5'}
              stroke="#120e0a"
              strokeWidth="1.2"
            />
          </g>
        )}

        {/* Player directional arrow */}
        <g transform={`translate(${px}, ${pz}) rotate(${deg})`}>
          <polygon points="0,-6 4.2,4.5 0,2.2 -4.2,4.5" fill="#fff2d2" stroke="#1a120a" strokeWidth="1" />
        </g>
      </svg>

      <div className="flex items-center justify-between text-[10px] text-[#9c8b73] mt-1.5 px-0.5">
        <span>{hasCompass ? '罗盘已校准' : '探索自动绘制'}</span>
        <span>{exitUnlocked ? '大门已开' : '寻找三印'}</span>
      </div>
    </div>
  );
};
