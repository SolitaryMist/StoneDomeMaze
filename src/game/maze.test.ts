import test from 'node:test';
import assert from 'node:assert/strict';
import { computeDistances, generateMazeLayout, cellKey } from './mazeGenerator';
import {
  findTargetedInteractable,
  isPlayerInEscapeZone,
  resolvePlayerMovement,
  PLAYER_RADIUS,
} from './physics';
import {
  applyItemInteraction,
  attemptUnlockCipherChest,
  countCollectedRelics,
  createInitialGameState,
  formatTimeMMSS,
  hasAllRelics,
} from './rules';

test('maze generator produces deterministic solvable layout with >= 6 rich dead ends', () => {
  const layoutA = generateMazeLayout(1, 'standard');
  const layoutB = generateMazeLayout(1, 'standard');

  assert.equal(layoutA.cols, 7);
  assert.equal(layoutA.rows, 7);
  assert.deepEqual(layoutA.cipherCode, layoutB.cipherCode);
  assert.equal(layoutA.deadEnds.length, layoutB.deadEnds.length);
  assert.ok(layoutA.deadEnds.length >= 6, `expected >=6 dead ends, got ${layoutA.deadEnds.length}`);

  // Verify every cell (including all dead ends and exit) is reachable from spawn via BFS
  const dists = computeDistances(layoutA.cells, layoutA.spawn.cx, layoutA.spawn.cz);
  assert.equal(dists.size, layoutA.cols * layoutA.rows);

  for (const room of layoutA.deadEnds) {
    assert.ok(
      dists.has(cellKey(room.cx, room.cz)),
      `dead end ${room.name} must be reachable from spawn`,
    );
  }
  assert.ok(
    dists.has(cellKey(layoutA.exit.cx, layoutA.exit.cz)),
    'exit chamber must be reachable from spawn',
  );
});

test('player spawns facing an open corridor, never facing a closed wall', () => {
  for (const seed of [1, 2, 3, 7]) {
    const layout = generateMazeLayout(seed, 'standard');
    const spawnCell = layout.cells[layout.spawn.cz][layout.spawn.cx];
    assert.equal(
      spawnCell.walls[layout.spawn.facingDir],
      false,
      `seed ${seed}: spawn facing direction ${layout.spawn.facingDir} must be open`,
    );
  }
});

test('deep maze difficulty generates 9x9 solvable maze with rich dead ends', () => {
  const deep = generateMazeLayout(2, 'deep');
  assert.equal(deep.cols, 9);
  assert.equal(deep.rows, 9);
  assert.ok(deep.deadEnds.length >= 6);
  const dists = computeDistances(deep.cells, deep.spawn.cx, deep.spawn.cz);
  assert.equal(dists.size, 81);
});

test('circle-wall collision prevents passing through closed walls and opens exit door when unlocked', () => {
  const layout = generateMazeLayout(1, 'standard');
  // Find a closed wall at spawn cell
  const spawnCell = layout.cells[layout.spawn.cz][layout.spawn.cx];
  const closedDir = (['n', 's', 'e', 'w'] as const).find((d) => spawnCell.walls[d]);
  assert.ok(closedDir, 'spawn cell should have at least one closed wall');

  const delta = {
    n: { dx: 0, dz: -1 },
    s: { dx: 0, dz: 1 },
    e: { dx: 1, dz: 0 },
    w: { dx: -1, dz: 0 },
  }[closedDir!];

  // Try to push straight through the wall
  const moved = resolvePlayerMovement(
    layout.spawn.worldX,
    layout.spawn.worldZ,
    layout.spawn.worldX + delta.dx * 3.5,
    layout.spawn.worldZ + delta.dz * 3.5,
    layout.walls,
    false,
    PLAYER_RADIUS,
  );
  assert.equal(moved.collided, true);

  // Check exit door blocks while locked and allows crossing once unlocked
  const exitDelta = {
    n: { dx: 0, dz: -1 },
    s: { dx: 0, dz: 1 },
    e: { dx: 1, dz: 0 },
    w: { dx: -1, dz: 0 },
  }[layout.exit.outwardDir];

  const blockedAtGate = resolvePlayerMovement(
    layout.exit.worldX,
    layout.exit.worldZ,
    layout.exit.escapeZoneX,
    layout.exit.escapeZoneZ,
    layout.walls,
    false,
    PLAYER_RADIUS,
  );
  assert.equal(blockedAtGate.collided, true);

  const passedGate = resolvePlayerMovement(
    layout.exit.worldX,
    layout.exit.worldZ,
    layout.exit.worldX + exitDelta.dx * layout.cellSize,
    layout.exit.worldZ + exitDelta.dz * layout.cellSize,
    layout.walls,
    true,
    PLAYER_RADIUS,
  );
  assert.equal(passedGate.collided, false);
  assert.equal(isPlayerInEscapeZone(passedGate.x, passedGate.z, layout, true), true);
});

test('full escape-room puzzle progression: relics, scroll, cipher chest, and exit gate unlock', () => {
  const layout = generateMazeLayout(1, 'standard');
  let state = createInitialGameState(layout, true);

  const sunKey = layout.interactables.find((i) => i.id === 'relic_sun_key')!;
  const starCrystal = layout.interactables.find((i) => i.id === 'relic_star_crystal')!;
  const scroll = layout.interactables.find((i) => i.id === 'clue_cipher_scroll')!;
  const chest = layout.interactables.find((i) => i.id === 'chest_moon_key')!;
  const exitGate = layout.interactables.find((i) => i.id === 'exit_seal_gate')!;

  // Attempting exit gate early stays locked
  const earlyExit = applyItemInteraction(state, exitGate, layout);
  assert.equal(earlyExit.sound, 'gate_locked');
  assert.equal(earlyExit.state.exitUnlocked, false);

  // Collect Sun Key & Star Crystal
  state = applyItemInteraction(state, sunKey, layout).state;
  state = applyItemInteraction(state, starCrystal, layout).state;
  assert.equal(countCollectedRelics(state.relics), 2);
  assert.equal(hasAllRelics(state.relics), false);

  // Read cipher scroll -> records exact cipher code
  state = applyItemInteraction(state, scroll, layout).state;
  assert.deepEqual(state.discoveredCipherCode, layout.cipherCode);

  // Open chest modal -> wrong code fails, correct code unlocks Moon Key
  state = applyItemInteraction(state, chest, layout).state;
  assert.equal(state.cipherModalOpen, true);

  const wrongCode: [number, number, number] = [
    (layout.cipherCode[0] % 9) + 1,
    layout.cipherCode[1],
    layout.cipherCode[2],
  ];
  const wrongRes = attemptUnlockCipherChest(state, wrongCode, layout);
  assert.equal(wrongRes.unlocked, false);

  const rightRes = attemptUnlockCipherChest(state, layout.cipherCode, layout);
  assert.equal(rightRes.unlocked, true);
  state = rightRes.state;
  assert.equal(state.chestUnlocked, true);
  assert.equal(hasAllRelics(state.relics), true);

  // Now exit gate unlocks!
  const finalExit = applyItemInteraction(state, exitGate, layout);
  assert.equal(finalExit.sound, 'gate_open');
  assert.equal(finalExit.state.exitUnlocked, true);
});

test('targeting finds nearby interactable inside view cone and formats timer', () => {
  const layout = generateMazeLayout(1, 'standard');
  const sunKey = layout.interactables.find((i) => i.id === 'relic_sun_key')!;
  // Stand 1.5m south of the key looking north (yaw = 0 -> fwd = (0, -1))
  const hit = findTargetedInteractable(
    sunKey.worldX,
    sunKey.worldZ + 1.5,
    0,
    layout.interactables,
    new Set(),
    false,
  );
  assert.equal(hit?.id, 'relic_sun_key');
  assert.equal(formatTimeMMSS(125), '02:05');
});
