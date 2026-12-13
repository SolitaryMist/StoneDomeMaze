import * as THREE from 'three';
import type { MaterialLibrary } from './textures';
import type { InteractableItem } from './types';

function addContactShadow(group: THREE.Group, mats: MaterialLibrary, radius: number): void {
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(radius, 18), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;
  group.add(shadow);
}

/** 7-part wooden cargo crate seated flush at y=0 */
export function createWoodenCrate(mats: MaterialLibrary, size = 0.76): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, mats, size * 0.78);

  const core = new THREE.Mesh(
    new THREE.BoxGeometry(size * 0.92, size * 0.92, size * 0.92),
    mats.woodDark,
  );
  core.position.y = size * 0.5;
  core.castShadow = true;
  core.receiveShadow = true;
  g.add(core);

  const railT = size * 0.1;
  // 4 corner posts
  const postGeo = new THREE.BoxGeometry(railT, size, railT);
  const offset = size * 0.46;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, mats.woodWarm);
      post.position.set(sx * offset, size * 0.5, sz * offset);
      post.castShadow = true;
      g.add(post);
    }
  }

  // Top & bottom frame bands
  const frameGeo = new THREE.BoxGeometry(size * 1.01, railT, size * 1.01);
  const topFrame = new THREE.Mesh(frameGeo, mats.woodWarm);
  topFrame.position.y = size - railT * 0.5;
  g.add(topFrame);

  const botFrame = new THREE.Mesh(frameGeo, mats.woodWarm);
  botFrame.position.y = railT * 0.5;
  g.add(botFrame);

  // Diagonal brace on front & back
  const braceGeo = new THREE.BoxGeometry(size * 1.05, railT * 0.7, railT * 0.4);
  for (const sz of [-1, 1]) {
    const brace = new THREE.Mesh(braceGeo, mats.woodWarm);
    brace.position.set(0, size * 0.5, sz * (size * 0.48));
    brace.rotation.z = Math.PI / 4;
    g.add(brace);
  }

  return g;
}

/** 6-part lathed oak barrel with dark iron hoops */
export function createOakBarrel(mats: MaterialLibrary, height = 0.92): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, mats, 0.46);

  const pts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.28, 0),
    new THREE.Vector2(0.35, height * 0.28),
    new THREE.Vector2(0.37, height * 0.5),
    new THREE.Vector2(0.35, height * 0.72),
    new THREE.Vector2(0.28, height),
    new THREE.Vector2(0.25, height),
    new THREE.Vector2(0.25, height - 0.04),
    new THREE.Vector2(0.01, height - 0.04),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), mats.woodWarm);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // 3 metallic iron bands
  const bandHeights = [height * 0.16, height * 0.5, height * 0.84];
  const bandRadii = [0.33, 0.375, 0.33];
  bandHeights.forEach((bh, idx) => {
    const hoop = new THREE.Mesh(
      new THREE.TorusGeometry(bandRadii[idx], 0.018, 6, 18),
      mats.ironDark,
    );
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = bh;
    g.add(hoop);
  });

  return g;
}

/** 4-part classical terracotta amphora vase using LatheGeometry & TubeGeometry handles */
export function createTerracottaAmphora(mats: MaterialLibrary, scale = 1): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, mats, 0.34 * scale);

  const pts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.14, 0),
    new THREE.Vector2(0.13, 0.07),
    new THREE.Vector2(0.26, 0.28),
    new THREE.Vector2(0.27, 0.48),
    new THREE.Vector2(0.14, 0.68),
    new THREE.Vector2(0.11, 0.82),
    new THREE.Vector2(0.16, 0.9),
    new THREE.Vector2(0.13, 0.92),
    new THREE.Vector2(0.08, 0.8),
  ];
  const vase = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), mats.terracotta);
  vase.castShadow = true;
  vase.receiveShadow = true;
  g.add(vase);

  // Decorative bronze neck collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.016, 6, 14), mats.bronzeGold);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.72;
  g.add(collar);

  // Twin curved handles
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.12, 0.82, 0),
      new THREE.Vector3(side * 0.25, 0.76, 0),
      new THREE.Vector3(side * 0.27, 0.56, 0),
      new THREE.Vector3(side * 0.22, 0.48, 0),
    ]);
    const handle = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.02, 6, false), mats.terracotta);
    g.add(handle);
  }

  g.scale.setScalar(scale);
  return g;
}

/** 6-part stone & bronze fire brazier (returns flame mesh for subtle animation) */
export function createStoneBrazier(mats: MaterialLibrary): {
  group: THREE.Group;
  flame: THREE.Group;
} {
  const g = new THREE.Group();
  addContactShadow(g, mats, 0.52);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.2, 8), mats.stoneWall);
  plinth.position.y = 0.1;
  plinth.receiveShadow = true;
  g.add(plinth);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.25, 0.66, 8), mats.stoneWall);
  shaft.position.y = 0.52;
  shaft.castShadow = true;
  g.add(shaft);

  const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.025, 6, 14), mats.bronzeGold);
  neckRing.rotation.x = Math.PI / 2;
  neckRing.position.y = 0.84;
  g.add(neckRing);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.19, 0.24, 12), mats.ironDark);
  bowl.position.y = 0.96;
  bowl.castShadow = true;
  g.add(bowl);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.032, 8, 16), mats.bronzeGold);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.07;
  g.add(rim);

  const embers = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.08, 10), mats.crimsonWax);
  embers.position.y = 1.06;
  g.add(embers);

  const flame = new THREE.Group();
  flame.position.y = 1.12;
  const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.38, 7), mats.flameGlow);
  f1.position.y = 0.16;
  const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 6), mats.flameGlow);
  f2.position.set(0.08, 0.11, 0.04);
  f2.rotation.z = -0.22;
  const f3 = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 6), mats.flameGlow);
  f3.position.set(-0.07, 0.1, -0.05);
  f3.rotation.z = 0.25;
  flame.add(f1, f2, f3);
  g.add(flame);

  return { group: g, flame };
}

/** 5-part carved stone altar pedestal */
export function createStoneAltarPedestal(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, mats, 0.68);

  const base1 = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.16, 1.05), mats.stoneTrim);
  base1.position.y = 0.08;
  base1.receiveShadow = true;
  g.add(base1);

  const base2 = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.14, 0.82), mats.stoneTrim);
  base2.position.y = 0.23;
  g.add(base2);

  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.62, 8), mats.stoneWall);
  column.position.y = 0.6;
  column.castShadow = true;
  g.add(column);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.92), mats.stoneTrim);
  cap.position.y = 0.98;
  cap.castShadow = true;
  cap.receiveShadow = true;
  g.add(cap);

  const inlay = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.024, 8, 20), mats.bronzeGold);
  inlay.rotation.x = Math.PI / 2;
  inlay.position.y = 1.06;
  g.add(inlay);

  return g;
}

/** 9-part antique scholar's desk with stacked leather books & brass hourglass */
export function createScholarDesk(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, mats, 0.95);

  const top = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.09, 0.86), mats.woodWarm);
  top.position.y = 0.84;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  const apron = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.72), mats.woodDark);
  apron.position.y = 0.73;
  g.add(apron);

  // Brass drawer handle
  const knob = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 12), mats.bronzeGold);
  knob.position.set(0, 0.73, 0.37);
  g.add(knob);

  const legGeo = new THREE.BoxGeometry(0.09, 0.8, 0.09);
  for (const sx of [-0.72, 0.72]) {
    for (const sz of [-0.34, 0.34]) {
      const leg = new THREE.Mesh(legGeo, mats.woodDark);
      leg.position.set(sx, 0.4, sz);
      leg.castShadow = true;
      g.add(leg);
    }
  }

  // Stacked leather books on left side of desk
  const book1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.24), mats.crimsonWax);
  book1.position.set(-0.56, 0.92, -0.14);
  book1.rotation.y = 0.14;
  g.add(book1);

  const book2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.21), mats.woodDark);
  book2.position.set(-0.55, 0.985, -0.13);
  book2.rotation.y = -0.12;
  g.add(book2);

  // Brass hourglass on back-right
  const hgBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.03, 12), mats.bronzeGold);
  hgBase.position.set(0.58, 0.9, -0.2);
  const hgTop = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.03, 12), mats.bronzeGold);
  hgTop.position.set(0.58, 1.18, -0.2);
  const hgBulb1 = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 10), mats.potionAmber);
  hgBulb1.position.set(0.58, 0.97, -0.2);
  const hgBulb2 = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 10), mats.potionAmber);
  hgBulb2.rotation.x = Math.PI;
  hgBulb2.position.set(0.58, 1.11, -0.2);
  g.add(hgBase, hgTop, hgBulb1, hgBulb2);

  return g;
}

/** 8-part iron-bound Cipher Treasure Chest with hinged lid pivot */
export function createCipherChest(mats: MaterialLibrary): {
  group: THREE.Group;
  lidPivot: THREE.Group;
  innerGlow: THREE.Mesh;
} {
  const g = new THREE.Group();
  addContactShadow(g, mats, 0.78);

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.56, 0.72), mats.woodDark);
  base.position.y = 0.28;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Iron base straps
  for (const sx of [-0.42, 0, 0.42]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.75), mats.ironDark);
    strap.position.set(sx, 0.29, 0);
    g.add(strap);
  }

  // Ornate front brass lockplate + 3 cipher dial wheels
  const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.05), mats.bronzeGold);
  lockPlate.position.set(0, 0.42, 0.37);
  g.add(lockPlate);

  for (const dx of [-0.09, 0, 0.09]) {
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.04, 12), mats.silverMetal);
    dial.rotation.z = Math.PI / 2;
    dial.position.set(dx, 0.42, 0.4);
    g.add(dial);
  }

  // Interior golden treasure glow (visible once lid opens)
  const innerGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 0.12, 0.56),
    mats.flameGlow,
  );
  innerGlow.position.y = 0.52;
  innerGlow.visible = false;
  g.add(innerGlow);

  // Hinged arched lid pivoted at back top edge
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.56, -0.36);

  const lidArch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 1.18, 12, 1, false, 0, Math.PI),
    mats.woodWarm,
  );
  lidArch.rotation.z = Math.PI / 2;
  lidArch.rotation.y = Math.PI / 2;
  lidArch.position.set(0, 0, 0.36);
  lidArch.castShadow = true;
  lidPivot.add(lidArch);

  for (const sx of [-0.42, 0, 0.42]) {
    const lidBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.368, 0.026, 6, 14, Math.PI),
      mats.ironDark,
    );
    lidBand.rotation.y = Math.PI / 2;
    lidBand.position.set(sx, 0, 0.36);
    lidPivot.add(lidBand);
  }

  g.add(lidPivot);
  return { group: g, lidPivot, innerGlow };
}

/** 10-part apothecary shelving rack with glowing potion flasks */
export function createPotionShelf(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, mats, 0.85);

  // Vertical sides
  const sideGeo = new THREE.BoxGeometry(0.08, 1.85, 0.42);
  for (const sx of [-0.68, 0.68]) {
    const side = new THREE.Mesh(sideGeo, mats.woodDark);
    side.position.set(sx, 0.925, 0);
    side.castShadow = true;
    g.add(side);
  }

  // Backboard
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.82, 0.04), mats.woodDark);
  back.position.set(0, 0.91, -0.19);
  g.add(back);

  // 4 horizontal shelves
  const shelfYs = [0.22, 0.72, 1.24, 1.82];
  shelfYs.forEach((sy) => {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.06, 0.44), mats.woodWarm);
    shelf.position.set(0, sy, 0);
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    g.add(shelf);
  });

  // Glowing potion bottles arranged on middle shelves
  const bottles = [
    { x: -0.44, y: 0.75, mat: mats.potionAmber, r: 0.09, h: 0.24 },
    { x: -0.18, y: 0.75, mat: mats.potionEmerald, r: 0.075, h: 0.2 },
    { x: 0.16, y: 0.75, mat: mats.potionCobalt, r: 0.095, h: 0.26 },
    { x: -0.32, y: 1.27, mat: mats.potionEmerald, r: 0.08, h: 0.22 },
    { x: 0.02, y: 1.27, mat: mats.potionAmber, r: 0.1, h: 0.27 },
    { x: 0.36, y: 1.27, mat: mats.potionCobalt, r: 0.085, h: 0.21 },
  ];
  for (const b of bottles) {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.55, b.r, b.h, 10), b.mat);
    body.position.set(b.x, b.y + b.h * 0.5, 0.03);
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.05, 8), mats.woodWarm);
    cork.position.set(b.x, b.y + b.h + 0.02, 0.03);
    g.add(body, cork);
  }

  return g;
}

/** 8-part artisan workbench with bronze gear & iron anvil */
export function createArtisanWorkbench(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, mats, 0.92);

  const plank = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.12, 0.78), mats.woodWarm);
  plank.position.y = 0.88;
  plank.castShadow = true;
  plank.receiveShadow = true;
  g.add(plank);

  const legGeo = new THREE.BoxGeometry(0.11, 0.84, 0.11);
  for (const sx of [-0.68, 0.68]) {
    for (const sz of [-0.28, 0.28]) {
      const leg = new THREE.Mesh(legGeo, mats.woodDark);
      leg.position.set(sx, 0.42, sz);
      leg.castShadow = true;
      g.add(leg);
    }
  }

  // Iron anvil on right side
  const anvilBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.2), mats.ironDark);
  anvilBase.position.set(0.5, 1.03, 0);
  const anvilHorn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 8), mats.ironDark);
  anvilHorn.rotation.z = -Math.PI / 2;
  anvilHorn.position.set(0.68, 1.08, 0);
  g.add(anvilBase, anvilHorn);

  // Brass gear wheel leaning against bench front
  const gearRim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 16), mats.bronzeGold);
  gearRim.position.set(-0.32, 0.34, 0.43);
  gearRim.rotation.x = -0.2;
  const gearHub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 10), mats.bronzeGold);
  gearHub.rotation.x = Math.PI / 2 - 0.2;
  gearHub.position.set(-0.32, 0.34, 0.43);
  g.add(gearRim, gearHub);

  return g;
}

/** 9-part ancient circular stone courtyard well with timber roof */
export function createOldStoneWell(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, mats, 0.92);

  const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.82, 0.78, 14), mats.stoneWall);
  wall.position.y = 0.39;
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  const coping = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.09, 8, 16), mats.stoneTrim);
  coping.rotation.x = Math.PI / 2;
  coping.position.y = 0.8;
  g.add(coping);

  const water = new THREE.Mesh(new THREE.CircleGeometry(0.64, 14), mats.waterDark);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.68;
  g.add(water);

  // Twin vertical timber posts
  const postGeo = new THREE.BoxGeometry(0.11, 1.45, 0.11);
  for (const sx of [-0.72, 0.72]) {
    const post = new THREE.Mesh(postGeo, mats.woodDark);
    post.position.set(sx, 1.48, 0);
    post.castShadow = true;
    g.add(post);
  }

  // Windlass axle + hanging wooden bucket
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 8), mats.ironDark);
  axle.rotation.z = Math.PI / 2;
  axle.position.y = 1.62;
  g.add(axle);

  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.24, 10), mats.woodWarm);
  bucket.position.set(0.1, 1.15, 0);
  g.add(bucket);

  // Gabled timber roof cap
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.08, 0.72), mats.woodWarm);
  roofL.position.set(0, 2.22, -0.26);
  roofL.rotation.x = -0.48;
  const roofR = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.08, 0.72), mats.woodWarm);
  roofR.position.set(0, 2.22, 0.26);
  roofR.rotation.x = 0.48;
  g.add(roofL, roofR);

  return g;
}

/** Composite hero collectible models matching each HUD icon 1-to-1 */
export function createInteractableModel(
  item: InteractableItem,
  mats: MaterialLibrary,
): THREE.Group {
  const g = new THREE.Group();

  if (item.relicId === 'sun_key') {
    // Golden sunburst key
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.032, 8, 18), mats.bronzeGold);
    bow.position.y = 0.18;
    const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), mats.flameGlow);
    coreGem.position.y = 0.18;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.42, 10), mats.bronzeGold);
    shaft.position.y = -0.14;
    const bit1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.035), mats.bronzeGold);
    bit1.position.set(0.07, -0.27, 0);
    const bit2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.035), mats.bronzeGold);
    bit2.position.set(0.05, -0.19, 0);
    g.add(bow, coreGem, shaft, bit1, bit2);
    return g;
  }

  if (item.relicId === 'star_crystal') {
    // Glowing cyan star crystal inside twin brass gimbal rings
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), mats.crystalGlow);
    crystal.scale.set(0.85, 1.35, 0.85);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.02, 8, 22), mats.bronzeGold);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.018, 8, 22), mats.silverMetal);
    ring2.rotation.y = Math.PI / 2;
    ring2.rotation.x = 0.45;
    g.add(crystal, ring1, ring2);
    return g;
  }

  if (item.kind === 'scroll') {
    // Rolled parchment scroll with crimson wax seal
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.48, 12), mats.parchment);
    roll.rotation.z = Math.PI / 2;
    const rodL = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.56, 8), mats.woodDark);
    rodL.rotation.z = Math.PI / 2;
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.06, 12), mats.crimsonWax);
    ribbon.rotation.z = Math.PI / 2;
    const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 12), mats.crimsonWax);
    seal.position.set(0, 0.075, 0);
    g.add(roll, rodL, ribbon, seal);
    return g;
  }

  if (item.kind === 'compass') {
    // Ornate brass astral compass
    const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 18), mats.bronzeGold);
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.068, 16), mats.parchment);
    const needle = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.24, 4), mats.crimsonWax);
    needle.rotation.x = Math.PI / 2;
    needle.position.y = 0.05;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 6, 12), mats.bronzeGold);
    ring.position.set(0, 0.02, -0.23);
    g.add(casing, face, needle, ring);
    return g;
  }

  if (item.kind === 'lantern') {
    // 6-part warm brass hurricane lantern
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.08, 12), mats.bronzeGold);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.14, 12), mats.bronzeGold);
    cap.position.y = 0.36;
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), mats.flameGlow);
    flame.position.y = 0.18;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 6, 14, Math.PI), mats.ironDark);
    handle.position.y = 0.42;
    g.add(base, cap, flame, handle);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 6), mats.bronzeGold);
      strut.position.set(Math.cos(a) * 0.12, 0.18, Math.sin(a) * 0.12);
      g.add(strut);
    }
    return g;
  }

  if (item.kind === 'curio') {
    // Radiant jade pendant / medallion curio
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), mats.jadeGem);
    gem.scale.set(1, 1.25, 0.55);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.024, 8, 16), mats.bronzeGold);
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 6, 12), mats.bronzeGold);
    crown.position.y = 0.23;
    g.add(gem, bezel, crown);
    return g;
  }

  // Subtle carved clue plaque marker for 'inspect'
  const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.06), mats.stoneTrim);
  const border = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.28, 0.075), mats.bronzeGold);
  g.add(tablet, border);
  return g;
}

export interface ExitGateAssembly {
  group: THREE.Group;
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  socketMeshes: {
    sun_key: THREE.Mesh;
    moon_key: THREE.Mesh;
    star_crystal: THREE.Mesh;
  };
}

/** Monumental 12-part Exit Seal Gate with 3 live relic sockets and articulated swinging twin bronze doors */
export function createExitSealGate(
  mats: MaterialLibrary,
  cellSize: number,
  wallHeight: number,
): ExitGateAssembly {
  const g = new THREE.Group();
  const clearSpan = cellSize * 0.52;
  const doorWidth = clearSpan / 2 - 0.03;
  const doorHeight = 3.25;

  // Twin fluted monumental pillars framing doorway
  const pillarGeo = new THREE.CylinderGeometry(0.32, 0.38, wallHeight + 0.55, 10);
  const capGeo = new THREE.BoxGeometry(0.88, 0.28, 0.88);
  for (const sx of [-1, 1]) {
    const px = sx * (clearSpan / 2 + 0.34);
    const pillar = new THREE.Mesh(pillarGeo, mats.stoneTrim);
    pillar.position.set(px, (wallHeight + 0.55) / 2, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    g.add(pillar);

    const cap = new THREE.Mesh(capGeo, mats.stoneTrim);
    cap.position.set(px, wallHeight + 0.52, 0);
    g.add(cap);
  }

  // Heavy carved lintel header above doors
  const lintel = new THREE.Mesh(
    new THREE.BoxGeometry(clearSpan + 1.4, wallHeight - doorHeight + 0.45, 0.92),
    mats.stoneTrim,
  );
  lintel.position.set(0, doorHeight + (wallHeight - doorHeight + 0.45) / 2, 0);
  lintel.castShadow = true;
  g.add(lintel);

  // Ornate bronze crest bar above doorway
  const crestBar = new THREE.Mesh(
    new THREE.BoxGeometry(clearSpan + 0.3, 0.14, 0.98),
    mats.bronzeGold,
  );
  crestBar.position.set(0, doorHeight + 0.12, 0);
  g.add(crestBar);

  // 3 Relic Socket Medallions mounted prominently on lintel front (facing inward)
  const makeSocket = (x: number): THREE.Mesh => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 18), mats.bronzeGold);
    ring.position.set(x, doorHeight + 0.64, 0.47);
    g.add(ring);

    const gemMat = new THREE.MeshStandardMaterial({
      color: 0x3b352d,
      roughness: 0.45,
      metalness: 0.5,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 1), gemMat);
    gem.position.set(x, doorHeight + 0.64, 0.48);
    g.add(gem);
    return gem;
  };

  const socketMeshes = {
    sun_key: makeSocket(-0.68),
    moon_key: makeSocket(0),
    star_crystal: makeSocket(0.68),
  };

  // Articulated Left & Right heavy timber-and-bronze doors
  const buildDoorLeaf = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (clearSpan / 2), 0, 0);

    const leaf = new THREE.Mesh(
      new THREE.BoxGeometry(doorWidth, doorHeight, 0.22),
      mats.woodDark,
    );
    leaf.position.set(-side * (doorWidth / 2), doorHeight / 2, 0);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    pivot.add(leaf);

    // Horizontal iron cross-straps
    for (const y of [0.55, 1.65, 2.75]) {
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(doorWidth * 0.96, 0.13, 0.27),
        mats.ironDark,
      );
      band.position.set(-side * (doorWidth / 2), y, 0);
      pivot.add(band);
    }

    // Bronze ring knocker facing inside
    const knocker = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 8, 14), mats.bronzeGold);
    knocker.position.set(-side * (doorWidth * 0.78), 1.5, 0.15);
    pivot.add(knocker);

    return pivot;
  };

  const leftDoorPivot = buildDoorLeaf(-1);
  const rightDoorPivot = buildDoorLeaf(1);
  g.add(leftDoorPivot, rightDoorPivot);

  return { group: g, leftDoorPivot, rightDoorPivot, socketMeshes };
}
