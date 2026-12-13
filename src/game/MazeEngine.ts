import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EscapeAudio } from './audio';
import {
  findTargetedInteractable,
  getVisibleCellsFromPosition,
  isPlayerInEscapeZone,
  resolvePlayerMovement,
  worldToCell,
} from './physics';
import {
  createArtisanWorkbench,
  createCipherChest,
  createExitSealGate,
  createInteractableModel,
  createOakBarrel,
  createOldStoneWell,
  createPotionShelf,
  createScholarDesk,
  createStoneAltarPedestal,
  createStoneBrazier,
  createTerracottaAmphora,
  createWoodenCrate,
  type ExitGateAssembly,
} from './props';
import { createMaterialLibrary, type MaterialLibrary } from './textures';
import type { Direction, GamePhase, InteractableItem, MazeLayout, RelicId } from './types';

export interface EngineCallbacks {
  onTargetChange: (item: InteractableItem | null) => void;
  onDiscoverCells: (cellKeys: string[], deadEndId: string | null) => void;
  onInteractRequest: (item: InteractableItem) => void;
  onEscapeReached: () => void;
  onPlayerMoveHud: (x: number, z: number, yaw: number, elapsedDelta: number) => void;
  onPointerLockChange: (locked: boolean) => void;
  onPauseRequest: () => void;
}

export interface VirtualInputState {
  forward: number; // -1..1
  strafe: number; // -1..1
  turn: number; // -1..1
}

const DIR_VEC: Record<Direction, { dx: number; dz: number; rotY: number }> = {
  n: { dx: 0, dz: -1, rotY: 0 },
  s: { dx: 0, dz: 1, rotY: Math.PI },
  e: { dx: 1, dz: 0, rotY: -Math.PI / 2 },
  w: { dx: -1, dz: 0, rotY: Math.PI / 2 },
};

// Scratch objects outside render loop for zero GC
const _dummy = new THREE.Object3D();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createTwilightSkyTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rich dramatic golden-dusk sky gradient: deep twilight zenith -> azure mid-sky -> warm amber horizon
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
  skyGrad.addColorStop(0.0, '#142442');
  skyGrad.addColorStop(0.22, '#244675');
  skyGrad.addColorStop(0.42, '#4c739c');
  skyGrad.addColorStop(0.54, '#c78a5b');
  skyGrad.addColorStop(0.62, '#e8a863');
  skyGrad.addColorStop(0.72, '#9c6c4a');
  skyGrad.addColorStop(1.0, '#3a2c22');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Luminous golden sun glow on horizon
  const sunX = w * 0.28;
  const sunY = h * 0.49;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 170);
  sunGlow.addColorStop(0, 'rgba(255, 246, 212, 0.95)');
  sunGlow.addColorStop(0.18, 'rgba(255, 206, 128, 0.72)');
  sunGlow.addColorStop(0.5, 'rgba(235, 148, 76, 0.25)');
  sunGlow.addColorStop(1, 'rgba(235, 148, 76, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, h);

  // Subtle stars near upper twilight zenith
  for (let i = 0; i < 85; i++) {
    const sx = ((Math.sin(i * 127.1) * 43758.5) % 1 + 1) % 1;
    const sy = (((Math.sin(i * 311.7) * 23421.6) % 1 + 1) % 1) * 0.3;
    const r = 0.7 + (i % 3) * 0.45;
    ctx.fillStyle = `rgba(255, 244, 218, ${0.32 + (i % 4) * 0.14})`;
    ctx.beginPath();
    ctx.arc(sx * w, sy * h, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft sunlit dusk cloud bands across the upper sky
  for (let i = 0; i < 24; i++) {
    const cx = ((i * 173 + 60) % w);
    const cy = h * (0.24 + (i % 5) * 0.055);
    const cw = 90 + (i % 4) * 45;
    const ch = 12 + (i % 3) * 8;
    const cGrad = ctx.createLinearGradient(cx, cy - ch, cx, cy + ch);
    cGrad.addColorStop(0, 'rgba(255, 224, 178, 0.34)');
    cGrad.addColorStop(1, 'rgba(92, 74, 88, 0.12)');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class MazeEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private mats: MaterialLibrary;
  private skyTex: THREE.CanvasTexture | null = null;
  private audio: EscapeAudio;
  private isSoftwareGl: boolean;
  private callbacks: EngineCallbacks;

  private layout: MazeLayout;
  private worldGroup: THREE.Group;
  private itemMeshes = new Map<string, THREE.Group>();
  private animatedFlames: THREE.Group[] = [];
  private brazierPositions: THREE.Vector3[] = [];
  private nearestBrazierLight: THREE.PointLight;
  private carryLight: THREE.PointLight;
  private chestAssembly: { lidPivot: THREE.Group; innerGlow: THREE.Mesh } | null = null;
  private exitGateAssembly: ExitGateAssembly | null = null;

  // Particle ring buffer (floating sunbeam dust + sparkle bursts)
  private dustInstanced: THREE.InstancedMesh;
  private dustData: Float32Array;
  private burstInstanced: THREE.InstancedMesh;
  private burstData: Float32Array;
  private burstCursor = 0;

  // Runtime state
  private phase: GamePhase = 'title';
  private collectedIds = new Set<string>();
  private exitUnlocked = false;
  private chestUnlocked = false;
  private hasLantern = false;
  private modalOpen = false;
  private escapeTriggered = false;

  // Player kinematics
  private playerX = 0;
  private playerZ = 0;
  private yaw = 0;
  private pitch = 0;
  private velX = 0;
  private velZ = 0;
  private strideAccum = 0;
  private bobPhase = 0;
  private doorOpenProgress = 0;
  private chestOpenProgress = 0;
  private cameraShake = 0;
  private titleAngle = 0.55;

  // Inputs
  private keys = new Set<string>();
  private virtualInput: VirtualInputState = { forward: 0, strafe: 0, turn: 0 };
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerLocked = false;
  private currentTarget: InteractableItem | null = null;
  private lastHudPush = 0;
  private pendingHudTime = 0;
  private lastDiscoveredCell = '';

  // Loop management
  private running = true;
  private frameId = 0;
  private lastTimeMs = 0;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    layout: MazeLayout,
    audio: EscapeAudio,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.layout = layout;
    this.audio = audio;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      Math.max(1, container.clientWidth),
      Math.max(1, container.clientHeight),
    );
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x9a775b, 0.0145);

    this.camera = new THREE.PerspectiveCamera(
      68,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      260,
    );

    // Studio RoomEnvironment reflection map on every device so bronze/silver/crystal shine
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    this.mats = createMaterialLibrary(this.renderer);

    // Open-air twilight golden-dusk Sky Dome overhead ("上面有一个天")
    this.setupSkyAndLighting();

    // Carry light that illuminates alcoves and intensifies once lantern is collected
    this.carryLight = new THREE.PointLight(0xffb868, 0.95, 10.5, 1.8);
    this.scene.add(this.carryLight);

    // Dynamic warm brazier light that smoothly anchors to the nearest torch/alcove (keeps total point lights = 2!)
    this.nearestBrazierLight = new THREE.PointLight(0xff9638, 1.8, 11, 1.7);
    this.scene.add(this.nearestBrazierLight);

    // Pooled dust & burst particle systems
    const dustCount = 84;
    this.dustData = new Float32Array(dustCount * 4);
    this.dustInstanced = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.032, 0),
      new THREE.MeshBasicMaterial({
        color: 0xffe4b5,
        transparent: true,
        opacity: 0.6,
      }),
      dustCount,
    );
    this.dustInstanced.frustumCulled = false;
    this.scene.add(this.dustInstanced);

    const burstCount = 48;
    this.burstData = new Float32Array(burstCount * 7); // x,y,z,vx,vy,vz,life
    this.burstInstanced = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.055, 0),
      new THREE.MeshBasicMaterial({ color: 0xffdf7a }),
      burstCount,
    );
    this.burstInstanced.frustumCulled = false;
    this.scene.add(this.burstInstanced);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    this.buildMazeWorld(layout);
    this.resetPlayerToSpawn();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Render initial frame immediately so first paint is never blank
    this.updateSimulation(0.016, performance.now() / 1000);
    this.renderer.render(this.scene, this.camera);

    this.lastTimeMs = performance.now();
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private setupSkyAndLighting(): void {
    this.skyTex = createTwilightSkyTexture();
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(180, 24, 16),
      new THREE.MeshBasicMaterial({
        map: this.skyTex,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false,
      }),
    );
    this.scene.add(skyDome);

    // Warm golden dusk directional sun key light (single shadow caster)
    const dirLight = new THREE.DirectionalLight(0xffbd73, 1.65);
    dirLight.position.set(36, 26, -24);
    dirLight.target.position.set(16, 0, 16);
    if (!this.isSoftwareGl) {
      dirLight.castShadow = true;
      dirLight.shadow.mapSize.set(1024, 1024);
      dirLight.shadow.camera.left = -28;
      dirLight.shadow.camera.right = 28;
      dirLight.shadow.camera.top = 28;
      dirLight.shadow.camera.bottom = -28;
      dirLight.shadow.camera.near = 5;
      dirLight.shadow.camera.far = 110;
      dirLight.shadow.bias = -0.0005;
      dirLight.shadow.normalBias = 0.025;
    }
    this.scene.add(dirLight, dirLight.target);

    // Cool azure dusk sky / warm shadowed earth Hemisphere fill
    const hemi = new THREE.HemisphereLight(0x5e86c2, 0x3f2f22, 0.62);
    this.scene.add(hemi);
  }

  private clearWorldGroup(): void {
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.itemMeshes.clear();
    this.animatedFlames = [];
    this.brazierPositions = [];
    this.chestAssembly = null;
    this.exitGateAssembly = null;
  }

  public rebuildMaze(layout: MazeLayout): void {
    this.layout = layout;
    this.collectedIds.clear();
    this.exitUnlocked = false;
    this.chestUnlocked = false;
    this.hasLantern = false;
    this.escapeTriggered = false;
    this.doorOpenProgress = 0;
    this.chestOpenProgress = 0;
    this.currentTarget = null;
    this.lastDiscoveredCell = '';
    this.clearWorldGroup();
    this.buildMazeWorld(layout);
    this.resetPlayerToSpawn();
  }

  private buildMazeWorld(layout: MazeLayout): void {
    const worldW = layout.cols * layout.cellSize;
    const worldD = layout.rows * layout.cellSize;
    const wallH = layout.wallHeight;

    // 1. Stone Courtyard Ground Plane extending well beyond maze perimeter (no floating void!)
    const outerGround = new THREE.Mesh(
      new THREE.PlaneGeometry(worldW + 140, worldD + 140),
      this.mats.terraceFloor,
    );
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.set(worldW / 2, -0.03, worldD / 2);
    outerGround.receiveShadow = true;
    this.worldGroup.add(outerGround);

    // Main cobblestone maze floor slightly elevated (+0.03) so zero Z-fighting
    const mazeFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(worldW + 0.6, worldD + 0.6),
      this.mats.cobbleFloor,
    );
    mazeFloor.rotation.x = -Math.PI / 2;
    mazeFloor.position.set(worldW / 2, 0, worldD / 2);
    mazeFloor.receiveShadow = true;
    this.worldGroup.add(mazeFloor);

    // Distant surrounding stone hills/monoliths beyond perimeter so horizon feels monumental
    const hillGeo = new THREE.ConeGeometry(16, 11, 7);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const dist = Math.max(worldW, worldD) * 0.92 + 24;
      const hill = new THREE.Mesh(hillGeo, this.mats.stoneTrim);
      hill.position.set(
        worldW / 2 + Math.cos(a) * dist,
        4.2,
        worldD / 2 + Math.sin(a) * dist,
      );
      hill.scale.set(1.4 + (i % 3) * 0.4, 0.7 + (i % 4) * 0.25, 1.3);
      hill.rotation.y = i * 0.7;
      this.worldGroup.add(hill);
    }

    // 2. Maze Stone Walls + Carved Stone Coping Caps (from exact physics WallBox list!)
    const solidWalls = layout.walls.filter((w) => !w.isExitDoor);
    const unitBox = new THREE.BoxGeometry(1, 1, 1);

    const wallInstanced = new THREE.InstancedMesh(
      unitBox,
      this.mats.stoneWall,
      solidWalls.length,
    );
    wallInstanced.castShadow = !this.isSoftwareGl;
    wallInstanced.receiveShadow = true;

    const copingInstanced = new THREE.InstancedMesh(
      unitBox,
      this.mats.stoneTrim,
      solidWalls.length,
    );
    copingInstanced.castShadow = !this.isSoftwareGl;
    copingInstanced.receiveShadow = true;

    solidWalls.forEach((w, idx) => {
      const sx = w.maxX - w.minX;
      const sz = w.maxZ - w.minZ;
      const cx = (w.minX + w.maxX) / 2;
      const cz = (w.minZ + w.maxZ) / 2;

      _dummy.position.set(cx, wallH / 2, cz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(sx, wallH, sz);
      _dummy.updateMatrix();
      wallInstanced.setMatrixAt(idx, _dummy.matrix);

      // Decorative overhanging coping slab along wall top
      _dummy.position.set(cx, wallH + 0.14, cz);
      _dummy.scale.set(sx + 0.14, 0.28, sz + 0.14);
      _dummy.updateMatrix();
      copingInstanced.setMatrixAt(idx, _dummy.matrix);
    });
    wallInstanced.instanceMatrix.needsUpdate = true;
    wallInstanced.computeBoundingSphere();
    copingInstanced.instanceMatrix.needsUpdate = true;
    copingInstanced.computeBoundingSphere();
    this.worldGroup.add(wallInstanced, copingInstanced);

    // 3. Grounded Architectural Stone Arches spanning straight walled corridors (pilasters rest on floor!)
    const span = layout.cellSize - layout.wallThickness;
    const pilasterOffset = span / 2 - 0.14;
    const archSpringY = 2.65;
    const archRadius = pilasterOffset;

    for (const arch of layout.archPositions) {
      const archGroup = new THREE.Group();
      archGroup.position.set(arch.worldX, 0, arch.worldZ);
      if (arch.axis === 'z') {
        archGroup.rotation.y = Math.PI / 2;
      }

      // Engaged stone pilasters grounded cleanly on floor against both flanking walls
      for (const side of [-1, 1]) {
        const px = side * pilasterOffset;
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.56), this.mats.stoneTrim);
        plinth.position.set(px, 0.17, 0);
        const shaft = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, archSpringY - 0.34, 0.44),
          this.mats.stoneWall,
        );
        shaft.position.set(px, 0.34 + (archSpringY - 0.34) / 2, 0);
        const capital = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.56), this.mats.stoneTrim);
        capital.position.set(px, archSpringY, 0);
        archGroup.add(plinth, shaft, capital);
      }

      // Curved stone voussoir arch springing seamlessly from both capitals
      const curveArch = new THREE.Mesh(
        new THREE.TorusGeometry(archRadius, 0.2, 8, 20, Math.PI),
        this.mats.stoneTrim,
      );
      curveArch.position.y = archSpringY;
      archGroup.add(curveArch);

      // Top tie-lintel & bronze keystone
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(span + 0.12, 0.34, 0.48),
        this.mats.stoneTrim,
      );
      beam.position.y = archSpringY + archRadius + 0.14;
      beam.castShadow = !this.isSoftwareGl;
      archGroup.add(beam);

      const keystone = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.5, 0.56),
        this.mats.bronzeGold,
      );
      keystone.position.y = archSpringY + archRadius + 0.08;
      archGroup.add(keystone);

      this.worldGroup.add(archGroup);
    }

    // 4. Spawn Courtyard Floor Medallion & Landmark Torch Brazier ahead
    const spawnRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.15, 24),
      this.mats.bronzeGold,
    );
    spawnRing.rotation.x = -Math.PI / 2;
    spawnRing.position.set(layout.spawn.worldX, 0.025, layout.spawn.worldZ);
    this.worldGroup.add(spawnRing);

    const aheadVec = DIR_VEC[layout.spawn.facingDir];
    const introBrazier = createStoneBrazier(this.mats);
    introBrazier.group.position.set(
      layout.spawn.worldX + aheadVec.dx * 3.8 + -aheadVec.dz * 1.25,
      0,
      layout.spawn.worldZ + aheadVec.dz * 3.8 + aheadVec.dx * 1.25,
    );
    this.worldGroup.add(introBrazier.group);
    this.animatedFlames.push(introBrazier.flame);
    this.brazierPositions.push(
      new THREE.Vector3(introBrazier.group.position.x, 1.8, introBrazier.group.position.z),
    );

    // 5. Monumental Exit Seal Gate + Sunlit Escape Courtyard Terrace Beyond!
    const exitGate = createExitSealGate(this.mats, layout.cellSize, wallH);
    const outVec = DIR_VEC[layout.exit.outwardDir];
    exitGate.group.position.set(layout.exit.gateWorldX, 0, layout.exit.gateWorldZ);
    // Rotate so front sockets face inward toward the player approaching from exit cell
    const gateRotY: Record<Direction, number> = {
      n: 0,
      s: Math.PI,
      e: -Math.PI / 2,
      w: Math.PI / 2,
    };
    exitGate.group.rotation.y = gateRotY[layout.exit.outwardDir];
    this.worldGroup.add(exitGate.group);
    this.exitGateAssembly = exitGate;
    this.brazierPositions.push(new THREE.Vector3(layout.exit.worldX, 2.5, layout.exit.worldZ));

    // Sunlit Escape Terrace outside the gate (twin obelisks + golden sanctuary ring)
    const terraceGroup = new THREE.Group();
    terraceGroup.position.set(layout.exit.escapeZoneX, 0, layout.exit.escapeZoneZ);
    const terracePad = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.5, 0.14, 24),
      this.mats.terraceFloor,
    );
    terracePad.position.y = 0.04;
    terracePad.receiveShadow = true;
    terraceGroup.add(terracePad);

    const goalRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.45, 0.08, 8, 24),
      this.mats.bronzeGold,
    );
    goalRing.rotation.x = Math.PI / 2;
    goalRing.position.y = 0.14;
    terraceGroup.add(goalRing);

    // Twin sunlit celebration obelisks
    const obeliskGeo = new THREE.CylinderGeometry(0.12, 0.42, 4.6, 4);
    for (const s of [-1, 1]) {
      const ob = new THREE.Mesh(obeliskGeo, this.mats.stoneTrim);
      ob.position.set(
        -outVec.dz * s * 2.4 + outVec.dx * 1.4,
        2.3,
        outVec.dx * s * 2.4 + outVec.dz * 1.4,
      );
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), this.mats.bronzeGold);
      tip.position.set(ob.position.x, 4.82, ob.position.z);
      terraceGroup.add(ob, tip);
    }
    this.worldGroup.add(terraceGroup);

    // 6. Richly Stocked Dead-End Alcoves ("死胡同里面有好多东西")
    for (const room of layout.deadEnds) {
      const roomGroup = new THREE.Group();
      roomGroup.position.set(room.worldX, 0, room.worldZ);
      // Orient local -Z toward the closed back wall (opposite openingDir)
      const backRotY: Record<Direction, number> = {
        s: 0, // enters from south (+Z), faces north (-Z)
        n: Math.PI,
        w: -Math.PI / 2,
        e: Math.PI / 2,
      };
      roomGroup.rotation.y = backRotY[room.openingDir];

      // Subtle floor stone rug/slab framing the alcove
      const alcovePad = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.04, 3.2),
        this.mats.stoneTrim,
      );
      alcovePad.position.y = 0.02;
      alcovePad.receiveShadow = true;
      roomGroup.add(alcovePad);

      if (room.theme === 'altar') {
        const altar = createStoneAltarPedestal(this.mats);
        altar.position.set(0, 0, -0.65);
        roomGroup.add(altar);

        const c1 = createWoodenCrate(this.mats, 0.72);
        c1.position.set(1.18, 0, -1.05);
        c1.rotation.y = 0.25;
        const c2 = createWoodenCrate(this.mats, 0.56);
        c2.position.set(1.15, 0.72, -1.08);
        c2.rotation.y = -0.3;
        const amp1 = createTerracottaAmphora(this.mats, 1.05);
        amp1.position.set(-1.18, 0, -1.1);
        const amp2 = createTerracottaAmphora(this.mats, 0.78);
        amp2.position.set(-1.35, 0, -0.45);
        const brazier = createStoneBrazier(this.mats);
        brazier.group.position.set(-1.15, 0, 0.75);
        this.animatedFlames.push(brazier.flame);
        roomGroup.add(c1, c2, amp1, amp2, brazier.group);
      } else if (room.theme === 'scholar') {
        const desk = createScholarDesk(this.mats);
        desk.position.set(0, 0, -0.78);
        roomGroup.add(desk);

        const shelf = createPotionShelf(this.mats);
        shelf.position.set(-1.42, 0, -0.1);
        shelf.rotation.y = Math.PI / 2;
        const barrel = createOakBarrel(this.mats, 0.85);
        barrel.position.set(1.28, 0, -1.05);
        const crate = createWoodenCrate(this.mats, 0.62);
        crate.position.set(1.3, 0, -0.15);
        crate.rotation.y = 0.4;
        const amp = createTerracottaAmphora(this.mats, 0.86);
        amp.position.set(1.22, 0, 0.68);
        roomGroup.add(shelf, barrel, crate, amp);
      } else if (room.theme === 'vault') {
        const chest = createCipherChest(this.mats);
        chest.group.position.set(0, 0, -0.75);
        roomGroup.add(chest.group);
        this.chestAssembly = { lidPivot: chest.lidPivot, innerGlow: chest.innerGlow };

        const b1 = createOakBarrel(this.mats, 0.94);
        b1.position.set(-1.26, 0, -1.05);
        const b2 = createOakBarrel(this.mats, 0.86);
        b2.position.set(-1.32, 0, -0.2);
        const c1 = createWoodenCrate(this.mats, 0.76);
        c1.position.set(1.22, 0, -0.96);
        c1.rotation.y = -0.22;
        const c2 = createWoodenCrate(this.mats, 0.52);
        c2.position.set(1.24, 0.76, -0.98);
        c2.rotation.y = 0.35;
        const brazier = createStoneBrazier(this.mats);
        brazier.group.position.set(1.2, 0, 0.62);
        this.animatedFlames.push(brazier.flame);
        roomGroup.add(b1, b2, c1, c2, brazier.group);
      } else if (room.theme === 'artisan') {
        const bench = createArtisanWorkbench(this.mats);
        bench.position.set(0, 0, -0.82);
        const c1 = createWoodenCrate(this.mats, 0.72);
        c1.position.set(-1.18, 0, -0.68);
        const c2 = createWoodenCrate(this.mats, 0.64);
        c2.position.set(1.26, 0, -0.96);
        const barrel = createOakBarrel(this.mats, 0.9);
        barrel.position.set(1.3, 0, 0.05);
        const amp = createTerracottaAmphora(this.mats, 0.92);
        amp.position.set(-1.28, 0, 0.45);
        roomGroup.add(bench, c1, c2, barrel, amp);
      } else if (room.theme === 'apothecary') {
        const shelf = createPotionShelf(this.mats);
        shelf.position.set(0.32, 0, -1.25);
        const b1 = createOakBarrel(this.mats, 0.88);
        b1.position.set(-1.2, 0, -1.0);
        const amp1 = createTerracottaAmphora(this.mats, 1.0);
        amp1.position.set(-1.32, 0, -0.1);
        const amp2 = createTerracottaAmphora(this.mats, 0.74);
        amp2.position.set(1.3, 0, -0.55);
        const crate = createWoodenCrate(this.mats, 0.68);
        crate.position.set(1.24, 0, 0.35);
        crate.rotation.y = 0.3;
        roomGroup.add(shelf, b1, amp1, amp2, crate);
      } else if (room.theme === 'well') {
        const well = createOldStoneWell(this.mats);
        well.position.set(-0.22, 0, -0.45);
        const amp = createTerracottaAmphora(this.mats, 0.95);
        amp.position.set(1.25, 0, -1.1);
        const barrel = createOakBarrel(this.mats, 0.82);
        barrel.position.set(1.32, 0, -0.2);
        const crate = createWoodenCrate(this.mats, 0.62);
        crate.position.set(-1.32, 0, 0.65);
        const brazier = createStoneBrazier(this.mats);
        brazier.group.position.set(1.12, 0, 0.88);
        this.animatedFlames.push(brazier.flame);
        roomGroup.add(well, amp, barrel, crate, brazier.group);
      } else {
        // Extra stash dead ends are also richly cluttered!
        const c1 = createWoodenCrate(this.mats, 0.82);
        c1.position.set(-0.65, 0, -0.95);
        c1.rotation.y = 0.18;
        const c2 = createWoodenCrate(this.mats, 0.56);
        c2.position.set(-0.62, 0.82, -0.98);
        c2.rotation.y = -0.35;
        const b1 = createOakBarrel(this.mats, 0.92);
        b1.position.set(0.88, 0, -1.02);
        const b2 = createOakBarrel(this.mats, 0.82);
        b2.position.set(1.28, 0, -0.25);
        const amp1 = createTerracottaAmphora(this.mats, 0.96);
        amp1.position.set(-1.26, 0, -0.15);
        const pedestal = createStoneAltarPedestal(this.mats);
        pedestal.scale.set(0.65, 0.62, 0.65);
        pedestal.position.set(0.05, 0, -0.72);
        roomGroup.add(c1, c2, b1, b2, amp1, pedestal);
      }

      this.brazierPositions.push(new THREE.Vector3(room.worldX, 2.2, room.worldZ));
      this.worldGroup.add(roomGroup);
    }

    // 7. Spawn floating/placed interactive 3D models
    for (const item of layout.interactables) {
      if (item.kind === 'chest' || item.kind === 'exit_gate') continue;
      const model = createInteractableModel(item, this.mats);
      model.position.set(item.worldX, item.worldY, item.worldZ);
      model.userData = { baseY: item.worldY, phase: Math.random() * Math.PI * 2, kind: item.kind };
      this.worldGroup.add(model);
      this.itemMeshes.set(item.id, model);
    }

    // 8. Seed ambient floating golden dust motes across the labyrinth
    const count = this.dustInstanced.count;
    for (let i = 0; i < count; i++) {
      this.dustData[i * 4 + 0] = Math.random() * worldW;
      this.dustData[i * 4 + 1] = 0.6 + Math.random() * (wallH - 0.6);
      this.dustData[i * 4 + 2] = Math.random() * worldD;
      this.dustData[i * 4 + 3] = Math.random() * Math.PI * 2;
    }
  }

  public resetPlayerToSpawn(): void {
    this.playerX = this.layout.spawn.worldX;
    this.playerZ = this.layout.spawn.worldZ;
    this.yaw = this.layout.spawn.yaw;
    this.pitch = 0;
    this.velX = 0;
    this.velZ = 0;
    this.strideAccum = 0;
    this.bobPhase = 0;
    this.escapeTriggered = false;
    this.keys.clear();
    this.camera.position.set(this.playerX, 1.66, this.playerZ);
    _euler.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);
  }

  public setPhase(phase: GamePhase): void {
    const prev = this.phase;
    this.phase = phase;
    if (phase === 'playing') {
      this.keys.clear();
      if (prev === 'title') {
        this.resetPlayerToSpawn();
        this.pushDiscoveryCheck(true);
      }
    } else {
      this.keys.clear();
      this.isDragging = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    }
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
    if (open) {
      this.keys.clear();
      this.isDragging = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    }
  }

  public syncCollectedState(
    collectedIds: string[],
    relics: Record<RelicId, boolean>,
    chestUnlocked: boolean,
    exitUnlocked: boolean,
    hasLantern: boolean,
  ): void {
    this.collectedIds = new Set(collectedIds);
    this.hasLantern = hasLantern;

    // Hide collected meshes
    for (const [id, mesh] of this.itemMeshes.entries()) {
      const wasVisible = mesh.visible;
      const nowVisible = !this.collectedIds.has(id);
      if (wasVisible && !nowVisible) {
        this.spawnBurst(mesh.position.x, mesh.position.y, mesh.position.z);
      }
      mesh.visible = nowVisible;
    }

    // Chest unlock transition
    if (chestUnlocked && !this.chestUnlocked && this.chestAssembly) {
      this.chestAssembly.innerGlow.visible = true;
      const chestItem = this.layout.interactables.find((i) => i.kind === 'chest');
      if (chestItem) {
        this.spawnBurst(chestItem.worldX, chestItem.worldY + 0.3, chestItem.worldZ);
      }
    }
    this.chestUnlocked = chestUnlocked;

    // Exit gate unlock & socket glow update
    if (exitUnlocked && !this.exitUnlocked) {
      this.cameraShake = 0.55;
      this.spawnBurst(this.layout.exit.gateWorldX, 2.2, this.layout.exit.gateWorldZ);
    }
    this.exitUnlocked = exitUnlocked;

    if (this.exitGateAssembly) {
      const { sun_key, moon_key, star_crystal } = this.exitGateAssembly.socketMeshes;
      this.setSocketGlow(sun_key, relics.sun_key, 0xffbf40, 0xff9214);
      this.setSocketGlow(moon_key, relics.moon_key, 0xd8ecff, 0x7cb8ff);
      this.setSocketGlow(star_crystal, relics.star_crystal, 0x62f0ff, 0x20c8f0);
    }
  }

  private setSocketGlow(
    mesh: THREE.Mesh,
    active: boolean,
    colorHex: number,
    emissiveHex: number,
  ): void {
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (active) {
      mat.color.setHex(colorHex);
      mat.emissive.setHex(emissiveHex);
      mat.emissiveIntensity = 1.4;
    } else {
      mat.color.setHex(0x3b352d);
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0;
    }
  }

  public setVirtualInput(input: Partial<VirtualInputState>): void {
    this.virtualInput = { ...this.virtualInput, ...input };
  }

  public triggerInteract(): void {
    if (this.phase !== 'playing' || this.modalOpen) return;
    if (this.currentTarget) {
      this.callbacks.onInteractRequest(this.currentTarget);
    }
  }

  private spawnBurst(x: number, y: number, z: number): void {
    const count = this.burstInstanced.count;
    for (let i = 0; i < 18; i++) {
      const idx = (this.burstCursor % count) * 7;
      this.burstCursor++;
      const angle = Math.random() * Math.PI * 2;
      const spd = 0.7 + Math.random() * 1.9;
      this.burstData[idx + 0] = x;
      this.burstData[idx + 1] = y;
      this.burstData[idx + 2] = z;
      this.burstData[idx + 3] = Math.cos(angle) * spd;
      this.burstData[idx + 4] = 1.1 + Math.random() * 1.8;
      this.burstData[idx + 5] = Math.sin(angle) * spd;
      this.burstData[idx + 6] = 0.75 + Math.random() * 0.45;
    }
  }

  private pushDiscoveryCheck(force = false): void {
    const cellCoords = worldToCell(
      this.playerX,
      this.playerZ,
      this.layout.cols,
      this.layout.rows,
      this.layout.cellSize,
    );
    if (!cellCoords) return;
    const key = `${cellCoords.cx},${cellCoords.cz}`;
    if (!force && key === this.lastDiscoveredCell) return;
    this.lastDiscoveredCell = key;

    const visibleKeys = getVisibleCellsFromPosition(this.layout, this.playerX, this.playerZ);
    const deadEnd = this.layout.deadEnds.find(
      (d) => d.cx === cellCoords.cx && d.cz === cellCoords.cz,
    );
    this.callbacks.onDiscoverCells(visibleKeys, deadEnd ? deadEnd.id : null);
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('mousemove', this.onMouseMove);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onCanvasPointerDown);
    window.addEventListener('pointerup', this.onCanvasPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.phase !== 'playing' || this.modalOpen) return;

    if ((e.code === 'KeyE' || e.code === 'KeyF') && !e.repeat) {
      e.preventDefault();
      this.triggerInteract();
      return;
    }

    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onWindowBlur = (): void => {
    this.keys.clear();
    this.isDragging = false;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.keys.clear();
      this.isDragging = false;
    }
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.callbacks.onPointerLockChange(this.pointerLocked);
  };

  private onCanvasPointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing' || this.modalOpen) return;
    if (e.button !== 0) return;

    // If looking directly at an interactable, left click interacts right away!
    if (this.currentTarget) {
      this.triggerInteract();
      return;
    }

    this.isDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onCanvasPointerUp = (): void => {
    this.isDragging = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || this.modalOpen) return;

    if (this.pointerLocked) {
      this.yaw -= e.movementX * 0.0024;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - e.movementY * 0.0022,
        -1.08,
        1.15,
      );
      return;
    }

    if (this.isDragging) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.yaw -= dx * 0.0045;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0038, -1.08, 1.15);
    }
  };

  public requestPointerLock(): void {
    if (this.phase === 'playing' && !this.modalOpen) {
      this.renderer.domElement.requestPointerLock?.();
    }
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.running) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private updateSimulation(dt: number, elapsedSec: number): void {
    // Animate flames gently
    for (let i = 0; i < this.animatedFlames.length; i++) {
      const f = this.animatedFlames[i];
      const wobble = 1 + Math.sin(elapsedSec * 9.5 + i * 2.1) * 0.14;
      f.scale.set(1, wobble, 1);
      f.rotation.y = elapsedSec * 1.4 + i;
    }

    // Anchor single dynamic brazier point light to the nearest alcove/brazier for crisp warm glow
    if (this.brazierPositions.length > 0) {
      let bestPos = this.brazierPositions[0];
      let bestD2 = Infinity;
      const refX = this.phase === 'title' ? this.camera.position.x : this.playerX;
      const refZ = this.phase === 'title' ? this.camera.position.z : this.playerZ;
      for (let i = 0; i < this.brazierPositions.length; i++) {
        const bp = this.brazierPositions[i];
        const dx = bp.x - refX;
        const dz = bp.z - refZ;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestPos = bp;
        }
      }
      this.nearestBrazierLight.position.copy(bestPos);
      this.nearestBrazierLight.intensity = 1.9 + Math.sin(elapsedSec * 7.2) * 0.25;
    }

    // Animate collectibles bobbing & slowly spinning
    for (const mesh of this.itemMeshes.values()) {
      if (!mesh.visible) continue;
      if (mesh.userData.kind === 'inspect') continue;
      const baseY = mesh.userData.baseY as number;
      const ph = mesh.userData.phase as number;
      mesh.position.y = baseY + Math.sin(elapsedSec * 2.2 + ph) * 0.07;
      mesh.rotation.y = elapsedSec * 0.9 + ph;
    }

    // Animate hinged chest lid opening
    if (this.chestUnlocked && this.chestOpenProgress < 1 && this.chestAssembly) {
      this.chestOpenProgress = Math.min(1, this.chestOpenProgress + dt * 2.1);
      const eased = 1 - Math.pow(1 - this.chestOpenProgress, 3);
      this.chestAssembly.lidPivot.rotation.x = -eased * 1.48;
    }

    // Animate Exit Seal Gate twin doors swinging outward
    if (this.exitUnlocked && this.doorOpenProgress < 1 && this.exitGateAssembly) {
      this.doorOpenProgress = Math.min(1, this.doorOpenProgress + dt * 0.85);
      const eased = 1 - Math.pow(1 - this.doorOpenProgress, 3);
      this.exitGateAssembly.leftDoorPivot.rotation.y = -eased * 1.52;
      this.exitGateAssembly.rightDoorPivot.rotation.y = eased * 1.52;
    }

    // Update ambient floating sunbeam dust
    const dustCount = this.dustInstanced.count;
    for (let i = 0; i < dustCount; i++) {
      const x = this.dustData[i * 4 + 0];
      const y = this.dustData[i * 4 + 1] + Math.sin(elapsedSec * 0.7 + this.dustData[i * 4 + 3]) * 0.16;
      const z = this.dustData[i * 4 + 2];
      _dummy.position.set(x, y, z);
      _dummy.rotation.set(elapsedSec * 0.5, elapsedSec * 0.3, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      this.dustInstanced.setMatrixAt(i, _dummy.matrix);
    }
    this.dustInstanced.instanceMatrix.needsUpdate = true;

    // Update pickup burst particles
    const burstCount = this.burstInstanced.count;
    for (let i = 0; i < burstCount; i++) {
      const idx = i * 7;
      const life = this.burstData[idx + 6];
      if (life > 0) {
        this.burstData[idx + 0] += this.burstData[idx + 3] * dt;
        this.burstData[idx + 1] += this.burstData[idx + 4] * dt;
        this.burstData[idx + 2] += this.burstData[idx + 5] * dt;
        this.burstData[idx + 4] -= 3.2 * dt;
        this.burstData[idx + 6] = Math.max(0, life - dt);
        _dummy.position.set(
          this.burstData[idx + 0],
          this.burstData[idx + 1],
          this.burstData[idx + 2],
        );
        _dummy.scale.setScalar(Math.max(0.001, this.burstData[idx + 6]));
      } else {
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.001);
      }
      _dummy.updateMatrix();
      this.burstInstanced.setMatrixAt(i, _dummy.matrix);
    }
    this.burstInstanced.instanceMatrix.needsUpdate = true;

    // Title screen live world camera tour (sweeping above walls with twilight sky & sunlit stone)
    if (this.phase === 'title') {
      this.titleAngle += dt * 0.14;
      const cx = (this.layout.cols * this.layout.cellSize) / 2;
      const cz = (this.layout.rows * this.layout.cellSize) / 2;
      const rad = this.layout.cols * this.layout.cellSize * 0.4;
      this.camera.position.set(
        cx + Math.cos(this.titleAngle) * rad,
        6.4 + Math.sin(this.titleAngle * 1.3) * 0.8,
        cz + Math.sin(this.titleAngle) * rad,
      );
      this.camera.lookAt(
        cx + Math.cos(this.titleAngle + 0.75) * 4.5,
        3.2,
        cz + Math.sin(this.titleAngle + 0.75) * 4.5,
      );
      this.carryLight.position.set(cx, 5, cz);
      return;
    }

    if (this.phase !== 'playing') return;

    // Playing simulation
    this.pendingHudTime += dt;

    if (!this.modalOpen) {
      // Smooth turning from ArrowLeft/ArrowRight, Q, or virtual turn pad
      let turnInput = this.virtualInput.turn;
      if (this.keys.has('ArrowLeft') || this.keys.has('KeyQ')) turnInput += 1;
      if (this.keys.has('ArrowRight')) turnInput -= 1;
      this.yaw += turnInput * 2.15 * dt;

      let fwdInput = this.virtualInput.forward;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwdInput += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwdInput -= 1;

      let strafeInput = this.virtualInput.strafe;
      if (this.keys.has('KeyD')) strafeInput += 1;
      if (this.keys.has('KeyA')) strafeInput -= 1;

      const mag = Math.hypot(fwdInput, strafeInput);
      if (mag > 1) {
        fwdInput /= mag;
        strafeInput /= mag;
      }

      const speed = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 5.6 : 4.25;
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);

      const targetVx = (-sinY * fwdInput + cosY * strafeInput) * speed;
      const targetVz = (-cosY * fwdInput - sinY * strafeInput) * speed;

      const accel = 1 - Math.exp(-13 * dt);
      this.velX += (targetVx - this.velX) * accel;
      this.velZ += (targetVz - this.velZ) * accel;

      const nextPos = resolvePlayerMovement(
        this.playerX,
        this.playerZ,
        this.playerX + this.velX * dt,
        this.playerZ + this.velZ * dt,
        this.layout.walls,
        this.exitUnlocked,
      );

      const movedDist = Math.hypot(nextPos.x - this.playerX, nextPos.z - this.playerZ);
      this.playerX = nextPos.x;
      this.playerZ = nextPos.z;

      if (movedDist > 0.002) {
        this.strideAccum += movedDist;
        this.bobPhase += movedDist * 2.9;
        if (this.strideAccum >= 1.75) {
          this.strideAccum = 0;
          this.audio.playStep();
        }
      }
    } else {
      this.velX = 0;
      this.velZ = 0;
    }

    // Camera shake decay
    this.cameraShake = Math.max(0, this.cameraShake - dt * 1.15);
    const shakeAmt = this.cameraShake * this.cameraShake * 0.06;
    const shakeX = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
    const shakeY = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;

    const bobOffset = Math.sin(this.bobPhase) * 0.048 * Math.min(1, Math.hypot(this.velX, this.velZ) / 3.5);
    this.camera.position.set(this.playerX + shakeX, 1.66 + bobOffset + shakeY, this.playerZ);
    _euler.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);

    // Update player carry-light
    this.carryLight.position.set(this.playerX, 2.0, this.playerZ);
    this.carryLight.intensity = this.hasLantern ? 2.15 : 0.95;
    this.carryLight.distance = this.hasLantern ? 14.5 : 10.5;

    // Fog-of-war cell discovery & dead-end tracking
    this.pushDiscoveryCheck(false);

    // Proximity + gaze targeting for interactables
    const target = this.modalOpen
      ? null
      : findTargetedInteractable(
          this.playerX,
          this.playerZ,
          this.yaw,
          this.layout.interactables,
          this.collectedIds,
          this.exitUnlocked,
        );
    if ((target?.id ?? null) !== (this.currentTarget?.id ?? null)) {
      this.currentTarget = target;
      this.callbacks.onTargetChange(target);
    }

    // Check if player walked out through unlocked Exit Gate into sunlit Escape Terrace
    if (
      !this.escapeTriggered &&
      isPlayerInEscapeZone(this.playerX, this.playerZ, this.layout, this.exitUnlocked)
    ) {
      this.escapeTriggered = true;
      this.callbacks.onEscapeReached();
    }

    // Throttled HUD position/timer sync (~8 Hz, never 60 Hz React setState)
    if (elapsedSec - this.lastHudPush >= 0.12) {
      this.lastHudPush = elapsedSec;
      const deltaT = this.pendingHudTime;
      this.pendingHudTime = 0;
      this.callbacks.onPlayerMoveHud(this.playerX, this.playerZ, this.yaw, deltaT);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!this.running) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private tick = (): void => {
    if (!this.running) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimeMs) / 1000;
    this.lastTimeMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.updateSimulation(dt, now / 1000);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('pointerup', this.onCanvasPointerUp);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onCanvasPointerDown);
    dom.removeEventListener('webglcontextlost', this.onContextLost);

    this.mats.dispose();
    this.skyTex?.dispose();
    this.dustInstanced.geometry.dispose();
    (this.dustInstanced.material as THREE.Material).dispose();
    this.burstInstanced.geometry.dispose();
    (this.burstInstanced.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
