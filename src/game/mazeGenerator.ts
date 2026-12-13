import type {
  DeadEndRoom,
  DeadEndTheme,
  Direction,
  InteractableItem,
  MazeCell,
  MazeDifficulty,
  MazeLayout,
  WallBox,
} from './types';

export const CELL_SIZE = 4.8;
export const WALL_HEIGHT = 4.4;
export const WALL_THICKNESS = 0.64;

const DIR_DELTA: Record<Direction, { dx: number; dz: number; opp: Direction; yaw: number }> = {
  n: { dx: 0, dz: -1, opp: 's', yaw: 0 },
  s: { dx: 0, dz: 1, opp: 'n', yaw: Math.PI },
  e: { dx: 1, dz: 0, opp: 'w', yaw: -Math.PI / 2 },
  w: { dx: -1, dz: 0, opp: 'e', yaw: Math.PI / 2 },
};

const ALL_DIRS: Direction[] = ['n', 's', 'e', 'w'];

/** Deterministic Mulberry32 PRNG */
export function createRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function cellKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

export function cellToWorld(cx: number, cz: number, cellSize = CELL_SIZE): { x: number; z: number } {
  return {
    x: (cx + 0.5) * cellSize,
    z: (cz + 0.5) * cellSize,
  };
}

export function directionToChineseQuadrant(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
): string {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const ns = dz < -1 ? '北' : dz > 1 ? '南' : '';
  const ew = dx > 1 ? '东' : dx < -1 ? '西' : '';
  if (ew && ns) return `${ew}${ns}方`;
  if (ns) return `正${ns}方`;
  if (ew) return `正${ew}方`;
  return '近处';
}

function buildSpanningTree(cols: number, rows: number, rng: () => number): MazeCell[][] {
  const cells: MazeCell[][] = [];
  for (let cz = 0; cz < rows; cz++) {
    const row: MazeCell[] = [];
    for (let cx = 0; cx < cols; cx++) {
      row.push({
        cx,
        cz,
        walls: { n: true, s: true, e: true, w: true },
        distanceFromSpawn: -1,
        isDeadEnd: false,
        openDirections: [],
      });
    }
    cells.push(row);
  }

  const visited = new Set<string>();
  const startCx = Math.floor(cols / 2);
  const startCz = rows - 1;
  const frontier: Array<{ cx: number; cz: number }> = [{ cx: startCx, cz: startCz }];
  visited.add(cellKey(startCx, startCz));

  // Growing-tree hybrid (70% newest DFS, 30% random frontier) creates rich branching dead ends
  while (frontier.length > 0) {
    const pickIdx =
      rng() < 0.72 ? frontier.length - 1 : Math.floor(rng() * frontier.length);
    const current = frontier[pickIdx];

    const unvisitedDirs = ALL_DIRS.filter((dir) => {
      const nx = current.cx + DIR_DELTA[dir].dx;
      const nz = current.cz + DIR_DELTA[dir].dz;
      return nx >= 0 && nx < cols && nz >= 0 && nz < rows && !visited.has(cellKey(nx, nz));
    });

    if (unvisitedDirs.length === 0) {
      frontier.splice(pickIdx, 1);
      continue;
    }

    const dir = unvisitedDirs[Math.floor(rng() * unvisitedDirs.length)];
    const { dx, dz, opp } = DIR_DELTA[dir];
    const nx = current.cx + dx;
    const nz = current.cz + dz;

    cells[current.cz][current.cx].walls[dir] = false;
    cells[nz][nx].walls[opp] = false;

    visited.add(cellKey(nx, nz));
    frontier.push({ cx: nx, cz: nz });
  }

  // Compute openDirections & dead-end flags
  for (let cz = 0; cz < rows; cz++) {
    for (let cx = 0; cx < cols; cx++) {
      const cell = cells[cz][cx];
      cell.openDirections = ALL_DIRS.filter((d) => !cell.walls[d]);
      cell.isDeadEnd = cell.openDirections.length === 1;
    }
  }

  return cells;
}

export function computeDistances(
  cells: MazeCell[][],
  startCx: number,
  startCz: number,
): Map<string, number> {
  const rows = cells.length;
  const cols = cells[0].length;
  const dist = new Map<string, number>();
  const queue: Array<{ cx: number; cz: number }> = [{ cx: startCx, cz: startCz }];
  dist.set(cellKey(startCx, startCz), 0);
  cells[startCz][startCx].distanceFromSpawn = 0;

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const curDist = dist.get(cellKey(cur.cx, cur.cz))!;
    const cell = cells[cur.cz][cur.cx];

    for (const dir of cell.openDirections) {
      const nx = cur.cx + DIR_DELTA[dir].dx;
      const nz = cur.cz + DIR_DELTA[dir].dz;
      if (nx < 0 || nx >= cols || nz < 0 || nz >= rows) continue;
      const key = cellKey(nx, nz);
      if (!dist.has(key)) {
        dist.set(key, curDist + 1);
        cells[nz][nx].distanceFromSpawn = curDist + 1;
        queue.push({ cx: nx, cz: nz });
      }
    }
  }

  return dist;
}

function getPerimeterOutwardDirs(cx: number, cz: number, cols: number, rows: number): Direction[] {
  const dirs: Direction[] = [];
  if (cz === 0) dirs.push('n');
  if (cz === rows - 1) dirs.push('s');
  if (cx === cols - 1) dirs.push('e');
  if (cx === 0) dirs.push('w');
  return dirs;
}

function computeStraightVistaLength(
  cells: MazeCell[][],
  startCx: number,
  startCz: number,
  dir: Direction,
): number {
  let len = 0;
  let cx = startCx;
  let cz = startCz;
  const rows = cells.length;
  const cols = cells[0].length;
  while (!cells[cz][cx].walls[dir]) {
    cx += DIR_DELTA[dir].dx;
    cz += DIR_DELTA[dir].dz;
    if (cx < 0 || cx >= cols || cz < 0 || cz >= rows) break;
    len++;
  }
  return len;
}

function buildWallBoxes(
  cells: MazeCell[][],
  exitCx: number,
  exitCz: number,
  exitOutwardDir: Direction,
): WallBox[] {
  const rows = cells.length;
  const cols = cells[0].length;
  const halfT = WALL_THICKNESS / 2;
  const walls: WallBox[] = [];

  // Horizontal walls (North edge of each cell + South boundary of last row)
  for (let cz = 0; cz <= rows; cz++) {
    for (let cx = 0; cx < cols; cx++) {
      const hasWall =
        cz === 0
          ? cells[0][cx].walls.n
          : cz === rows
            ? cells[rows - 1][cx].walls.s
            : cells[cz][cx].walls.n;

      const isExit =
        (cz === 0 && exitCz === 0 && exitCx === cx && exitOutwardDir === 'n') ||
        (cz === rows && exitCz === rows - 1 && exitCx === cx && exitOutwardDir === 's');

      if (!hasWall && !isExit) continue;

      const zCenter = cz * CELL_SIZE;
      const xStart = cx * CELL_SIZE - halfT;
      const xEnd = (cx + 1) * CELL_SIZE + halfT;

      if (isExit) {
        // Exit gate has thick stone jambs on both sides and a removable center door barrier
        const jambWidth = CELL_SIZE * 0.24;
        walls.push({
          id: `exit_jamb_l_${cx}_${cz}`,
          minX: cx * CELL_SIZE - halfT,
          maxX: cx * CELL_SIZE + jambWidth,
          minZ: zCenter - halfT,
          maxZ: zCenter + halfT,
        });
        walls.push({
          id: `exit_jamb_r_${cx}_${cz}`,
          minX: (cx + 1) * CELL_SIZE - jambWidth,
          maxX: (cx + 1) * CELL_SIZE + halfT,
          minZ: zCenter - halfT,
          maxZ: zCenter + halfT,
        });
        walls.push({
          id: `exit_door`,
          minX: cx * CELL_SIZE + jambWidth,
          maxX: (cx + 1) * CELL_SIZE - jambWidth,
          minZ: zCenter - halfT,
          maxZ: zCenter + halfT,
          isExitDoor: true,
        });
      } else {
        walls.push({
          id: `wh_${cx}_${cz}`,
          minX: xStart,
          maxX: xEnd,
          minZ: zCenter - halfT,
          maxZ: zCenter + halfT,
        });
      }
    }
  }

  // Vertical walls (West edge of each cell + East boundary of last col)
  for (let cz = 0; cz < rows; cz++) {
    for (let cx = 0; cx <= cols; cx++) {
      const hasWall =
        cx === 0
          ? cells[cz][0].walls.w
          : cx === cols
            ? cells[cz][cols - 1].walls.e
            : cells[cz][cx].walls.w;

      const isExit =
        (cx === 0 && exitCx === 0 && exitCz === cz && exitOutwardDir === 'w') ||
        (cx === cols && exitCx === cols - 1 && exitCz === cz && exitOutwardDir === 'e');

      if (!hasWall && !isExit) continue;

      const xCenter = cx * CELL_SIZE;
      const zStart = cz * CELL_SIZE - halfT;
      const zEnd = (cz + 1) * CELL_SIZE + halfT;

      if (isExit) {
        const jambWidth = CELL_SIZE * 0.24;
        walls.push({
          id: `exit_jamb_t_${cx}_${cz}`,
          minX: xCenter - halfT,
          maxX: xCenter + halfT,
          minZ: cz * CELL_SIZE - halfT,
          maxZ: cz * CELL_SIZE + jambWidth,
        });
        walls.push({
          id: `exit_jamb_b_${cx}_${cz}`,
          minX: xCenter - halfT,
          maxX: xCenter + halfT,
          minZ: (cz + 1) * CELL_SIZE - jambWidth,
          maxZ: (cz + 1) * CELL_SIZE + halfT,
        });
        walls.push({
          id: `exit_door`,
          minX: xCenter - halfT,
          maxX: xCenter + halfT,
          minZ: cz * CELL_SIZE + jambWidth,
          maxZ: (cz + 1) * CELL_SIZE - jambWidth,
          isExitDoor: true,
        });
      } else {
        walls.push({
          id: `wv_${cx}_${cz}`,
          minX: xCenter - halfT,
          maxX: xCenter + halfT,
          minZ: zStart,
          maxZ: zEnd,
        });
      }
    }
  }

  return walls;
}

const PRIMARY_THEMES: Array<{ theme: DeadEndTheme; name: string; subtitle: string }> = [
  { theme: 'altar', name: '日轮祭坛', subtitle: '古铜供台与陶罐杂物' },
  { theme: 'scholar', name: '观星书斋', subtitle: '散落古籍与星盘长案' },
  { theme: 'vault', name: '藏宝秘室', subtitle: '铁箍密码箱与橡木桶' },
  { theme: 'artisan', name: '工匠遗角', subtitle: '齿轮案台与古铜提灯' },
  { theme: 'apothecary', name: '药剂旧阁', subtitle: '彩釉药瓶与石壁刻痕' },
  { theme: 'well', name: '枯井幽庭', subtitle: '青石古井与苔藓长凳' },
];

export function generateMazeLayout(
  seed = 1,
  difficulty: MazeDifficulty = 'standard',
): MazeLayout {
  const cols = difficulty === 'deep' ? 9 : 7;
  const rows = difficulty === 'deep' ? 9 : 7;
  const spawnCx = Math.floor(cols / 2);
  const spawnCz = rows - 1;

  let chosenCells: MazeCell[][] | null = null;
  let chosenRng: (() => number) | null = null;
  let exitCell: MazeCell | null = null;
  let exitOutwardDir: Direction = 'n';
  let usableDeadEnds: MazeCell[] = [];

  for (let attempt = 0; attempt < 40; attempt++) {
    const rng = createRng(seed * 997 + attempt * 131 + (difficulty === 'deep' ? 5003 : 101));
    const cells = buildSpanningTree(cols, rows, rng);
    computeDistances(cells, spawnCx, spawnCz);

    const allCells = cells.flat();
    // Pick farthest perimeter dead-end (not spawn) as Exit Gate chamber
    const perimeterDeadEnds = allCells
      .filter(
        (c) =>
          c.isDeadEnd &&
          !(c.cx === spawnCx && c.cz === spawnCz) &&
          getPerimeterOutwardDirs(c.cx, c.cz, cols, rows).length > 0,
      )
      .sort((a, b) => b.distanceFromSpawn - a.distanceFromSpawn);

    const fallbackPerimeter = allCells
      .filter(
        (c) =>
          !(c.cx === spawnCx && c.cz === spawnCz) &&
          getPerimeterOutwardDirs(c.cx, c.cz, cols, rows).length > 0,
      )
      .sort((a, b) => b.distanceFromSpawn - a.distanceFromSpawn);

    const candidateExit = perimeterDeadEnds[0] ?? fallbackPerimeter[0];
    if (!candidateExit) continue;

    const otherDeadEnds = allCells
      .filter(
        (c) =>
          c.isDeadEnd &&
          !(c.cx === spawnCx && c.cz === spawnCz) &&
          !(c.cx === candidateExit.cx && c.cz === candidateExit.cz),
      )
      .sort((a, b) => a.distanceFromSpawn - b.distanceFromSpawn);

    if (otherDeadEnds.length >= 6) {
      chosenCells = cells;
      chosenRng = rng;
      exitCell = candidateExit;
      const outDirs = getPerimeterOutwardDirs(candidateExit.cx, candidateExit.cz, cols, rows);
      // Prefer outward direction opposite to its opening direction so you walk straight into the gate
      const opening = candidateExit.openDirections[0];
      const opp = opening ? DIR_DELTA[opening].opp : outDirs[0];
      exitOutwardDir = outDirs.includes(opp) ? opp : outDirs[0];
      usableDeadEnds = otherDeadEnds;
      break;
    }
  }

  if (!chosenCells || !chosenRng || !exitCell) {
    throw new Error('Failed to generate valid escape labyrinth layout');
  }

  const cells = chosenCells;
  const rng = chosenRng;

  // Determine spawn facing direction with longest unobstructed corridor vista
  const spawnCell = cells[spawnCz][spawnCx];
  const bestSpawnDir = [...spawnCell.openDirections].sort(
    (a, b) =>
      computeStraightVistaLength(cells, spawnCx, spawnCz, b) -
      computeStraightVistaLength(cells, spawnCx, spawnCz, a),
  )[0];
  const spawnWorld = cellToWorld(spawnCx, spawnCz);

  // Build cipher code (3 distinct non-zero digits 1..9)
  const digitsPool = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const cipherDigits: number[] = [];
  for (let i = 0; i < 3; i++) {
    const idx = Math.floor(rng() * digitsPool.length);
    cipherDigits.push(digitsPool.splice(idx, 1)[0]);
  }
  const cipherCode: [number, number, number] = [
    cipherDigits[0],
    cipherDigits[1],
    cipherDigits[2],
  ];
  const cipherString = cipherCode.join(' - ');

  // Build exit gate geometry coordinates
  const exitWorld = cellToWorld(exitCell.cx, exitCell.cz);
  const exitDelta = DIR_DELTA[exitOutwardDir];
  const gateWorldX = exitWorld.x + exitDelta.dx * (CELL_SIZE / 2);
  const gateWorldZ = exitWorld.z + exitDelta.dz * (CELL_SIZE / 2);
  const escapeZoneX = exitWorld.x + exitDelta.dx * (CELL_SIZE * 0.95);
  const escapeZoneZ = exitWorld.z + exitDelta.dz * (CELL_SIZE * 0.95);

  // Assign dead-end rooms & interactable items
  // Spread primary 6 themes evenly across near, mid, and far dead ends
  const deadEnds: DeadEndRoom[] = [];
  const interactables: InteractableItem[] = [];

  // Reorder usableDeadEnds so scholar & altar are reachable fairly early, vault & artisan mid-far
  const orderedDeadEnds = [...usableDeadEnds];
  // Put closest dead end as altar, second as scholar, middle as vault, etc.
  for (let i = 0; i < orderedDeadEnds.length; i++) {
    const cell = orderedDeadEnds[i];
    const world = cellToWorld(cell.cx, cell.cz);
    const openingDir = cell.openDirections[0] ?? 's';
    const roomId = `deadend_${i}`;

    if (i < PRIMARY_THEMES.length) {
      const meta = PRIMARY_THEMES[i];
      deadEnds.push({
        id: roomId,
        cx: cell.cx,
        cz: cell.cz,
        worldX: world.x,
        worldZ: world.z,
        openingDir,
        theme: meta.theme,
        name: meta.name,
        subtitle: meta.subtitle,
      });

      const backDir = DIR_DELTA[openingDir].opp;
      const bx = DIR_DELTA[backDir].dx;
      const bz = DIR_DELTA[backDir].dz;
      // Right vector relative to entering the dead end
      const rx = -bz;
      const rz = bx;

      if (meta.theme === 'altar') {
        interactables.push({
          id: 'relic_sun_key',
          kind: 'relic',
          relicId: 'sun_key',
          name: '日轮铜钥',
          actionLabel: '拾取日轮铜钥',
          description: '沉重的青铜日轮圣钥，门扉三印之一。',
          worldX: world.x + bx * 0.65,
          worldY: 1.35,
          worldZ: world.z + bz * 0.65,
          radius: 0.9,
          roomId,
          collected: false,
        });
        interactables.push({
          id: 'inspect_altar_crates',
          kind: 'inspect',
          name: '古陶与木箱堆',
          actionLabel: '翻找陶罐杂物',
          description: '箱盖内侧刻着一行字：“集齐日轮、月纹、星辰三印，方能启开石穹大门。”',
          worldX: world.x + rx * 1.15 + bx * 0.85,
          worldY: 0.75,
          worldZ: world.z + rz * 1.15 + bz * 0.85,
          radius: 0.95,
          roomId,
          collected: false,
          clueTitle: '木箱刻字',
          clueBody: '出口石门被三道古印封锁：日轮铜钥、月纹银钥、星辰晶石。每一枚圣物都藏在迷宫深处的死胡同中。',
        });
      } else if (meta.theme === 'scholar') {
        interactables.push({
          id: 'clue_cipher_scroll',
          kind: 'scroll',
          name: '密室羊皮卷',
          actionLabel: '阅读羊皮卷',
          description: `卷轴用朱砂记录了藏宝铁箱的三位石盘密码：${cipherString}`,
          worldX: world.x + bx * 0.72 - rx * 0.35,
          worldY: 1.05,
          worldZ: world.z + bz * 0.72 - rz * 0.35,
          radius: 0.85,
          roomId,
          collected: false,
          clueTitle: '藏宝铁箱密码',
          clueBody: `学者笔记记载：月纹银钥锁在藏宝死胡同的铁箍宝箱内，依次拨动石盘至「${cipherString}」即可解锁。`,
        });
        interactables.push({
          id: 'item_astral_compass',
          kind: 'compass',
          name: '星象铜罗盘',
          actionLabel: '拾取星象罗盘',
          description: '精密黄铜罗盘，拾取后可在左下角地图标出未探明死胡同与出口方位。',
          worldX: world.x + bx * 0.72 + rx * 0.48,
          worldY: 1.05,
          worldZ: world.z + bz * 0.72 + rz * 0.48,
          radius: 0.85,
          roomId,
          collected: false,
        });
      } else if (meta.theme === 'vault') {
        interactables.push({
          id: 'chest_moon_key',
          kind: 'chest',
          relicId: 'moon_key',
          name: '铁箍密码宝箱',
          actionLabel: '破解密码宝箱',
          description: '沉重的铁箍机关箱，箱锁上有三枚可旋转数字石轮。',
          worldX: world.x + bx * 0.75,
          worldY: 0.75,
          worldZ: world.z + bz * 0.75,
          radius: 1.15,
          roomId,
          collected: false,
        });
      } else if (meta.theme === 'artisan') {
        interactables.push({
          id: 'relic_star_crystal',
          kind: 'relic',
          relicId: 'star_crystal',
          name: '星辰晶石',
          actionLabel: '拾取星辰晶石',
          description: '镶嵌在黄铜浑天环内的星辉晶石，门扉三印之一。',
          worldX: world.x + bx * 0.72,
          worldY: 1.32,
          worldZ: world.z + bz * 0.72,
          radius: 0.9,
          roomId,
          collected: false,
        });
        interactables.push({
          id: 'item_brass_lantern',
          kind: 'lantern',
          name: '古铜提灯',
          actionLabel: '拿起古铜提灯',
          description: '装满松脂灯油的黄铜提灯，能照亮幽深墙角与石刻。',
          worldX: world.x - rx * 1.05 + bx * 0.65,
          worldY: 0.95,
          worldZ: world.z - rz * 1.05 + bz * 0.65,
          radius: 0.85,
          roomId,
          collected: false,
        });
      } else if (meta.theme === 'apothecary') {
        const quad = directionToChineseQuadrant(
          spawnWorld.x,
          spawnWorld.z,
          exitWorld.x,
          exitWorld.z,
        );
        interactables.push({
          id: 'curio_jade_pendant',
          kind: 'curio',
          name: '青釉翡翠坠',
          actionLabel: '收起翡翠奇物',
          description: '药剂架旁遗落的古玉佩，虽非门印，却是难得的密室收藏品。',
          worldX: world.x + bx * 0.65 + rx * 0.55,
          worldY: 1.15,
          worldZ: world.z + bz * 0.65 + rz * 0.55,
          radius: 0.85,
          roomId,
          collected: false,
        });
        interactables.push({
          id: 'inspect_apothecary_clue',
          kind: 'inspect',
          name: '石壁刻痕',
          actionLabel: '查看石壁刻字',
          description: `墙面刻着前人的指引：“石穹出口位于迷宫${quad}尽头，高门双柱之间。”`,
          worldX: world.x + bx * 0.85 - rx * 0.55,
          worldY: 1.35,
          worldZ: world.z + bz * 0.85 - rz * 0.55,
          radius: 0.95,
          roomId,
          collected: false,
          clueTitle: '出口方位指引',
          clueBody: `石壁刻痕提示：真正的逃脱石门坐落在整座迷宫的「${quad}」边缘尽头。`,
        });
      } else if (meta.theme === 'well') {
        interactables.push({
          id: 'curio_bronze_medallion',
          kind: 'curio',
          name: '古铜日晷徽',
          actionLabel: '收起日晷徽章',
          description: '静卧在枯井石沿旁的古铜徽记，雕工极其精细。',
          worldX: world.x + rx * 0.88,
          worldY: 0.95,
          worldZ: world.z + rz * 0.88,
          radius: 0.9,
          roomId,
          collected: false,
        });
      }
    } else {
      // Every additional dead end is also packed with props & an inspectable curio stash!
      deadEnds.push({
        id: roomId,
        cx: cell.cx,
        cz: cell.cz,
        worldX: world.x,
        worldZ: world.z,
        openingDir,
        theme: 'stash',
        name: `杂物死角 ${i - PRIMARY_THEMES.length + 1}`,
        subtitle: '堆满木箱、酒桶与遗落奇物',
      });

      const backDir = DIR_DELTA[openingDir].opp;
      const bx = DIR_DELTA[backDir].dx;
      const bz = DIR_DELTA[backDir].dz;

      interactables.push({
        id: `curio_stash_${i}`,
        kind: 'curio',
        name: '遗落银币袋',
        actionLabel: '拾取奇物收藏',
        description: '藏在木箱与陶罐缝隙里的沉甸甸古钱袋，死胡同里总有意外收获。',
        worldX: world.x + bx * 0.72,
        worldY: 0.95,
        worldZ: world.z + bz * 0.72,
        radius: 0.9,
        roomId,
        collected: false,
      });
    }
  }

  // Exit Gate Interactable
  interactables.push({
    id: 'exit_seal_gate',
    kind: 'exit_gate',
    name: '石穹封印大门',
    actionLabel: '嵌入圣物开启大门',
    description: '高耸的青铜封印石门，需要嵌入日轮铜钥、月纹银钥、星辰晶石方可开启。',
    worldX: gateWorldX - exitDelta.dx * 0.55,
    worldY: 1.65,
    worldZ: gateWorldZ - exitDelta.dz * 0.55,
    radius: 1.85,
    roomId: 'exit_chamber',
    collected: false,
  });

  // Overhead stone arches strictly spanning straight walled corridors (both side walls guaranteed!)
  const archPositions: Array<{ worldX: number; worldZ: number; axis: 'x' | 'z' }> = [];
  for (let cz = 0; cz < rows; cz++) {
    for (let cx = 0; cx < cols; cx++) {
      const cell = cells[cz][cx];
      if (cell.isDeadEnd) continue;
      const isNS = !cell.walls.n && !cell.walls.s && cell.walls.e && cell.walls.w;
      const isEW = !cell.walls.e && !cell.walls.w && cell.walls.n && cell.walls.s;
      if (isNS && (cx + cz) % 2 === 0) {
        const w = cellToWorld(cx, cz);
        archPositions.push({ worldX: w.x, worldZ: w.z, axis: 'x' });
      } else if (isEW && (cx + cz) % 2 === 1) {
        const w = cellToWorld(cx, cz);
        archPositions.push({ worldX: w.x, worldZ: w.z, axis: 'z' });
      }
    }
  }

  const walls = buildWallBoxes(cells, exitCell.cx, exitCell.cz, exitOutwardDir);

  return {
    seed,
    difficulty,
    cols,
    rows,
    cellSize: CELL_SIZE,
    wallHeight: WALL_HEIGHT,
    wallThickness: WALL_THICKNESS,
    cells,
    walls,
    spawn: {
      cx: spawnCx,
      cz: spawnCz,
      worldX: spawnWorld.x,
      worldZ: spawnWorld.z,
      yaw: DIR_DELTA[bestSpawnDir].yaw,
      facingDir: bestSpawnDir,
    },
    exit: {
      cx: exitCell.cx,
      cz: exitCell.cz,
      worldX: exitWorld.x,
      worldZ: exitWorld.z,
      outwardDir: exitOutwardDir,
      gateWorldX,
      gateWorldZ,
      escapeZoneX,
      escapeZoneZ,
    },
    deadEnds,
    interactables,
    cipherCode,
    archPositions,
  };
}
