import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  FootballEngine,
  GOAL_DEPTH,
  GOAL_HEIGHT_Z,
  GOAL_W,
  Match3DSnapshot,
  PITCH_H,
  PITCH_W,
  SimPlayer,
} from "./engine";

export type CameraMode3D = "TV" | "ACTION" | "TACTICAL";

// World-space conversion: 1050x680 virtual units -> 105m x 68m FIFA pitch
const S = 0.1;
const W = PITCH_W * S; // 105
const D = PITCH_H * S; // 68
const GOAL_W_3D = GOAL_W * S; // 14.8
const GOAL_D_3D = GOAL_DEPTH * S; // 4.2
const GOAL_H_3D = GOAL_HEIGHT_Z * S; // 5.6
const BALL_R_3D = 0.56;

// Reusable module-scope math objects (zero GC per frame)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _camLookCurrent = new THREE.Vector3(0, 0, 0);
const _axis = new THREE.Vector3();
const _qSpin = new THREE.Quaternion();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

interface PlayerRig {
  id: string;
  team: "HOME" | "AWAY";
  isGk: boolean;
  root: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  selectionRing: THREE.Mesh;
  chevron: THREE.Mesh;
  nameSprite: THREE.Sprite;
  labelCanvas: HTMLCanvasElement;
  labelTex: THREE.CanvasTexture;
  jerseyMat: THREE.MeshStandardMaterial;
  lastLabel: string;
  shadow: THREE.Mesh;
}

interface NetData {
  geo: THREE.BufferGeometry;
  basePositions: Float32Array;
  side: "LEFT" | "RIGHT";
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") || probe.getContext("webgl");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function toWorldX(x: number): number {
  return (x - PITCH_W / 2) * S;
}
function toWorldZ(y: number): number {
  return (y - PITCH_H / 2) * S;
}
function toWorldY(z: number): number {
  return Math.max(0, z * S);
}

function createPitchTexture(maxAniso: number): THREE.CanvasTexture {
  const cw = 2048;
  const ch = 1326;
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d")!;

  // Rich stadium outer grass + alternating mowed emerald stripes
  ctx.fillStyle = "#165E35";
  ctx.fillRect(0, 0, cw, ch);

  const stripes = 16;
  const stripeW = cw / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#1C7642" : "#156336";
    ctx.fillRect(i * stripeW, 0, stripeW + 1, ch);
  }

  // Subtle cross-cut turf sheen stripes
  ctx.globalAlpha = 0.08;
  const rows = 10;
  const rowH = ch / rows;
  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = r % 2 === 0 ? "#FFFFFF" : "#000000";
    ctx.fillRect(0, r * rowH, cw, rowH);
  }

  // Fine organic grass grain speckles
  ctx.globalAlpha = 0.06;
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#86EFAC" : "#052E16";
    const gx = (i * 7919) % cw;
    const gy = (i * 3571) % ch;
    ctx.fillRect(gx, gy, 2, 3);
  }
  ctx.globalAlpha = 1;

  // Pitch chalk markings (exact proportions matching engine.ts)
  const sx = cw / PITCH_W;
  const sy = ch / PITCH_H;
  ctx.strokeStyle = "rgba(255,255,255,0.92)";
  ctx.fillStyle = "rgba(255,255,255,0.94)";
  ctx.lineWidth = 4.2;

  const pad = 4;
  ctx.strokeRect(pad, pad, cw - pad * 2, ch - pad * 2);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(cw / 2, pad);
  ctx.lineTo(cw / 2, ch - pad);
  ctx.stroke();

  // Center circle & spot
  ctx.beginPath();
  ctx.arc(cw / 2, ch / 2, 88 * sx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cw / 2, ch / 2, 6, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes & 6-yard boxes
  const penW = 162 * sx;
  const penH = 340 * sy;
  const penY = (ch - penH) / 2;
  ctx.strokeRect(pad, penY, penW, penH);
  ctx.strokeRect(cw - pad - penW, penY, penW, penH);

  const sixW = 58 * sx;
  const sixH = 190 * sy;
  const sixY = (ch - sixH) / 2;
  ctx.strokeRect(pad, sixY, sixW, sixH);
  ctx.strokeRect(cw - pad - sixW, sixY, sixW, sixH);

  // Penalty spots
  const spotDist = 112 * sx;
  ctx.beginPath();
  ctx.arc(spotDist, ch / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cw - spotDist, ch / 2, 5, 0, Math.PI * 2);
  ctx.fill();

  // Penalty D arcs
  ctx.beginPath();
  ctx.arc(spotDist, ch / 2, 82 * sx, -0.68, 0.68);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cw - spotDist, ch / 2, 82 * sx, Math.PI - 0.68, Math.PI + 0.68);
  ctx.stroke();

  // Corner arcs
  const cr = 22;
  ctx.beginPath();
  ctx.arc(pad, pad, cr, 0, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cw - pad, pad, cr, Math.PI / 2, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cw - pad, ch - pad, cr, Math.PI, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pad, ch - pad, cr, Math.PI * 1.5, Math.PI * 2);
  ctx.stroke();

  // Subtle center pitch watermark shadow inside center circle
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cw / 2, ch / 2, 58 * sx, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function createBallTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#F8FAFC";
  ctx.fillRect(0, 0, 512, 256);

  // Classic Champions-style geometric star/pentagon panels
  ctx.fillStyle = "#0F172A";
  const drawHex = (cx: number, cy: number, r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  };

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 6; col++) {
      const cx = col * 86 + (row % 2 === 0 ? 43 : 0);
      const cy = row * 68 + 26;
      drawHex(cx, cy, 22, (row + col) % 2 === 0 ? "#0F172A" : "#10B981");
    }
  }
  // Fine metallic seam lines
  ctx.strokeStyle = "#CBD5E1";
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function createAdBoardTexture(homeCode: string, awayCode: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 96;
  const ctx = c.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, "#051923");
  grad.addColorStop(0.25, "#065F46");
  grad.addColorStop(0.5, "#0F172A");
  grad.addColorStop(0.75, "#78350F");
  grad.addColorStop(1, "#051923");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 96);

  ctx.fillStyle = "#10B981";
  ctx.fillRect(0, 0, 1024, 5);
  ctx.fillRect(0, 91, 1024, 5);

  ctx.font = "900 44px system-ui, -apple-system, sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#F8FAFC";
  ctx.fillText("ELITE FC 27", 28, 50);
  ctx.fillStyle = "#FCD34D";
  ctx.fillText(`${homeCode} vs ${awayCode}`, 332, 50);
  ctx.fillStyle = "#34D399";
  ctx.fillText("120 GRL MAX", 640, 50);
  ctx.fillStyle = "#38BDF8";
  ctx.fillText("★", 962, 50);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.needsUpdate = true;
  return tex;
}

function createNetTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = "rgba(255,255,255,0.72)";
  ctx.lineWidth = 3;
  const step = 16;
  for (let i = 0; i <= 128; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(128, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3);
  tex.needsUpdate = true;
  return tex;
}

function createSoftShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, "rgba(0,0,0,0.58)");
  grad.addColorStop(0.55, "rgba(0,0,0,0.22)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createSkyDomeTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 2;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#030A14");
  grad.addColorStop(0.32, "#07182B");
  grad.addColorStop(0.56, "#0F2940");
  grad.addColorStop(0.75, "#1E3A5F");
  grad.addColorStop(0.88, "#102836");
  grad.addColorStop(1, "#07121A");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class Match3DRenderer {
  private container: HTMLElement;
  private engine: FootballEngine;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private cameraMode: CameraMode3D = "TV";

  private frameId = 0;
  private destroyed = false;
  private lastTs = 0;
  private elapsed = 0;

  private playerRigs = new Map<string, PlayerRig>();
  private ballMesh!: THREE.Mesh;
  private ballShadow!: THREE.Mesh;
  private trailMeshes: THREE.Mesh[] = [];
  private reticleMesh!: THREE.Mesh;
  private aimArrow!: THREE.Group;
  private aimShaft!: THREE.Mesh;
  private aimHead!: THREE.Mesh;
  private shockwaveMeshes: THREE.Mesh[] = [];
  private particleMesh!: THREE.InstancedMesh;
  private crowdMesh!: THREE.InstancedMesh;
  private crowdBaseData: { x: number; y: number; z: number; phase: number; s: number }[] = [];
  private flagMeshes: THREE.Mesh[] = [];
  private adBoardTex!: THREE.CanvasTexture;
  private nets: NetData[] = [];
  private shadowTex!: THREE.CanvasTexture;
  private sharedRingGeo!: THREE.RingGeometry;
  private sharedChevronGeo!: THREE.ConeGeometry;

  private camInitialized = false;
  private disposables: { dispose: () => void }[] = [];

  constructor(container: HTMLElement, engine: FootballEngine) {
    this.container = container;
    this.engine = engine;
    this.isSoftwareGl = detectSoftwareGl();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a1c2c);
    this.scene.fog = new THREE.FogExp2(0x0a1c2c, 0.0036);

    const rect = container.getBoundingClientRect();
    const width = Math.max(1, rect.width || window.innerWidth);
    const height = Math.max(1, rect.height || window.innerHeight);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 420);
    this.camera.position.set(0, 44, 62);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: "high-performance",
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.renderer.domElement.style.display = "block";
    container.appendChild(this.renderer.domElement);

    // Zero-dependency procedural studio environment map for crisp metallic reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.disposables.push(envTex);
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const snap = engine.getRenderSnapshot();

    this.buildLighting();
    this.buildSkyDome();
    this.buildStadium(maxAniso, snap.homeCode, snap.awayCode);
    this.buildGoals();
    this.buildBallAndFx(maxAniso);
    this.buildPlayers(snap);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener("resize", this.handleResize);
  }

  public setCameraMode(mode: CameraMode3D) {
    this.cameraMode = mode;
  }

  public start() {
    this.lastTs = performance.now();
    const tick = () => {
      if (this.destroyed) return;
      const now = performance.now();
      const dt = Math.min(Math.max((now - this.lastTs) / 1000, 0.001), 0.05);
      this.lastTs = now;
      this.elapsed += dt;

      this.engine.stepSimulation(dt);
      const snap = this.engine.getRenderSnapshot();
      this.syncScene(snap, dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.scheduleAfterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.scheduleAfterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private scheduleAfterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === "function") {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.destroyed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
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

  private handleResize = () => {
    const rect = this.container.getBoundingClientRect();
    const width = Math.max(1, rect.width || window.innerWidth);
    const height = Math.max(1, rect.height || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  };

  private buildLighting() {
    // Cool night sky / deep turf bounce hemisphere light
    const hemi = new THREE.HemisphereLight(0xa5d8ff, 0x163d28, 0.92);
    this.scene.add(hemi);

    // Warm main stadium floodlight key light casting crisp soft shadows
    const key = new THREE.DirectionalLight(0xfff1d6, 2.05);
    key.position.set(28, 66, 42);
    key.castShadow = !this.isSoftwareGl;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 15;
    key.shadow.camera.far = 180;
    key.shadow.camera.left = -66;
    key.shadow.camera.right = 66;
    key.shadow.camera.top = 48;
    key.shadow.camera.bottom = -48;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.03;
    this.scene.add(key);

    // Opposite cool rim fill for athletic silhouette separation
    const rim = new THREE.DirectionalLight(0x93c5fd, 0.85);
    rim.position.set(-40, 38, -48);
    this.scene.add(rim);

    // Subtle pitch-side flood accents
    const accent = new THREE.DirectionalLight(0xe0f2fe, 0.45);
    accent.position.set(0, 22, -62);
    this.scene.add(accent);
  }

  private buildSkyDome() {
    const tex = createSkyDomeTexture();
    const geo = new THREE.SphereGeometry(240, 24, 16);
    const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false });
    const sky = new THREE.Mesh(geo, mat);
    this.scene.add(sky);
    this.disposables.push(tex, geo, mat);
  }

  private buildStadium(maxAniso: number, homeCode: string, awayCode: string) {
    // Extended outer turf / ground apron so stadium never floats in a void
    const outerGeo = new THREE.PlaneGeometry(420, 420);
    const outerMat = new THREE.MeshStandardMaterial({
      color: 0x0b1f16,
      roughness: 0.96,
      metalness: 0.0,
    });
    const outerGround = new THREE.Mesh(outerGeo, outerMat);
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.18;
    outerGround.receiveShadow = true;
    this.scene.add(outerGround);
    this.disposables.push(outerGeo, outerMat);

    // Running-track / stadium concrete apron around pitch
    const apronGeo = new THREE.PlaneGeometry(W + 24, D + 20);
    const apronMat = new THREE.MeshStandardMaterial({
      color: 0x162433,
      roughness: 0.85,
      metalness: 0.08,
    });
    const apron = new THREE.Mesh(apronGeo, apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.05;
    apron.receiveShadow = true;
    this.scene.add(apron);
    this.disposables.push(apronGeo, apronMat);

    // Playable pitch turf plane with sharp procedural mowed stripes & markings
    const pitchTex = createPitchTexture(maxAniso);
    const pitchGeo = new THREE.PlaneGeometry(W, D);
    const pitchMat = new THREE.MeshStandardMaterial({
      map: pitchTex,
      roughness: 0.88,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const pitch = new THREE.Mesh(pitchGeo, pitchMat);
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.y = 0;
    pitch.receiveShadow = true;
    this.scene.add(pitch);
    this.disposables.push(pitchTex, pitchGeo, pitchMat);

    // Soft contact shadow texture shared by players & ball
    this.shadowTex = createSoftShadowTexture();
    this.disposables.push(this.shadowTex);

    // Animated LED perimeter advertising boards
    this.adBoardTex = createAdBoardTexture(homeCode, awayCode);
    const adMat = new THREE.MeshStandardMaterial({
      map: this.adBoardTex,
      emissive: new THREE.Color(0x0d281f),
      emissiveMap: this.adBoardTex,
      emissiveIntensity: 0.55,
      roughness: 0.35,
      metalness: 0.1,
    });
    const adGeoNS = new THREE.BoxGeometry(W + 6, 1.35, 0.35);
    const adGeoEW = new THREE.BoxGeometry(0.35, 1.35, D + 6);
    const adNorth = new THREE.Mesh(adGeoNS, adMat);
    adNorth.position.set(0, 0.65, -D / 2 - 4.5);
    const adSouth = new THREE.Mesh(adGeoNS, adMat);
    adSouth.position.set(0, 0.65, D / 2 + 4.5);
    const adWest = new THREE.Mesh(adGeoEW, adMat);
    adWest.position.set(-W / 2 - 6.2, 0.65, 0);
    const adEast = new THREE.Mesh(adGeoEW, adMat);
    adEast.position.set(W / 2 + 6.2, 0.65, 0);
    this.scene.add(adNorth, adSouth, adWest, adEast);
    this.disposables.push(this.adBoardTex, adMat, adGeoNS, adGeoEW);

    // Corner flags (4 poles + fluttering pennants)
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.09, 2.2, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const flagGeo = new THREE.PlaneGeometry(0.95, 0.65, 4, 1);
    flagGeo.translate(0.475, 0, 0);
    const flagMat = new THREE.MeshStandardMaterial({
      color: 0xf5c542,
      roughness: 0.6,
      side: THREE.DoubleSide,
    });
    const corners: [number, number][] = [
      [-W / 2, -D / 2],
      [W / 2, -D / 2],
      [-W / 2, D / 2],
      [W / 2, D / 2],
    ];
    for (const [cx, cz] of corners) {
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(cx, 1.1, cz);
      const flag = new THREE.Mesh(flagGeo, flagMat);
      flag.position.set(cx, 1.82, cz);
      this.scene.add(pole, flag);
      this.flagMeshes.push(flag);
    }
    this.disposables.push(poleGeo, poleMat, flagGeo, flagMat);

    // 4-sided Multi-Tiered Stadium Grandstands (kept lower on +Z near side so TV camera never gets blocked!)
    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x162230,
      roughness: 0.88,
      metalness: 0.08,
    });
    const stepMat = new THREE.MeshStandardMaterial({
      color: 0x1f3044,
      roughness: 0.78,
      metalness: 0.12,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.28,
      metalness: 0.82,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x0f1a28,
      roughness: 0.45,
      metalness: 0.55,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0e4260,
      emissiveIntensity: 0.4,
      roughness: 0.15,
      metalness: 0.85,
    });
    this.disposables.push(concreteMat, stepMat, steelMat, roofMat, glassMat);

    const buildStand = (
      x: number,
      z: number,
      rotY: number,
      length: number,
      tiers: number,
      withRoof: boolean
    ) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rotY;

      for (let t = 0; t < tiers; t++) {
        const h = 1.65;
        const depth = 2.4;
        const geo = new THREE.BoxGeometry(length, h, depth);
        const mesh = new THREE.Mesh(geo, t % 2 === 0 ? concreteMat : stepMat);
        mesh.position.set(0, h * 0.5 + t * 1.5, -t * 2.1);
        g.add(mesh);
        this.disposables.push(geo);

        // Populate fan positions for InstancedMesh crowd
        const count = Math.floor(length / 2.2);
        for (let i = 0; i < count; i++) {
          if ((i + t) % 2 === 0 && Math.random() < 0.18) continue; // subtle gaps
          const lx = -length / 2 + 1.1 + i * 2.2 + (Math.random() - 0.5) * 0.5;
          const ly = h + t * 1.5 + 0.05;
          const lz = -t * 2.1 + (Math.random() - 0.5) * 0.8;
          _vA.set(lx, ly, lz).applyAxisAngle(_axis.set(0, 1, 0), rotY).add(g.position);
          this.crowdBaseData.push({
            x: _vA.x,
            y: _vA.y,
            z: _vA.z,
            phase: Math.random() * Math.PI * 2,
            s: 0.85 + Math.random() * 0.3,
          });
        }
      }

      if (withRoof) {
        const topY = tiers * 1.5 + 2.8;
        const skyGeo = new THREE.BoxGeometry(length, 1.3, 0.8);
        const skyStrip = new THREE.Mesh(skyGeo, glassMat);
        skyStrip.position.set(0, topY - 1.7, -(tiers - 1) * 2.1);
        g.add(skyStrip);

        const roofGeo = new THREE.BoxGeometry(length + 4, 0.65, tiers * 2.1 + 7);
        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.position.set(0, topY + 2.2, -(tiers - 1) * 1.05 + 1.2);
        roof.rotation.x = 0.08;
        g.add(roof);

        const fasciaGeo = new THREE.BoxGeometry(length + 4, 0.55, 0.5);
        const fascia = new THREE.Mesh(fasciaGeo, steelMat);
        fascia.position.set(0, topY + 1.9, 5.2);
        g.add(fascia);

        const trussGeo = new THREE.BoxGeometry(0.45, 5.2, 0.45);
        const pillarCount = Math.max(4, Math.floor(length / 18));
        for (let i = 0; i <= pillarCount; i++) {
          const px = -length / 2 + (i / pillarCount) * length;
          const pillar = new THREE.Mesh(trussGeo, steelMat);
          pillar.position.set(px, topY - 0.5, -(tiers - 1) * 2.1 - 0.8);
          g.add(pillar);
        }
        this.disposables.push(skyGeo, roofGeo, fasciaGeo, trussGeo);
      }

      this.scene.add(g);
    };

    // Far North stand (main dramatic backdrop visible throughout the match!)
    buildStand(0, -D / 2 - 10, 0, W + 22, 8, true);
    // West & East behind-goal stands
    buildStand(-W / 2 - 12, 0, Math.PI / 2, D + 18, 7, true);
    buildStand(W / 2 + 12, 0, -Math.PI / 2, D + 18, 7, true);
    // Low Near stand (never obstructs TV broadcast camera)
    buildStand(0, D / 2 + 12, Math.PI, W + 22, 2, false);

    // Instanced animated crowd spectators (~800–1100 fans, single draw call!)
    const specGeo = new THREE.CapsuleGeometry(0.36, 0.68, 4, 6);
    specGeo.translate(0, 0.72, 0);
    const specMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0.05,
    });
    const fanCount = Math.max(1, this.crowdBaseData.length);
    this.crowdMesh = new THREE.InstancedMesh(specGeo, specMat, fanCount);
    this.crowdMesh.frustumCulled = false;

    const palette = [
      0xf8fafc,
      0x10b981,
      0xf5c542,
      0x38bdf8,
      0xef4444,
      0xe2e8f0,
      0x334155,
      0x0ea5e9,
    ];
    for (let i = 0; i < fanCount; i++) {
      const f = this.crowdBaseData[i];
      _dummy.position.set(f.x, f.y, f.z);
      _dummy.scale.setScalar(f.s);
      _dummy.updateMatrix();
      this.crowdMesh.setMatrixAt(i, _dummy.matrix);
      _color.setHex(palette[i % palette.length]);
      this.crowdMesh.setColorAt(i, _color);
    }
    this.crowdMesh.instanceMatrix.needsUpdate = true;
    if (this.crowdMesh.instanceColor) this.crowdMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.crowdMesh);
    this.disposables.push(specGeo, specMat);

    // 4 Corner Floodlight Towers with volumetric light cones
    const mastGeo = new THREE.CylinderGeometry(0.45, 0.85, 36, 8);
    const bankGeo = new THREE.BoxGeometry(8.2, 4.2, 0.9);
    const bankMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xfff7dc,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const beamGeo = new THREE.ConeGeometry(20, 48, 16, 1, true);
    beamGeo.translate(0, -24, 0);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff3d0,
      transparent: true,
      opacity: 0.045,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const towerCoords: [number, number][] = [
      [-W / 2 - 21, -D / 2 - 19],
      [W / 2 + 21, -D / 2 - 19],
      [-W / 2 - 21, D / 2 + 19],
      [W / 2 + 21, D / 2 + 19],
    ];
    for (const [tx, tz] of towerCoords) {
      const tower = new THREE.Group();
      tower.position.set(tx, 0, tz);
      const mast = new THREE.Mesh(mastGeo, steelMat);
      mast.position.y = 18;
      tower.add(mast);

      const head = new THREE.Mesh(bankGeo, bankMat);
      head.position.y = 36;
      head.lookAt(0, 0, 0);
      tower.add(head);

      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(0, 36, 0);
      beam.lookAt(0, 0, 0);
      beam.rotateX(Math.PI / 2);
      tower.add(beam);

      this.scene.add(tower);
    }
    this.disposables.push(mastGeo, bankGeo, bankMat, beamGeo, beamMat);
  }

  private buildGoals() {
    const postMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.22,
      metalness: 0.85,
    });
    const netTex = createNetTexture();
    const netMat = new THREE.MeshStandardMaterial({
      map: netTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      roughness: 0.9,
      depthWrite: false,
    });
    this.disposables.push(postMat, netTex, netMat);

    const postGeo = new THREE.CylinderGeometry(0.18, 0.18, GOAL_H_3D, 10);
    const barGeo = new THREE.CylinderGeometry(0.18, 0.18, GOAL_W_3D + 0.36, 10);
    const sideBarGeo = new THREE.CylinderGeometry(0.12, 0.12, GOAL_D_3D, 8);
    this.disposables.push(postGeo, barGeo, sideBarGeo);

    const makeGoal = (side: "LEFT" | "RIGHT") => {
      const sign = side === "LEFT" ? -1 : 1;
      const gx = sign * (W / 2);
      const group = new THREE.Group();

      // Front posts
      const p1 = new THREE.Mesh(postGeo, postMat);
      p1.position.set(gx, GOAL_H_3D / 2, -GOAL_W_3D / 2);
      p1.castShadow = !this.isSoftwareGl;
      const p2 = new THREE.Mesh(postGeo, postMat);
      p2.position.set(gx, GOAL_H_3D / 2, GOAL_W_3D / 2);
      p2.castShadow = !this.isSoftwareGl;

      // Crossbar
      const bar = new THREE.Mesh(barGeo, postMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(gx, GOAL_H_3D, 0);
      bar.castShadow = !this.isSoftwareGl;

      // Rear stanchion bars
      const topLeft = new THREE.Mesh(sideBarGeo, postMat);
      topLeft.rotation.z = Math.PI / 2;
      topLeft.position.set(gx + sign * (GOAL_D_3D / 2), GOAL_H_3D, -GOAL_W_3D / 2);
      const topRight = new THREE.Mesh(sideBarGeo, postMat);
      topRight.rotation.z = Math.PI / 2;
      topRight.position.set(gx + sign * (GOAL_D_3D / 2), GOAL_H_3D, GOAL_W_3D / 2);

      // Rear back net (subdivided so we can ripple it physically when a goal is scored!)
      const backNetGeo = new THREE.PlaneGeometry(GOAL_W_3D, GOAL_H_3D, 14, 7);
      const backNet = new THREE.Mesh(backNetGeo, netMat);
      backNet.position.set(gx + sign * GOAL_D_3D, GOAL_H_3D / 2, 0);
      backNet.rotation.y = side === "LEFT" ? Math.PI / 2 : -Math.PI / 2;
      this.nets.push({
        geo: backNetGeo,
        basePositions: new Float32Array(backNetGeo.attributes.position.array),
        side,
      });

      // Roof & side nets
      const roofNetGeo = new THREE.PlaneGeometry(GOAL_D_3D, GOAL_W_3D);
      const roofNet = new THREE.Mesh(roofNetGeo, netMat);
      roofNet.rotation.x = -Math.PI / 2;
      roofNet.position.set(gx + sign * (GOAL_D_3D / 2), GOAL_H_3D, 0);

      const sideNetGeo = new THREE.PlaneGeometry(GOAL_D_3D, GOAL_H_3D);
      const sideNetA = new THREE.Mesh(sideNetGeo, netMat);
      sideNetA.position.set(gx + sign * (GOAL_D_3D / 2), GOAL_H_3D / 2, -GOAL_W_3D / 2);
      const sideNetB = new THREE.Mesh(sideNetGeo, netMat);
      sideNetB.position.set(gx + sign * (GOAL_D_3D / 2), GOAL_H_3D / 2, GOAL_W_3D / 2);

      group.add(p1, p2, bar, topLeft, topRight, backNet, roofNet, sideNetA, sideNetB);
      this.scene.add(group);
      this.disposables.push(backNetGeo, roofNetGeo, sideNetGeo);
    };

    makeGoal("LEFT");
    makeGoal("RIGHT");
  }

  private buildBallAndFx(maxAniso: number) {
    const ballTex = createBallTexture(maxAniso);
    const ballGeo = new THREE.SphereGeometry(BALL_R_3D, 24, 18);
    const ballMat = new THREE.MeshPhysicalMaterial({
      map: ballTex,
      roughness: 0.28,
      metalness: 0.04,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    });
    this.ballMesh = new THREE.Mesh(ballGeo, ballMat);
    this.ballMesh.castShadow = !this.isSoftwareGl;
    this.ballMesh.position.set(0, BALL_R_3D, 0);
    this.scene.add(this.ballMesh);

    // Ball soft contact shadow directly on the grass
    const bsGeo = new THREE.PlaneGeometry(2.1, 2.1);
    const bsMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    this.ballShadow = new THREE.Mesh(bsGeo, bsMat);
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.05;
    this.scene.add(this.ballShadow);

    // 3D Ball Motion Trail pool
    const trailGeo = new THREE.SphereGeometry(BALL_R_3D * 0.72, 10, 8);
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const m = new THREE.Mesh(trailGeo, mat);
      m.visible = false;
      this.scene.add(m);
      this.trailMeshes.push(m);
      this.disposables.push(mat);
    }

    // 3D Pass Target Reticle on turf
    const retGeo = new THREE.RingGeometry(1.1, 1.55, 28);
    retGeo.rotateX(-Math.PI / 2);
    const retMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.reticleMesh = new THREE.Mesh(retGeo, retMat);
    this.reticleMesh.position.y = 0.08;
    this.reticleMesh.visible = false;
    this.scene.add(this.reticleMesh);

    // 3D Shot Charge Aim Arrow attached near ball carrier
    this.aimArrow = new THREE.Group();
    const shaftGeo = new THREE.PlaneGeometry(1, 0.72);
    shaftGeo.translate(0.5, 0, 0);
    shaftGeo.rotateX(-Math.PI / 2);
    const headGeo = new THREE.ConeGeometry(0.95, 1.7, 3);
    headGeo.rotateZ(-Math.PI / 2);
    headGeo.scale(1, 0.12, 1);
    const arrowMat = new THREE.MeshBasicMaterial({
      color: 0xf5c542,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.aimShaft = new THREE.Mesh(shaftGeo, arrowMat);
    this.aimHead = new THREE.Mesh(headGeo, arrowMat);
    this.aimArrow.add(this.aimShaft, this.aimHead);
    this.aimArrow.position.y = 0.14;
    this.aimArrow.visible = false;
    this.scene.add(this.aimArrow);

    // 3D Shockwave Ring pool
    const swGeo = new THREE.RingGeometry(0.8, 1.0, 28);
    swGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const swMat = new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const m = new THREE.Mesh(swGeo, swMat);
      m.position.y = 0.09;
      m.visible = false;
      this.scene.add(m);
      this.shockwaveMeshes.push(m);
      this.disposables.push(swMat);
    }

    // Instanced 3D Particle burst pool
    const ptGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    const ptMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(ptGeo, ptMat, 80);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.count = 0;
    this.scene.add(this.particleMesh);

    this.sharedRingGeo = new THREE.RingGeometry(1.15, 1.52, 28);
    this.sharedRingGeo.rotateX(-Math.PI / 2);
    this.sharedChevronGeo = new THREE.ConeGeometry(0.55, 0.95, 4);
    this.sharedChevronGeo.rotateX(Math.PI);

    this.disposables.push(
      ballTex,
      ballGeo,
      ballMat,
      bsGeo,
      bsMat,
      trailGeo,
      retGeo,
      retMat,
      shaftGeo,
      headGeo,
      arrowMat,
      swGeo,
      ptGeo,
      ptMat,
      this.sharedRingGeo,
      this.sharedChevronGeo
    );
  }

  private buildPlayerRig(p: SimPlayer, snap: Match3DSnapshot): PlayerRig {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const isHome = p.team === "HOME";
    const jerseyHex = p.isGk
      ? isHome
        ? "#F59E0B"
        : "#22D3EE"
      : isHome
      ? snap.homePrimary
      : snap.awayPrimary;
    const shortsHex = p.isGk
      ? "#0F172A"
      : isHome
      ? snap.homeSecondary
      : snap.awaySecondary;
    const trimHex = isHome ? snap.homeAccent : "#FFFFFF";

    const jerseyMat = new THREE.MeshStandardMaterial({
      color: jerseyHex,
      roughness: 0.72,
      metalness: 0.04,
    });
    const shortsMat = new THREE.MeshStandardMaterial({
      color: shortsHex,
      roughness: 0.78,
      metalness: 0.02,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: trimHex,
      roughness: 0.45,
      metalness: 0.25,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: p.skinTone,
      roughness: 0.65,
      metalness: 0.02,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: p.hairColor,
      roughness: 0.88,
      metalness: 0.02,
    });
    const sockMat = new THREE.MeshStandardMaterial({
      color: isHome ? snap.homePrimary : snap.awayPrimary,
      roughness: 0.8,
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: p.bootColor,
      roughness: 0.32,
      metalness: 0.22,
    });
    const gloveMat = new THREE.MeshStandardMaterial({
      color: "#F8FAFC",
      roughness: 0.5,
      metalness: 0.08,
    });
    this.disposables.push(
      jerseyMat,
      shortsMat,
      trimMat,
      skinMat,
      hairMat,
      sockMat,
      bootMat,
      gloveMat
    );

    // Proportions: total height ~2.9m world units for heroic FC Mobile TV readability!
    // Pelvis / Shorts (base pivot ~1.22m above ground)
    const shortsGeo = new THREE.BoxGeometry(0.92, 0.52, 0.6);
    const shorts = new THREE.Mesh(shortsGeo, shortsMat);
    shorts.position.y = 1.24;
    shorts.castShadow = !this.isSoftwareGl;
    body.add(shorts);

    // Jersey Torso
    const torsoGeo = new THREE.BoxGeometry(0.98, 0.96, 0.62);
    const torso = new THREE.Mesh(torsoGeo, jerseyMat);
    torso.position.y = 1.92;
    torso.castShadow = !this.isSoftwareGl;
    body.add(torso);

    // Shoulder / Collar accent stripe
    const stripeGeo = new THREE.BoxGeometry(1.01, 0.16, 0.65);
    const stripe = new THREE.Mesh(stripeGeo, trimMat);
    stripe.position.y = 2.02;
    body.add(stripe);

    // Neck + Head + Hair
    const neckGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.22, 8);
    const neck = new THREE.Mesh(neckGeo, skinMat);
    neck.position.y = 2.48;
    body.add(neck);

    const headGeo = new THREE.SphereGeometry(0.36, 12, 10);
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 2.82;
    head.castShadow = !this.isSoftwareGl;
    body.add(head);

    const hairGeo = new THREE.SphereGeometry(0.38, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58);
    const hair = new THREE.Mesh(hairGeo, hairMat);
    hair.position.set(0, 2.86, -0.02);
    hair.rotation.x = -0.18;
    body.add(hair);

    // Arms (articulated shoulder pivots)
    const sleeveGeo = new THREE.CylinderGeometry(0.17, 0.15, 0.44, 8);
    const forearmGeo = new THREE.CylinderGeometry(0.13, 0.11, 0.48, 8);
    const handGeo = new THREE.SphereGeometry(p.isGk ? 0.18 : 0.13, 8, 8);

    const makeArm = (side: -1 | 1) => {
      const armPivot = new THREE.Group();
      armPivot.position.set(side * 0.62, 2.28, 0);
      const sleeve = new THREE.Mesh(sleeveGeo, jerseyMat);
      sleeve.position.y = -0.18;
      armPivot.add(sleeve);
      const forearm = new THREE.Mesh(forearmGeo, p.isGk ? jerseyMat : skinMat);
      forearm.position.y = -0.58;
      armPivot.add(forearm);
      const hand = new THREE.Mesh(handGeo, p.isGk ? gloveMat : skinMat);
      hand.position.y = -0.84;
      armPivot.add(hand);
      armPivot.rotation.z = side * -0.18;
      return armPivot;
    };
    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);
    body.add(leftArm, rightArm);

    // Legs (articulated hip pivots: thigh + high sock + cleat boot)
    const thighGeo = new THREE.CylinderGeometry(0.19, 0.16, 0.52, 8);
    const sockGeo = new THREE.CylinderGeometry(0.155, 0.135, 0.52, 8);
    const bootGeo = new THREE.BoxGeometry(0.28, 0.18, 0.52);

    const makeLeg = (side: -1 | 1) => {
      const legPivot = new THREE.Group();
      legPivot.position.set(side * 0.25, 1.12, 0);
      const thigh = new THREE.Mesh(thighGeo, skinMat);
      thigh.position.y = -0.26;
      thigh.castShadow = !this.isSoftwareGl;
      legPivot.add(thigh);
      const sock = new THREE.Mesh(sockGeo, sockMat);
      sock.position.y = -0.76;
      legPivot.add(sock);
      const boot = new THREE.Mesh(bootGeo, bootMat);
      boot.position.set(0, -1.03, 0.12);
      legPivot.add(boot);
      return legPivot;
    };
    const leftLeg = makeLeg(-1);
    const rightLeg = makeLeg(1);
    body.add(leftLeg, rightLeg);

    // Soft grounded radial shadow directly beneath each footballer
    const shGeo = new THREE.PlaneGeometry(2.3, 2.3);
    const shMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    });
    const shadow = new THREE.Mesh(shGeo, shMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.04;
    root.add(shadow);

    // Ground Selection Ring (shown under active player or ball carrier)
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const selectionRing = new THREE.Mesh(this.sharedRingGeo, ringMat);
    selectionRing.position.y = 0.07;
    selectionRing.visible = false;
    root.add(selectionRing);

    // Overhead Active Player Chevron indicator
    const chevMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
    });
    const chevron = new THREE.Mesh(this.sharedChevronGeo, chevMat);
    chevron.position.y = 4.1;
    chevron.visible = false;
    root.add(chevron);

    // Crisp Floating Nameplate Sprite (only shown for active player / ball carrier)
    const labelCanvas = document.createElement("canvas");
    labelCanvas.width = 256;
    labelCanvas.height = 56;
    const labelTex = new THREE.CanvasTexture(labelCanvas);
    labelTex.colorSpace = THREE.SRGBColorSpace;
    const labelMat = new THREE.SpriteMaterial({
      map: labelTex,
      transparent: true,
      depthTest: false,
    });
    const nameSprite = new THREE.Sprite(labelMat);
    nameSprite.scale.set(5.4, 1.18, 1);
    nameSprite.position.y = 5.05;
    nameSprite.visible = false;
    root.add(nameSprite);

    this.disposables.push(
      shortsGeo,
      torsoGeo,
      stripeGeo,
      neckGeo,
      headGeo,
      hairGeo,
      sleeveGeo,
      forearmGeo,
      handGeo,
      thighGeo,
      sockGeo,
      bootGeo,
      shGeo,
      shMat,
      ringMat,
      chevMat,
      labelTex,
      labelMat
    );

    this.scene.add(root);
    return {
      id: p.id,
      team: p.team,
      isGk: p.isGk,
      root,
      body,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      selectionRing,
      chevron,
      nameSprite,
      labelCanvas,
      labelTex,
      jerseyMat,
      lastLabel: "",
      shadow,
    };
  }

  private updateLabel(rig: PlayerRig, text: string, color: string) {
    const key = `${text}|${color}`;
    if (rig.lastLabel === key) return;
    rig.lastLabel = key;
    const ctx = rig.labelCanvas.getContext("2d")!;
    ctx.clearRect(0, 0, 256, 56);
    ctx.fillStyle = "rgba(6, 11, 16, 0.86)";
    ctx.beginPath();
    ctx.roundRect(14, 8, 228, 40, 12);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 24px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 128, 29);
    rig.labelTex.needsUpdate = true;
  }

  private buildPlayers(snap: Match3DSnapshot) {
    for (const p of snap.players) {
      this.playerRigs.set(p.id, this.buildPlayerRig(p, snap));
    }
  }

  private syncScene(snap: Match3DSnapshot, dt: number) {
    // 1. Update animated players (full 3D kinematics!)
    for (const p of snap.players) {
      let rig = this.playerRigs.get(p.id);
      if (!rig) {
        rig = this.buildPlayerRig(p, snap);
        this.playerRigs.set(p.id, rig);
      }

      const wx = toWorldX(p.x);
      const wz = toWorldZ(p.y);
      rig.root.position.set(wx, 0, wz);

      // Compute yaw from facing vector (Three.js forward is +Z)
      const baseYaw = Math.atan2(p.facingX, p.facingY);
      const speed = Math.hypot(p.vx, p.vy);
      const stride = Math.min(1, speed / 145);

      // Skill move & celebration body twists
      let bodyYaw = baseYaw;
      let bodyRoll = 0;
      let bodyPitch = stride * 0.14;
      let bodyY = 0;

      if (p.skillTimer > 0) {
        if (p.skillKind === "ROULETTE") {
          bodyYaw += (1 - p.skillTimer / 0.42) * Math.PI * 2;
        } else if (p.skillKind === "STEP_OVER") {
          bodyRoll = Math.sin(p.skillTimer * 28) * 0.25;
        } else if (p.skillKind === "ELASTICO") {
          bodyRoll = Math.sin(p.skillTimer * 22) * 0.34;
        }
      }

      if (p.diveTimer > 0) {
        bodyRoll = (p.diveDirY >= 0 ? -1 : 1) * 1.28;
        bodyY = 0.65;
      } else if (p.tackleTimer > 0) {
        bodyPitch = -0.92;
        bodyY = -0.35;
      } else if (snap.goalCelebrateTimer > 0 && p.team === snap.lastGoalSide) {
        bodyY = Math.abs(Math.sin(this.elapsed * 9 + p.number)) * 0.55;
      } else if (stride > 0.08) {
        bodyY = Math.abs(Math.sin(p.stepPhase)) * 0.16 * stride;
      }

      rig.body.position.y = bodyY;
      rig.body.rotation.set(bodyPitch, bodyYaw, bodyRoll);

      // Leg & arm articulation
      if (p.kickAnimTimer > 0) {
        const k = Math.sin(Math.min(1, p.kickAnimTimer / 0.2) * Math.PI);
        rig.rightLeg.rotation.x = -k * 1.15;
        rig.leftLeg.rotation.x = k * 0.32;
        rig.leftArm.rotation.x = -k * 0.55;
        rig.rightArm.rotation.x = k * 0.35;
      } else if (p.tackleTimer > 0) {
        rig.rightLeg.rotation.x = -1.2;
        rig.leftLeg.rotation.x = 0.5;
        rig.leftArm.rotation.x = -0.4;
        rig.rightArm.rotation.x = 0.6;
      } else if (p.diveTimer > 0) {
        rig.leftArm.rotation.x = -2.4;
        rig.rightArm.rotation.x = -2.4;
        rig.leftLeg.rotation.x = 0.25;
        rig.rightLeg.rotation.x = -0.15;
      } else if (snap.goalCelebrateTimer > 0 && p.team === snap.lastGoalSide) {
        rig.leftArm.rotation.x = -2.5;
        rig.rightArm.rotation.x = -2.5;
        rig.leftLeg.rotation.x = Math.sin(this.elapsed * 11) * 0.35;
        rig.rightLeg.rotation.x = -Math.sin(this.elapsed * 11) * 0.35;
      } else {
        const swing = Math.sin(p.stepPhase) * 0.92 * stride;
        rig.leftLeg.rotation.x = swing;
        rig.rightLeg.rotation.x = -swing;
        rig.leftArm.rotation.x = -swing * 0.8;
        rig.rightArm.rotation.x = swing * 0.8;
      }

      // Active player & ball carrier indicators
      const isActive = p.id === snap.activePlayerId;
      const hasBall = p.id === snap.ball.ownerId;
      rig.selectionRing.visible = isActive || hasBall;
      rig.chevron.visible = isActive;

      if (isActive || hasBall) {
        const ringColor = hasBall ? 0xf5c542 : 0x10b981;
        (rig.selectionRing.material as THREE.MeshBasicMaterial).color.setHex(ringColor);
        const pulse = 1 + Math.sin(this.elapsed * 6) * 0.08;
        rig.selectionRing.scale.setScalar(hasBall ? pulse * 1.15 : pulse);
      }
      if (isActive) {
        rig.chevron.position.y = 4.2 + Math.sin(this.elapsed * 6.5) * 0.22;
        (rig.chevron.material as THREE.MeshBasicMaterial).color.setHex(
          hasBall ? 0xf5c542 : 0x10b981
        );
      }

      // Show crisp floating nameplate for active player & opposing ball carrier
      const showLabel = isActive || (hasBall && p.team === "AWAY");
      rig.nameSprite.visible = showLabel;
      if (showLabel) {
        this.updateLabel(rig, p.shortName, isActive ? "#10B981" : "#EF4444");
      }

      // Hit flash feedback on crunching tackles
      rig.jerseyMat.emissive.setHex(p.hitFlash > 0 ? 0xffffff : 0x000000);
      rig.jerseyMat.emissiveIntensity = p.hitFlash > 0 ? 0.65 : 0;
    }

    // 2. Update 3D Ball with physical height, roll quaternion & dynamic shadow
    const b = snap.ball;
    const bx = toWorldX(b.x);
    const by = toWorldY(b.z) + BALL_R_3D;
    const bz = toWorldZ(b.y);
    this.ballMesh.position.set(bx, by, bz);

    const bSpeed = Math.hypot(b.vx, b.vy);
    if (bSpeed > 6) {
      _axis.set(b.vy, 0, -b.vx).normalize();
      _qSpin.setFromAxisAngle(_axis, (bSpeed * S * dt) / BALL_R_3D);
      this.ballMesh.quaternion.premultiply(_qSpin);
    }

    this.ballShadow.position.set(bx, 0.05, bz);
    const hScale = Math.max(0.45, 1.0 - toWorldY(b.z) * 0.06);
    this.ballShadow.scale.setScalar(hScale);
    (this.ballShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(
      0.16,
      0.66 - toWorldY(b.z) * 0.05
    );

    // 3. Ball Motion Trail Spheres
    const trail = b.trail;
    for (let i = 0; i < this.trailMeshes.length; i++) {
      const m = this.trailMeshes[i];
      const pt = trail[trail.length - 1 - i];
      if (pt && pt.life > 0.02) {
        m.visible = true;
        m.position.set(toWorldX(pt.x), toWorldY(pt.z) + BALL_R_3D, toWorldZ(pt.y));
        const sc = Math.max(0.25, 1 - i / this.trailMeshes.length);
        m.scale.setScalar(sc);
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.color.set(pt.color);
        mat.opacity = Math.min(0.65, pt.life * 1.4 * sc);
      } else {
        m.visible = false;
      }
    }

    // 4. Pass Target Reticle
    if (b.targetReticle && b.targetReticle.life > 0) {
      this.reticleMesh.visible = true;
      this.reticleMesh.position.set(toWorldX(b.targetReticle.x), 0.09, toWorldZ(b.targetReticle.y));
      const mat = this.reticleMesh.material as THREE.MeshBasicMaterial;
      mat.color.set(b.targetReticle.color);
      mat.opacity = Math.min(0.9, b.targetReticle.life * 2);
      const s = 0.9 + Math.sin(this.elapsed * 12) * 0.14;
      this.reticleMesh.scale.setScalar(s);
    } else {
      this.reticleMesh.visible = false;
    }

    // 5. Shot Charge Aim Arrow on turf
    const active = snap.players.find((pl) => pl.id === snap.activePlayerId);
    if (snap.shotCharging && active) {
      this.aimArrow.visible = true;
      const ax = toWorldX(active.x);
      const az = toWorldZ(active.y);
      this.aimArrow.position.set(ax, 0.16, az);
      const yaw = Math.atan2(-active.facingY, active.facingX);
      this.aimArrow.rotation.y = yaw;
      const len = 3.2 + snap.shotCharge * 7.5;
      this.aimShaft.scale.set(len, 1, 1);
      this.aimHead.position.x = len + 0.55;
      const color =
        snap.shotCharge >= 0.72 && snap.shotCharge <= 0.88
          ? 0x10b981
          : snap.shotCharge > 0.88
          ? 0xef4444
          : snap.shotChargeType === "FINESSE"
          ? 0x38bdf8
          : 0xf5c542;
      (this.aimShaft.material as THREE.MeshBasicMaterial).color.setHex(color);
    } else {
      this.aimArrow.visible = false;
    }

    // 6. 3D Shockwave Rings
    for (let i = 0; i < this.shockwaveMeshes.length; i++) {
      const m = this.shockwaveMeshes[i];
      const sw = snap.shockwaves[i];
      if (sw && sw.life > 0) {
        m.visible = true;
        m.position.set(toWorldX(sw.x), 0.1, toWorldZ(sw.y));
        m.scale.setScalar(sw.radius * S);
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.color.set(sw.color);
        mat.opacity = Math.max(0, (sw.life / sw.maxLife) * 0.8);
      } else {
        m.visible = false;
      }
    }

    // 7. 3D Burst Particles (single InstancedMesh draw call)
    const pCount = Math.min(80, snap.particles.length);
    this.particleMesh.count = pCount;
    for (let i = 0; i < pCount; i++) {
      const pt = snap.particles[i];
      const sc = Math.max(0.15, (pt.life / pt.maxLife) * (pt.size * 0.45));
      _dummy.position.set(toWorldX(pt.x), toWorldY(pt.z) + 0.15, toWorldZ(pt.y));
      _dummy.scale.setScalar(sc);
      _dummy.rotation.set(this.elapsed * 4 + i, i * 0.7, 0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      _color.set(pt.color);
      this.particleMesh.setColorAt(i, _color);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;

    // 8. Dynamic 3D Goal Net Ripples when scored
    for (const net of this.nets) {
      const rip = net.side === "LEFT" ? snap.netRippleLeft : snap.netRippleRight;
      const posAttr = net.geo.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const base = net.basePositions;
      if (rip > 0.02) {
        const hitZLocal =
          net.side === "LEFT" ? -toWorldZ(snap.netRippleY) : toWorldZ(snap.netRippleY);
        for (let i = 0; i < arr.length; i += 3) {
          const lx = base[i];
          const ly = base[i + 1];
          const dist = Math.hypot(lx - hitZLocal, ly - 0.5);
          const wave = Math.exp(-dist * 0.28) * Math.sin(this.elapsed * 22 - dist) * rip * 0.14;
          arr[i + 2] = base[i + 2] - wave;
        }
        posAttr.needsUpdate = true;
      } else if (arr[2] !== base[2]) {
        arr.set(base);
        posAttr.needsUpdate = true;
      }
    }

    // 9. Animate fluttering corner flags & gentle scrolling LED ad boards
    for (let i = 0; i < this.flagMeshes.length; i++) {
      this.flagMeshes[i].rotation.y = 0.25 + Math.sin(this.elapsed * 4.2 + i) * 0.22;
    }
    this.adBoardTex.offset.x = (this.elapsed * 0.03) % 1;

    // 10. Crowd subtle wave & huge bounce on goal celebration
    if (snap.goalCelebrateTimer > 0) {
      const n = this.crowdBaseData.length;
      for (let i = 0; i < n; i++) {
        const f = this.crowdBaseData[i];
        const bounce = Math.abs(Math.sin(this.elapsed * 10 + f.phase)) * 0.55;
        _dummy.position.set(f.x, f.y + bounce, f.z);
        _dummy.scale.setScalar(f.s);
        _dummy.updateMatrix();
        this.crowdMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.crowdMesh.instanceMatrix.needsUpdate = true;
    }

    // 11. Silky-smooth 3D Broadcast Camera tracking with exponential damping
    const focusX = toWorldX(snap.camX);
    const focusZ = toWorldZ(snap.camY);
    const inBox = b.x < 190 || b.x > PITCH_W - 190;
    const zoomShift = inBox ? -5.5 : 0;

    if (this.cameraMode === "ACTION") {
      _targetPos.set(focusX * 0.88 - 8, 18.5 + zoomShift * 0.35, focusZ * 0.58 + 31);
      _targetLook.set(focusX + 3, 1.2, focusZ * 0.72);
    } else if (this.cameraMode === "TACTICAL") {
      _targetPos.set(focusX * 0.45, 58 + zoomShift * 0.5, focusZ * 0.35 + 48);
      _targetLook.set(focusX * 0.6, 0, focusZ * 0.45);
    } else {
      // Iconic EA FC / FC Mobile elevated TV 3D broadcast sideline angle
      _targetPos.set(focusX * 0.76, 30 + zoomShift * 0.45, focusZ * 0.48 + 47 + zoomShift * 0.55);
      _targetLook.set(focusX * 0.88, 0.8, focusZ * 0.68);
    }

    // Camera impact shake on goals, saves & timed rockets
    if (snap.shakeMag > 0.1) {
      const sAmt = snap.shakeMag * 0.08;
      _targetPos.x += (Math.random() - 0.5) * sAmt;
      _targetPos.y += (Math.random() - 0.5) * sAmt * 0.6;
    }

    if (!this.camInitialized) {
      this.camera.position.copy(_targetPos);
      _camLookCurrent.copy(_targetLook);
      this.camInitialized = true;
    } else {
      const k = 4.6;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetPos.x, k, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetPos.y, k, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetPos.z, k, dt);
      _camLookCurrent.x = THREE.MathUtils.damp(_camLookCurrent.x, _targetLook.x, k + 1.2, dt);
      _camLookCurrent.y = THREE.MathUtils.damp(_camLookCurrent.y, _targetLook.y, k + 1.2, dt);
      _camLookCurrent.z = THREE.MathUtils.damp(_camLookCurrent.z, _targetLook.z, k + 1.2, dt);
    }
    this.camera.lookAt(_camLookCurrent);
  }

  public destroy() {
    this.destroyed = true;
    window.removeEventListener("resize", this.handleResize);
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables = [];
    this.playerRigs.clear();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
