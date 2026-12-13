import { CELL_SIZE, cellKey } from './mazeGenerator';
import type { InteractableItem, MazeLayout, WallBox } from './types';

export const PLAYER_RADIUS = 0.42;

/**
 * Resolves 2D circle-vs-AABB collisions against all active maze walls.
 * Runs multiple passes so sliding smoothly along corners never clips or tunnels.
 */
export function resolvePlayerMovement(
  currentX: number,
  currentZ: number,
  desiredX: number,
  desiredZ: number,
  walls: WallBox[],
  exitUnlocked: boolean,
  radius = PLAYER_RADIUS,
): { x: number; z: number; collided: boolean } {
  // Sub-step long deltas defensively so high speeds never tunnel
  const dx = desiredX - currentX;
  const dz = desiredZ - currentZ;
  const dist = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(dist / (radius * 0.5)));

  let x = currentX;
  let z = currentZ;
  let collided = false;

  for (let s = 1; s <= steps; s++) {
    x += dx / steps;
    z += dz / steps;

    for (let iter = 0; iter < 3; iter++) {
      for (let i = 0; i < walls.length; i++) {
        const w = walls[i];
        if (exitUnlocked && w.isExitDoor) continue;

        const closestX = Math.max(w.minX, Math.min(x, w.maxX));
        const closestZ = Math.max(w.minZ, Math.min(z, w.maxZ));

        const ox = x - closestX;
        const oz = z - closestZ;
        const distSq = ox * ox + oz * oz;

        if (distSq < radius * radius) {
          collided = true;
          if (distSq > 1e-8) {
            const d = Math.sqrt(distSq);
            const overlap = radius - d;
            x += (ox / d) * overlap;
            z += (oz / d) * overlap;
          } else {
            // Center is inside box; push out along minimum penetration axis
            const pushLeft = x - w.minX;
            const pushRight = w.maxX - x;
            const pushTop = z - w.minZ;
            const pushBottom = w.maxZ - z;
            const minPush = Math.min(pushLeft, pushRight, pushTop, pushBottom);
            if (minPush === pushLeft) x = w.minX - radius;
            else if (minPush === pushRight) x = w.maxX + radius;
            else if (minPush === pushTop) z = w.minZ - radius;
            else z = w.maxZ + radius;
          }
        }
      }
    }
  }

  return { x, z, collided };
}

export function worldToCell(
  worldX: number,
  worldZ: number,
  cols: number,
  rows: number,
  cellSize = CELL_SIZE,
): { cx: number; cz: number } | null {
  const cx = Math.floor(worldX / cellSize);
  const cz = Math.floor(worldZ / cellSize);
  if (cx < 0 || cx >= cols || cz < 0 || cz >= rows) return null;
  return { cx, cz };
}

/**
 * Returns newly discovered cell keys within line-of-sight neighborhood of the player's current cell.
 */
export function getVisibleCellsFromPosition(
  layout: MazeLayout,
  worldX: number,
  worldZ: number,
): string[] {
  const cellCoords = worldToCell(worldX, worldZ, layout.cols, layout.rows, layout.cellSize);
  if (!cellCoords) return [];

  const found = new Set<string>();
  const { cx, cz } = cellCoords;
  found.add(cellKey(cx, cz));

  const cell = layout.cells[cz][cx];
  const dirs: Array<{ dir: 'n' | 's' | 'e' | 'w'; dx: number; dz: number }> = [
    { dir: 'n', dx: 0, dz: -1 },
    { dir: 's', dx: 0, dz: 1 },
    { dir: 'e', dx: 1, dz: 0 },
    { dir: 'w', dx: -1, dz: 0 },
  ];

  // Reveal straight down open sightlines up to 2 cells away
  for (const { dir, dx, dz } of dirs) {
    let curX = cx;
    let curZ = cz;
    for (let step = 0; step < 2; step++) {
      if (layout.cells[curZ][curX].walls[dir]) break;
      curX += dx;
      curZ += dz;
      if (curX < 0 || curX >= layout.cols || curZ < 0 || curZ >= layout.rows) break;
      found.add(cellKey(curX, curZ));
    }
  }

  void cell;
  return Array.from(found);
}

/**
 * Finds the best interactable item within player reach and forward view cone.
 */
export function findTargetedInteractable(
  playerX: number,
  playerZ: number,
  yaw: number,
  interactables: InteractableItem[],
  collectedIds: Set<string>,
  exitUnlocked: boolean,
  maxReach = 3.5,
): InteractableItem | null {
  const fwdX = -Math.sin(yaw);
  const fwdZ = -Math.cos(yaw);

  let bestItem: InteractableItem | null = null;
  let bestScore = -Infinity;

  for (const item of interactables) {
    if (collectedIds.has(item.id)) continue;
    if (item.kind === 'exit_gate' && exitUnlocked) continue;

    const dx = item.worldX - playerX;
    const dz = item.worldZ - playerZ;
    const dist = Math.hypot(dx, dz);
    const effectiveReach = maxReach + item.radius * 0.45;
    if (dist > effectiveReach || dist < 0.05) continue;

    const dot = (dx * fwdX + dz * fwdZ) / dist;
    // Allow generous cone when close so interaction feels responsive and effortless
    const minDot = dist < 1.8 ? 0.35 : 0.62;
    if (dot < minDot) continue;

    const score = dot * 2.5 - dist * 0.45;
    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }

  return bestItem;
}

export function isPlayerInEscapeZone(
  playerX: number,
  playerZ: number,
  layout: MazeLayout,
  exitUnlocked: boolean,
): boolean {
  if (!exitUnlocked) return false;
  const dist = Math.hypot(playerX - layout.exit.escapeZoneX, playerZ - layout.exit.escapeZoneZ);
  return dist < 2.25;
}
