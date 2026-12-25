import { stadiumAudio } from "./audio";
import {
  ActiveMatchPlayer,
  CustomCrest,
  DifficultyLevel,
  MatchConfig,
  MatchHudSnapshot,
  MatchStats,
  PositionCode,
  SkillMoveKind,
} from "./types";

// Virtual pitch dimensions
export const PITCH_W = 1050;
export const PITCH_H = 680;
export const GOAL_W = 148;
export const GOAL_DEPTH = 42;
export const GOAL_TOP = (PITCH_H - GOAL_W) / 2;
export const GOAL_BOT = (PITCH_H + GOAL_W) / 2;
export const GOAL_HEIGHT_Z = 56;
export const PENALTY_W = 162;
export const PENALTY_H = 340;
const PLAYER_R = 13.5;
const BALL_R = 7.2;

export interface SimPlayer {
  id: string;
  team: "HOME" | "AWAY";
  name: string;
  shortName: string;
  ovr: number;
  pos: PositionCode;
  isGk: boolean;
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  stamina: number;
  speedStat: number;
  shotStat: number;
  passStat: number;
  driStat: number;
  defStat: number;
  phyStat: number;
  number: number;
  kickCooldown: number;
  kickAnimTimer: number;
  tackleTimer: number;
  tackleCooldown: number;
  skillTimer: number;
  skillKind: SkillMoveKind | null;
  skillCooldown: number;
  shieldTimer: number; // Post-receive / skill protection so ball isn't easily stolen!
  stunTimer: number;
  diveTimer: number;
  diveDirY: number;
  hitFlash: number;
  stepPhase: number;
  skinTone: string;
  hairColor: string;
  hairStyle: number; // 0..3
  bootColor: string;
  goals: number;
  assists: number;
  passesCompleted: number;
  tacklesWon: number;
  saves: number;
}

export interface BallState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  rollAngle: number;
  ownerId: string | null;
  lastTouchTeam: "HOME" | "AWAY";
  lastTouchId: string | null;
  lastPasserId: string | null;
  trail: { x: number; y: number; z: number; color: string; life: number }[];
  shotActive: boolean;
  shotTimed: "NONE" | "GREEN" | "YELLOW" | "RED";
  targetReticle: { x: number; y: number; life: number; color: string } | null;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface Afterimage {
  x: number;
  y: number;
  ang: number;
  color: string;
  life: number;
  maxLife: number;
}

interface SkidMark {
  x: number;
  y: number;
  ang: number;
  len: number;
  life: number;
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface CrowdDot {
  x: number;
  y: number;
  color: string;
  phase: number;
}

const SKIN_TONES = ["#F3C9A6", "#E2B089", "#C68652", "#9A6338", "#6F4424"];
const HAIR_COLORS = ["#111827", "#271A12", "#4B321C", "#855E2B", "#D6B067", "#1F2937"];
const BOOT_COLORS = ["#F5C542", "#10B981", "#38BDF8", "#F43F5E", "#F8FAFC", "#A78BFA"];

function hashAppearance(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h = Math.abs(h);
  return {
    skinTone: SKIN_TONES[h % SKIN_TONES.length],
    hairColor: HAIR_COLORS[(h >> 3) % HAIR_COLORS.length],
    hairStyle: (h >> 6) % 4,
    bootColor: BOOT_COLORS[(h >> 9) % BOOT_COLORS.length],
  };
}

interface EngineCallbacks {
  onHudUpdate: (snapshot: MatchHudSnapshot) => void;
  onMatchEnd: (stats: MatchStats) => void;
}

export interface Match3DSnapshot {
  players: readonly SimPlayer[];
  ball: BallState;
  activePlayerId: string;
  camX: number;
  camY: number;
  shakeMag: number;
  shotCharging: boolean;
  shotCharge: number;
  shotChargeType: "NORMAL" | "FINESSE";
  netRippleLeft: number;
  netRippleRight: number;
  netRippleY: number;
  goalCelebrateTimer: number;
  phase: MatchHudSnapshot["phase"];
  homePrimary: string;
  homeSecondary: string;
  homeAccent: string;
  awayPrimary: string;
  awaySecondary: string;
  homeCode: string;
  awayCode: string;
  particles: readonly Particle[];
  shockwaves: readonly Shockwave[];
  goalSide: "HOME" | "AWAY";
  lastGoalSide: "HOME" | "AWAY";
}

export class FootballEngine {
  private canvas: HTMLCanvasElement | null;
  private ctx: CanvasRenderingContext2D | null;
  private callbacks: EngineCallbacks;
  private config: MatchConfig;
  private homeCrest: CustomCrest;
  private homeRoster: ActiveMatchPlayer[];

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private destroyed = false;

  private phase: MatchHudSnapshot["phase"] = "KICKOFF";
  private phaseTimer = 0.85;
  private half: 1 | 2 = 1;
  private elapsedReal = 0;
  private addedTime = 2;

  // Match stats
  private homeGoals = 0;
  private awayGoals = 0;
  private homeShots = 0;
  private awayShots = 0;
  private homeOnTarget = 0;
  private awayOnTarget = 0;
  private homePasses = 0;
  private awayPasses = 0;
  private possessionHomeTime = 0;
  private possessionAwayTime = 0;
  private timedShotsGreen = 0;
  private lastScorer = "";
  private lastGoalSide: "HOME" | "AWAY" = "HOME";
  private netRippleLeft = 0;
  private netRippleRight = 0;
  private netRippleY = PITCH_H / 2;
  private vsaIdleTimer = 0;

  // HUD feedback
  private calloutText = "";
  private calloutColor = "#F5C542";
  private calloutTimer = 0;
  private timedFlash: MatchHudSnapshot["timedWindowFlash"] = "NONE";
  private timedFlashTimer = 0;

  private players: SimPlayer[] = [];
  private activePlayerId = "";
  private autoSwitchCooldown = 0;
  private ball!: BallState;
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private afterimages: Afterimage[] = [];
  private skidMarks: SkidMark[] = [];
  private floatingPopups: FloatingPopup[] = [];
  private crowd: CrowdDot[] = [];
  private goalCelebrateTimer = 0;

  // Broadcast camera & juice
  private camX = PITCH_W / 2;
  private camY = PITCH_H / 2;
  private camZoom = 1;
  private shakeMag = 0;
  private hitstopTimer = 0;

  // Inputs
  private heldKeys = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchSprint = false;
  private touchPress = false;
  private shotCharging = false;
  private shotChargeType: "NORMAL" | "FINESSE" = "NORMAL";
  private shotCharge = 0;
  private bufferedAction: {
    kind: "PASS" | "THROUGH" | "LOB" | "ROULETTE" | "STEP_OVER" | "ELASTICO" | "TACKLE";
    expiresAt: number;
  } | null = null;

  private hudEmitAccum = 0;
  private difficultyFactor = 0.85;

  constructor(
    canvas: HTMLCanvasElement | null,
    config: MatchConfig,
    homeRoster: ActiveMatchPlayer[],
    homeCrest: CustomCrest,
    callbacks: EngineCallbacks
  ) {
    this.canvas = canvas;
    if (canvas) {
      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error("No se pudo inicializar el lienzo 2D.");
      }
      this.ctx = context;
    } else {
      this.ctx = null;
    }
    this.config = config;
    this.homeRoster = homeRoster;
    this.homeCrest = homeCrest;
    this.callbacks = callbacks;

    this.difficultyFactor = this.getDifficultyScale(config.difficulty);
    this.initCrowd();
    this.initTeams();
    if (config.mode === "VSA") {
      this.setupVsaChance();
    } else {
      this.resetKickoff("HOME");
    }
    this.bindEvents();
    this.handleResize();
    stadiumAudio.startCrowdAmbience();
    stadiumAudio.playWhistle(false);
    this.setCallout(
      config.mode === "VSA"
        ? "¡Vs Ataque!"
        : config.mode === "H2H_1V1"
        ? "¡1c1 Cara a Cara!"
        : "¡Arranca el partido!",
      "#10B981",
      1.6
    );
    this.emitHud();
  }

  private getDifficultyScale(diff: DifficultyLevel): number {
    switch (diff) {
      case "AMATEUR":
        return 0.66;
      case "PRO":
        return 0.82;
      case "LEGEND":
        return 0.96;
      case "WORLD_CLASS":
        return 1.07;
    }
  }

  private initCrowd() {
    this.crowd = [];
    const palette = ["#F8FAFC", "#E2E8F0", "#10B981", "#F5C542", "#38BDF8", "#EF4444", "#334155", "#64748B"];
    for (let i = 0; i < 340; i++) {
      const sideRoll = i % 4;
      if (sideRoll === 0) {
        this.crowd.push({
          x: -95 + Math.random() * (PITCH_W + 190),
          y: -26 - Math.random() * 58,
          color: palette[i % palette.length],
          phase: Math.random() * Math.PI * 2,
        });
      } else if (sideRoll === 1) {
        this.crowd.push({
          x: -95 + Math.random() * (PITCH_W + 190),
          y: PITCH_H + 26 + Math.random() * 58,
          color: palette[(i + 2) % palette.length],
          phase: Math.random() * Math.PI * 2,
        });
      } else if (sideRoll === 2) {
        this.crowd.push({
          x: -64 - Math.random() * 44,
          y: -20 + Math.random() * (PITCH_H + 40),
          color: palette[(i + 3) % palette.length],
          phase: Math.random() * Math.PI * 2,
        });
      } else {
        this.crowd.push({
          x: PITCH_W + 64 + Math.random() * 44,
          y: -20 + Math.random() * (PITCH_H + 40),
          color: palette[(i + 5) % palette.length],
          phase: Math.random() * Math.PI * 2,
        });
      }
    }
  }

  private initTeams() {
    this.players = [];

    this.homeRoster.forEach((slot, idx) => {
      const s = slot.effectiveStats;
      const app = hashAppearance(slot.card.name + "_" + idx);
      this.players.push({
        id: `home_${idx}`,
        team: "HOME",
        name: slot.card.name,
        shortName: slot.card.shortName,
        ovr: slot.effectiveOvr,
        pos: slot.position,
        isGk: slot.role === "GK" || idx === 0,
        homeX: slot.slotX * PITCH_W,
        homeY: slot.slotY * PITCH_H,
        x: slot.slotX * PITCH_W,
        y: slot.slotY * PITCH_H,
        vx: 0,
        vy: 0,
        facingX: 1,
        facingY: 0,
        stamina: 1,
        speedStat: s.pac,
        shotStat: s.sho,
        passStat: s.pas,
        driStat: s.dri,
        defStat: s.def,
        phyStat: s.phy,
        number: idx === 0 ? 1 : idx === 6 ? 9 : idx === 5 ? 10 : idx === 4 ? 8 : idx === 3 ? 6 : idx + 2,
        kickCooldown: 0,
        kickAnimTimer: 0,
        tackleTimer: 0,
        tackleCooldown: 0,
        skillTimer: 0,
        skillKind: null,
        skillCooldown: 0,
        shieldTimer: 0,
        stunTimer: 0,
        diveTimer: 0,
        diveDirY: 0,
        hitFlash: 0,
        stepPhase: Math.random() * Math.PI * 2,
        ...app,
        goals: 0,
        assists: 0,
        passesCompleted: 0,
        tacklesWon: 0,
        saves: 0,
      });
    });

    const awaySlots: { pos: PositionCode; isGk: boolean; x: number; y: number; name: string; num: number }[] = [
      { pos: "POR", isGk: true, x: 0.94, y: 0.5, name: "T. COURTOIS", num: 1 },
      { pos: "DFC", isGk: false, x: 0.79, y: 0.3, name: "V. VAN DIJK", num: 4 },
      { pos: "DFC", isGk: false, x: 0.79, y: 0.7, name: "R. DIAS", num: 3 },
      { pos: "MC", isGk: false, x: 0.62, y: 0.25, name: "T. KROOS", num: 8 },
      { pos: "MCO", isGk: false, x: 0.58, y: 0.75, name: "K. DE BRUYNE", num: 17 },
      { pos: "ED", isGk: false, x: 0.4, y: 0.26, name: "M. SALAH", num: 11 },
      { pos: "DC", isGk: false, x: 0.36, y: 0.55, name: "H. KANE", num: 9 },
    ];

    const opp = this.config.opponentOvr;
    awaySlots.forEach((slot, idx) => {
      const bonus = slot.isGk ? 1 : idx >= 5 ? 2 : -1;
      const app = hashAppearance(slot.name + "_away_" + idx);
      this.players.push({
        id: `away_${idx}`,
        team: "AWAY",
        name: slot.name,
        shortName: slot.name.split(" ").slice(-1)[0],
        ovr: opp + bonus,
        pos: slot.pos,
        isGk: slot.isGk,
        homeX: slot.x * PITCH_W,
        homeY: slot.y * PITCH_H,
        x: slot.x * PITCH_W,
        y: slot.y * PITCH_H,
        vx: 0,
        vy: 0,
        facingX: -1,
        facingY: 0,
        stamina: 1,
        speedStat: Math.min(126, opp + (idx >= 5 ? 2 : -4)),
        shotStat: Math.min(126, opp + (idx >= 5 ? 3 : -8)),
        passStat: Math.min(126, opp + (idx >= 3 && idx <= 4 ? 2 : -5)),
        driStat: Math.min(126, opp + (idx >= 4 ? 1 : -6)),
        defStat: Math.min(122, opp + (slot.isGk || idx <= 2 ? 2 : -22)),
        phyStat: Math.min(122, opp + (idx <= 2 ? 2 : -4)),
        number: slot.num,
        kickCooldown: 0,
        kickAnimTimer: 0,
        tackleTimer: 0,
        tackleCooldown: 0,
        skillTimer: 0,
        skillKind: null,
        skillCooldown: 0,
        shieldTimer: 0,
        stunTimer: 0,
        diveTimer: 0,
        diveDirY: 0,
        hitFlash: 0,
        stepPhase: Math.random() * Math.PI * 2,
        ...app,
        goals: 0,
        assists: 0,
        passesCompleted: 0,
        tacklesWon: 0,
        saves: 0,
      });
    });

    this.activePlayerId = this.players.find((p) => p.team === "HOME" && p.pos === "DC")?.id ?? "home_6";
  }

  private setupVsaChance() {
    this.vsaIdleTimer = 0;
    const laneY = 170 + Math.random() * (PITCH_H - 340);
    const startX = PITCH_W * 0.56 + Math.random() * 80;

    // Position home attackers in thrilling final-third breakaways!
    const homeAttack = this.players.filter((p) => p.team === "HOME" && !p.isGk);
    homeAttack.forEach((p, idx) => {
      p.x = startX - idx * 34 + (idx === 5 ? 55 : 0);
      p.y = Math.max(90, Math.min(PITCH_H - 90, laneY + (idx - 2.5) * 78));
      p.vx = 0;
      p.vy = 0;
      p.facingX = 1;
      p.facingY = 0;
      p.stunTimer = 0;
      p.shieldTimer = 0.7;
    });

    const awayDef = this.players.filter((p) => p.team === "AWAY");
    awayDef.forEach((p, idx) => {
      if (p.isGk) {
        p.x = PITCH_W - 42;
        p.y = PITCH_H / 2;
      } else {
        p.x = Math.min(PITCH_W - 110, startX + 145 + (idx % 2) * 58);
        p.y = 140 + (idx % 4) * 125;
      }
      p.vx = 0;
      p.vy = 0;
    });

    const carrier = homeAttack[homeAttack.length - 1];
    this.activePlayerId = carrier.id;
    this.ball = {
      x: carrier.x + 18,
      y: carrier.y,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      rollAngle: 0,
      ownerId: carrier.id,
      lastTouchTeam: "HOME",
      lastTouchId: carrier.id,
      lastPasserId: null,
      trail: [],
      shotActive: false,
      shotTimed: "NONE",
      targetReticle: null,
    };
    this.shotCharging = false;
    this.shotCharge = 0;
    this.phase = "KICKOFF";
    this.phaseTimer = 0.45;
  }

  private resetKickoff(kickoffTeam: "HOME" | "AWAY") {
    this.players.forEach((p) => {
      if (p.team === "HOME") {
        p.x = Math.min(p.homeX * 0.92, PITCH_W / 2 - 42);
        p.y = p.homeY;
        p.facingX = 1;
        p.facingY = 0;
      } else {
        p.x = Math.max(PITCH_W - (PITCH_W - p.homeX) * 0.92, PITCH_W / 2 + 42);
        p.y = p.homeY;
        p.facingX = -1;
        p.facingY = 0;
      }
      if (p.isGk) {
        p.x = p.team === "HOME" ? 42 : PITCH_W - 42;
        p.y = PITCH_H / 2;
      }
      p.vx = 0;
      p.vy = 0;
      p.tackleTimer = 0;
      p.skillTimer = 0;
      p.skillKind = null;
      p.shieldTimer = 0;
      p.stunTimer = 0;
      p.diveTimer = 0;
    });

    const striker =
      this.players.find((p) => p.team === kickoffTeam && p.pos === "DC") ??
      this.players.find((p) => p.team === kickoffTeam && !p.isGk)!;
    striker.x = kickoffTeam === "HOME" ? PITCH_W / 2 - 20 : PITCH_W / 2 + 20;
    striker.y = PITCH_H / 2;
    striker.shieldTimer = 0.9;

    if (kickoffTeam === "HOME") {
      this.activePlayerId = striker.id;
    } else {
      const homeStriker =
        this.players.find((p) => p.team === "HOME" && p.pos === "DC") ??
        this.players.find((p) => p.team === "HOME" && !p.isGk)!;
      homeStriker.x = PITCH_W / 2 - 92;
      homeStriker.y = PITCH_H / 2;
      this.activePlayerId = homeStriker.id;
    }

    this.ball = {
      x: PITCH_W / 2,
      y: PITCH_H / 2,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      rollAngle: 0,
      ownerId: null,
      lastTouchTeam: kickoffTeam,
      lastTouchId: null,
      lastPasserId: null,
      trail: [],
      shotActive: false,
      shotTimed: "NONE",
      targetReticle: null,
    };

    this.shotCharging = false;
    this.shotCharge = 0;
    this.phase = "KICKOFF";
    this.phaseTimer = 0.72;
  }

  public stepSimulation(dt: number) {
    if (this.destroyed) return;
    const clampedDt = Math.min(Math.max(dt, 0.001), 0.05);
    if (this.phase !== "PAUSED" && this.phase !== "HALF_TIME" && this.phase !== "FULL_TIME") {
      this.update(clampedDt);
    }
  }

  public getRenderSnapshot(): Match3DSnapshot {
    return {
      players: this.players,
      ball: this.ball,
      activePlayerId: this.activePlayerId,
      camX: this.camX,
      camY: this.camY,
      shakeMag: this.shakeMag,
      shotCharging: this.shotCharging,
      shotCharge: this.shotCharge,
      shotChargeType: this.shotChargeType,
      netRippleLeft: this.netRippleLeft,
      netRippleRight: this.netRippleRight,
      netRippleY: this.netRippleY,
      goalCelebrateTimer: this.goalCelebrateTimer,
      phase: this.phase,
      homePrimary: this.homeCrest.primaryColor,
      homeSecondary: this.homeCrest.secondaryColor,
      homeAccent: this.homeCrest.accentColor,
      awayPrimary: this.config.opponentPrimary,
      awaySecondary: this.config.opponentSecondary,
      homeCode: this.homeCrest.shortCode,
      awayCode: this.config.opponentCode,
      particles: this.particles,
      shockwaves: this.shockwaves,
      goalSide: this.lastGoalSide,
      lastGoalSide: this.lastGoalSide,
    };
  }

  public start() {
    this.lastTimestamp = performance.now();
    const loop = (now: number) => {
      if (this.destroyed) return;
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      if (this.phase !== "PAUSED" && this.phase !== "HALF_TIME" && this.phase !== "FULL_TIME") {
        this.update(dt);
      }
      if (this.ctx) {
        this.render();
      }
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy() {
    this.destroyed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.unbindEvents();
  }

  public togglePause() {
    if (this.phase === "FULL_TIME" || this.phase === "HALF_TIME") return;
    if (this.phase === "PAUSED") {
      this.phase = "PLAYING";
      this.lastTimestamp = performance.now();
    } else {
      this.phase = "PAUSED";
      this.heldKeys.clear();
      this.shotCharging = false;
    }
    this.emitHud();
  }

  public resumeSecondHalf() {
    if (this.phase !== "HALF_TIME") return;
    this.half = 2;
    this.resetKickoff("AWAY");
    stadiumAudio.playWhistle(false);
    this.setCallout("Segundo tiempo", "#38BDF8", 1.3);
    this.emitHud();
  }

  public setTouchMove(dx: number, dy: number) {
    this.touchMoveX = dx;
    this.touchMoveY = dy;
  }

  public setTouchSprint(active: boolean) {
    this.touchSprint = active;
  }

  public setTouchPress(active: boolean) {
    this.touchPress = active;
  }

  public actionPass() {
    stadiumAudio.unlock();
    this.bufferedAction = { kind: "PASS", expiresAt: performance.now() + 200 };
  }

  public actionThrough() {
    stadiumAudio.unlock();
    this.bufferedAction = { kind: "THROUGH", expiresAt: performance.now() + 200 };
  }

  public actionLob() {
    stadiumAudio.unlock();
    this.bufferedAction = { kind: "LOB", expiresAt: performance.now() + 200 };
  }

  public actionSkill(kind: SkillMoveKind = "ROULETTE") {
    stadiumAudio.unlock();
    this.bufferedAction = { kind, expiresAt: performance.now() + 200 };
  }

  public beginShot(finesse = false) {
    stadiumAudio.unlock();
    if (this.phase !== "PLAYING") return;
    const active = this.getActivePlayer();
    if (!active) return;
    if (this.ball.ownerId === active.id || this.canOneTouch(active)) {
      this.shotCharging = true;
      this.shotChargeType = finesse ? "FINESSE" : "NORMAL";
      this.shotCharge = 0.08;
    } else {
      this.bufferedAction = { kind: "TACKLE", expiresAt: performance.now() + 200 };
    }
  }

  public releaseShot() {
    if (!this.shotCharging) return;
    const active = this.getActivePlayer();
    if (active && (this.ball.ownerId === active.id || this.canOneTouch(active))) {
      this.executeShot(active, this.shotCharge, this.shotChargeType === "FINESSE");
    }
    this.shotCharging = false;
    this.shotCharge = 0;
  }

  private setCallout(text: string, color: string, duration = 1.35) {
    this.calloutText = text;
    this.calloutColor = color;
    this.calloutTimer = duration;
  }

  private handleResize = () => {
    if (!this.canvas || !this.ctx) return;
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    const code = e.code;
    if (code === "Escape" || code === "KeyP") {
      this.togglePause();
      return;
    }
    if (this.phase === "PAUSED" || this.phase === "HALF_TIME" || this.phase === "FULL_TIME") return;

    stadiumAudio.unlock();
    const wasHeld = this.heldKeys.has(code);
    this.heldKeys.add(code);

    if (!wasHeld) {
      if (code === "KeyE" || code === "KeyJ") this.actionPass();
      else if (code === "KeyQ" || code === "KeyK") this.actionThrough();
      else if (code === "KeyB" || code === "KeyG") this.actionLob();
      else if (code === "KeyR" || code === "KeyX") this.actionSkill("ROULETTE");
      else if (code === "KeyZ") this.actionSkill("STEP_OVER");
      else if (code === "KeyV") this.actionSkill("ELASTICO");
      else if (code === "Space" || code === "KeyL") {
        this.beginShot(e.shiftKey && this.ball.ownerId === this.activePlayerId);
      } else if (code === "KeyF" || code === "KeyC") {
        this.beginShot(true);
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    const code = e.code;
    this.heldKeys.delete(code);
    if (code === "Space" || code === "KeyL" || code === "KeyF" || code === "KeyC") {
      this.releaseShot();
    }
  };

  private handleBlur = () => {
    this.heldKeys.clear();
    this.shotCharging = false;
    this.shotCharge = 0;
  };

  private bindEvents() {
    window.addEventListener("resize", this.handleResize);
    window.addEventListener("keydown", this.handleKeyDown, { passive: false });
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.handleBlur);
  }

  private unbindEvents() {
    window.removeEventListener("resize", this.handleResize);
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("blur", this.handleBlur);
  }

  private getActivePlayer(): SimPlayer | undefined {
    return this.players.find((p) => p.id === this.activePlayerId);
  }

  private getInputDir(): { dx: number; dy: number } {
    let dx = this.touchMoveX;
    let dy = this.touchMoveY;
    if (this.heldKeys.has("KeyW") || this.heldKeys.has("ArrowUp")) dy -= 1;
    if (this.heldKeys.has("KeyS") || this.heldKeys.has("ArrowDown")) dy += 1;
    if (this.heldKeys.has("KeyA") || this.heldKeys.has("ArrowLeft")) dx -= 1;
    if (this.heldKeys.has("KeyD") || this.heldKeys.has("ArrowRight")) dx += 1;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    return { dx, dy };
  }

  private canOneTouch(p: SimPlayer): boolean {
    if (this.ball.z > 34) return false;
    return Math.hypot(this.ball.x - p.x, this.ball.y - p.y) < 38;
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    color: string,
    speed: number,
    size = 3.2,
    life = 0.42
  ) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 40 + Math.random() * 140,
        size: size * (0.65 + Math.random() * 0.65),
        color,
        life,
        maxLife: life,
      });
    }
  }

  private addShockwave(x: number, y: number, maxRadius: number, color: string, life = 0.42) {
    this.shockwaves.push({ x, y, radius: 6, maxRadius, color, life, maxLife: life });
  }

  private addPopup(x: number, y: number, text: string, color: string, life = 0.9) {
    this.floatingPopups.push({ x, y, text, color, life, maxLife: life });
  }

  private update(dt: number) {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.shakeMag *= Math.pow(0.04, dt);
      return;
    }

    if (this.calloutTimer > 0) this.calloutTimer -= dt;
    if (this.timedFlashTimer > 0) {
      this.timedFlashTimer -= dt;
      if (this.timedFlashTimer <= 0) this.timedFlash = "NONE";
    }
    if (this.autoSwitchCooldown > 0) {
      this.autoSwitchCooldown = Math.max(0, this.autoSwitchCooldown - dt);
    }
    if (this.goalCelebrateTimer > 0) this.goalCelebrateTimer -= dt;
    if (this.ball.targetReticle) {
      this.ball.targetReticle.life -= dt;
      if (this.ball.targetReticle.life <= 0) this.ball.targetReticle = null;
    }
    this.netRippleLeft *= Math.pow(0.05, dt);
    this.netRippleRight *= Math.pow(0.05, dt);
    this.shakeMag *= Math.pow(0.008, dt);
    if (this.shakeMag < 0.15) this.shakeMag = 0;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      pt.vz -= 420 * dt;
      if (pt.z < 0) {
        pt.z = 0;
        pt.vz *= -0.35;
        pt.vx *= 0.6;
        pt.vy *= 0.6;
      }
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const t = 1 - Math.max(0, sw.life / sw.maxLife);
      sw.radius = 8 + t * (sw.maxRadius - 8);
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }

    for (let i = this.skidMarks.length - 1; i >= 0; i--) {
      this.skidMarks[i].life -= dt;
      if (this.skidMarks[i].life <= 0) this.skidMarks.splice(i, 1);
    }

    for (let i = this.floatingPopups.length - 1; i >= 0; i--) {
      const fp = this.floatingPopups[i];
      fp.y -= 28 * dt;
      fp.life -= dt;
      if (fp.life <= 0) this.floatingPopups.splice(i, 1);
    }

    if (this.phase === "KICKOFF") {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) this.phase = "PLAYING";
      this.updateCamera(dt);
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.08) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    if (this.phase === "GOAL") {
      this.phaseTimer -= dt;
      this.updateBallPhysics(dt);
      this.updateCamera(dt);
      if (this.phaseTimer <= 0) {
        if (this.config.mode === "VSA" || this.config.mode === "PRACTICE") {
          this.setupVsaChance();
        } else {
          this.resetKickoff(this.lastGoalSide === "HOME" ? "AWAY" : "HOME");
        }
        stadiumAudio.playWhistle(false);
      }
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.08) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    // Active play clock
    if (this.config.mode !== "PRACTICE") {
      this.elapsedReal += dt;
      if (this.config.mode === "VSA") {
        if (this.elapsedReal >= this.config.durationSeconds) {
          // Simulate opponent's final VSA score realistically based on opponentOvr
          const simOpp = Math.max(0, Math.round((this.config.opponentOvr - 86) / 7 + Math.random() * 2.5));
          this.awayGoals = simOpp;
          this.finishMatch();
          return;
        }
        // Reset next chance quickly if opponent takes ball in VSA!
        if (this.ball.lastTouchTeam === "AWAY" && this.ball.ownerId?.startsWith("away_")) {
          this.vsaIdleTimer += dt;
          if (this.vsaIdleTimer > 0.7) {
            this.setupVsaChance();
            return;
          }
        } else {
          this.vsaIdleTimer = 0;
        }
      } else {
        const halfDur = this.config.durationSeconds / 2;
        if (this.half === 1 && this.elapsedReal >= halfDur) {
          if (!this.ball.shotActive || this.elapsedReal >= halfDur + 2.5) {
            this.phase = "HALF_TIME";
            stadiumAudio.playWhistle(true);
            this.heldKeys.clear();
            this.shotCharging = false;
            this.emitHud();
            return;
          }
        } else if (this.half === 2 && this.elapsedReal >= this.config.durationSeconds) {
          if (!this.ball.shotActive || this.elapsedReal >= this.config.durationSeconds + 3) {
            this.finishMatch();
            return;
          }
        }
      }
    }

    if (this.ball.lastTouchTeam === "HOME") this.possessionHomeTime += dt;
    else this.possessionAwayTime += dt;

    if (this.shotCharging) {
      this.shotCharge = Math.min(1, this.shotCharge + dt * 1.45);
      if (this.shotCharge >= 1) this.releaseShot();
    }

    const active = this.getActivePlayer();
    if (
      active &&
      this.phase === "PLAYING" &&
      !this.shotCharging &&
      this.ball.ownerId !== active.id &&
      this.autoSwitchCooldown <= 0
    ) {
      const excludeGk = this.ball.x >= 115;
      const nearest = this.findNearestPlayer("HOME", this.ball.x, this.ball.y, excludeGk);
      if (nearest && nearest.id !== active.id) {
        const nearestDist = Math.hypot(nearest.x - this.ball.x, nearest.y - this.ball.y);
        const activeDist = Math.hypot(active.x - this.ball.x, active.y - this.ball.y);
        const isDefending = this.ball.lastTouchTeam === "AWAY";
        const isLooseBall = !this.ball.ownerId && !this.ball.shotActive;
        const margin = isDefending || isLooseBall ? 26 : 62;
        if (
          (isDefending || isLooseBall || !this.ball.shotActive) &&
          nearestDist + margin < activeDist
        ) {
          this.activePlayerId = nearest.id;
          this.autoSwitchCooldown = 0.28;
        }
      }
    }

    this.processBufferedAction();
    this.updatePlayers(dt);
    this.updateBallPhysics(dt);
    this.handleBallOwnershipAndInterceptions();
    this.updateCamera(dt);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private processBufferedAction() {
    if (!this.bufferedAction) return;
    if (performance.now() > this.bufferedAction.expiresAt) {
      this.bufferedAction = null;
      return;
    }

    const active = this.getActivePlayer();
    if (!active) return;

    const kind = this.bufferedAction.kind;
    const hasOrTouch = this.ball.ownerId === active.id || this.canOneTouch(active);

    if (kind === "PASS") {
      if (hasOrTouch) {
        this.executePass(active, "GROUND");
        this.bufferedAction = null;
      } else {
        const nextDef = this.findNearestPlayer("HOME", this.ball.x, this.ball.y, true, active.id);
        if (nextDef) {
          this.activePlayerId = nextDef.id;
          this.autoSwitchCooldown = 0.35;
          stadiumAudio.playUiTick();
        }
        this.bufferedAction = null;
      }
    } else if (kind === "THROUGH") {
      if (hasOrTouch) {
        this.executePass(active, "THROUGH");
        this.bufferedAction = null;
      }
    } else if (kind === "LOB") {
      if (hasOrTouch) {
        this.executePass(active, "LOB");
        this.bufferedAction = null;
      }
    } else if (kind === "ROULETTE" || kind === "STEP_OVER" || kind === "ELASTICO") {
      if (active.skillCooldown <= 0 && active.stunTimer <= 0) {
        this.executeSkillMove(active, kind);
        this.bufferedAction = null;
      }
    } else if (kind === "TACKLE") {
      if (!hasOrTouch && active.tackleCooldown <= 0 && active.stunTimer <= 0) {
        this.executeTackle(active);
        this.bufferedAction = null;
      }
    }
  }

  private findBestPassTarget(passer: SimPlayer, kind: "GROUND" | "THROUGH" | "LOB"): SimPlayer | null {
    const dir = this.getInputDir();
    const aimX = Math.hypot(dir.dx, dir.dy) > 0.14 ? dir.dx : passer.facingX;
    const aimY = Math.hypot(dir.dx, dir.dy) > 0.14 ? dir.dy : passer.facingY;

    let best: SimPlayer | null = null;
    let bestScore = -999;

    for (const p of this.players) {
      if (p.team !== passer.team || p.id === passer.id) continue;
      const dx = p.x - passer.x;
      const dy = p.y - passer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 30 || dist > 680) continue;

      const dot = (dx / dist) * aimX + (dy / dist) * aimY;
      let score = dot * 2.4 - dist / 520;
      if (kind !== "GROUND" && ((passer.team === "HOME" && p.x > passer.x) || (passer.team === "AWAY" && p.x < passer.x))) {
        score += 1.05;
      }
      if (p.isGk) score -= 0.85;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    return best;
  }

  private executePass(passer: SimPlayer, kind: "GROUND" | "THROUGH" | "LOB") {
    const target = this.findBestPassTarget(passer, kind);
    const dir = this.getInputDir();
    let tx = passer.x + (Math.hypot(dir.dx, dir.dy) > 0.1 ? dir.dx : passer.facingX) * 230;
    let ty = passer.y + (Math.hypot(dir.dx, dir.dy) > 0.1 ? dir.dy : passer.facingY) * 230;

    if (target) {
      const forwardDir = passer.team === "HOME" ? 1 : -1;
      const lead = kind === "THROUGH" ? 115 : kind === "LOB" ? 130 : 28;
      tx = target.x + target.vx * (kind === "GROUND" ? 0.18 : 0.5) + (kind === "GROUND" ? 0 : forwardDir * lead);
      ty = target.y + target.vy * (kind === "GROUND" ? 0.18 : 0.35);
      tx = Math.max(36, Math.min(PITCH_W - 36, tx));
      ty = Math.max(36, Math.min(PITCH_H - 36, ty));
    }

    const dx = tx - this.ball.x;
    const dy = ty - this.ball.y;
    const dist = Math.max(40, Math.hypot(dx, dy));
    const pasBoost = 0.92 + (passer.passStat - 70) / 130;
    const passSpeed = Math.min(
      760,
      Math.max(420, dist * (kind === "THROUGH" ? 2.05 : kind === "LOB" ? 1.55 : 2.35) * pasBoost)
    );

    this.ball.ownerId = null;
    this.ball.vx = (dx / dist) * passSpeed;
    this.ball.vy = (dy / dist) * passSpeed;
    this.ball.vz = kind === "LOB" ? 235 : kind === "THROUGH" ? 105 : 10;
    this.ball.spin = kind === "THROUGH" ? (passer.y > ty ? -0.65 : 0.65) : 0;
    this.ball.shotActive = false;
    this.ball.shotTimed = "NONE";
    this.ball.lastTouchTeam = passer.team;
    this.ball.lastTouchId = passer.id;
    this.ball.lastPasserId = passer.id;
    this.ball.targetReticle =
      passer.team === "HOME"
        ? { x: tx, y: ty, life: 0.72, color: kind === "LOB" ? "#F5C542" : "#38BDF8" }
        : null;

    passer.kickCooldown = 0.25;
    passer.kickAnimTimer = 0.2;
    passer.passesCompleted++;

    if (passer.team === "HOME") {
      this.homePasses++;
      if (target) {
        this.activePlayerId = target.id;
        this.autoSwitchCooldown = 0.45;
      }
      if (kind === "THROUGH") this.setCallout("¡Pase filtrado!", "#38BDF8", 0.85);
      if (kind === "LOB") this.setCallout("¡Pase elevado!", "#F5C542", 0.95);
    } else {
      this.awayPasses++;
    }

    stadiumAudio.playPass();
    this.spawnParticles(this.ball.x, this.ball.y, 4, 6, kind === "LOB" ? "#FDE68A" : "#E2E8F0", 75, 2.2, 0.25);
  }

  private executeShot(shooter: SimPlayer, charge: number, finesse: boolean) {
    const goalX = shooter.team === "HOME" ? PITCH_W : 0;
    const dir = this.getInputDir();

    let targetY = PITCH_H / 2;
    if (Math.abs(dir.dy) > 0.12) {
      targetY = PITCH_H / 2 + dir.dy * (GOAL_W * 0.45);
    } else {
      const oppGk = this.players.find((p) => p.team !== shooter.team && p.isGk);
      if (oppGk) {
        targetY = oppGk.y > PITCH_H / 2 ? GOAL_TOP + 22 : GOAL_BOT - 22;
      }
    }

    let timed: "NONE" | "GREEN" | "YELLOW" | "RED" = "NONE";
    if (shooter.team === "HOME") {
      if (charge >= 0.62 && charge <= 0.89) timed = "GREEN";
      else if (charge > 0.93) timed = "RED";
      else if (charge >= 0.4) timed = "YELLOW";
    }

    const shoFactor = 0.92 + (shooter.shotStat - 75) / 108;
    let power = (520 + charge * 435) * shoFactor;
    let spread = (1 - Math.min(1, shooter.shotStat / 128)) * 24;
    let vz = 52 + charge * 182;
    let spin = 0;

    if (timed === "GREEN") {
      power *= 1.25;
      spread *= 0.16;
      this.timedShotsGreen++;
      this.timedFlash = "GREEN";
      this.timedFlashTimer = 0.95;
      this.hitstopTimer = 0.048;
      this.shakeMag = Math.max(this.shakeMag, 9);
      this.setCallout("¡Tiro perfecto!", "#10B981", 1.15);
      stadiumAudio.playGreenShot();
    } else if (timed === "RED") {
      spread *= 2.1;
      vz += 105;
      this.timedFlash = "RED";
      this.timedFlashTimer = 0.7;
      this.setCallout("Pasado de potencia", "#EF4444", 0.95);
      stadiumAudio.playKick(0.9);
    } else {
      stadiumAudio.playKick(0.6 + charge * 0.35);
    }

    if (finesse) {
      power *= 0.95;
      const curveSign = targetY < PITCH_H / 2 ? -1 : 1;
      spin = (shooter.team === "HOME" ? 1 : -1) * curveSign * 2.65;
      vz = Math.min(185, vz * 0.92);
      if (shooter.team === "HOME" && timed !== "RED") {
        this.setCallout("¡Con rosca!", "#F5C542", 1.0);
      }
    }

    const dx = goalX - this.ball.x;
    const dy = targetY + (Math.random() - 0.5) * spread - this.ball.y;
    const dist = Math.max(20, Math.hypot(dx, dy));

    this.ball.ownerId = null;
    this.ball.vx = (dx / dist) * power;
    this.ball.vy = (dy / dist) * power;
    this.ball.vz = vz;
    this.ball.spin = spin;
    this.ball.shotActive = true;
    this.ball.shotTimed = timed;
    this.ball.lastTouchTeam = shooter.team;
    this.ball.lastTouchId = shooter.id;
    shooter.kickCooldown = 0.34;
    shooter.kickAnimTimer = 0.25;
    shooter.hitFlash = 0.14;

    if (shooter.team === "HOME") this.homeShots++;
    else this.awayShots++;

    this.shakeMag = Math.max(this.shakeMag, 4.5 + charge * 4);
    this.addShockwave(
      this.ball.x,
      this.ball.y,
      timed === "GREEN" ? 64 : finesse ? 48 : 34,
      timed === "GREEN" ? "#10B981" : finesse ? "#F5C542" : "#FFFFFF",
      0.34
    );
    if (timed === "GREEN" && shooter.team === "HOME") {
      this.addPopup(shooter.x, shooter.y - 34, "¡TIRO PERFECTO!", "#10B981", 0.95);
    } else if (finesse && shooter.team === "HOME") {
      this.addPopup(shooter.x, shooter.y - 34, "ROSCA", "#F5C542", 0.78);
    }
    this.spawnParticles(
      this.ball.x,
      this.ball.y,
      6,
      timed === "GREEN" ? 24 : 12,
      timed === "GREEN" ? "#10B981" : finesse ? "#F5C542" : "#FFFFFF",
      165,
      3.5,
      0.44
    );
  }

  private executeSkillMove(p: SimPlayer, kind: SkillMoveKind) {
    const dir = this.getInputDir();
    const dx = Math.hypot(dir.dx, dir.dy) > 0.1 ? dir.dx : p.facingX;
    const dy = Math.hypot(dir.dx, dir.dy) > 0.1 ? dir.dy : p.facingY;
    const perpX = -dy;
    const perpY = dx;
    const driBoost = Math.min(48, Math.max(0, (p.driStat - 70) * 0.62));
    if (kind === "ROULETTE") {
      p.vx = dx * (215 + driBoost);
      p.vy = dy * (215 + driBoost);
      p.skillTimer = 0.38;
      p.shieldTimer = 0.72;
      p.skillCooldown = 0.68;
      this.spawnParticles(p.x, p.y, 4, 12, "#38BDF8", 95, 2.8, 0.35);
      if (p.team === "HOME") this.setCallout("¡Ruleta 360°!", "#38BDF8", 0.85);
    } else if (kind === "STEP_OVER") {
      p.vx = (dx * 0.85 + perpX * 0.55) * (232 + driBoost);
      p.vy = (dy * 0.85 + perpY * 0.55) * (232 + driBoost);
      p.skillTimer = 0.34;
      p.shieldTimer = 0.65;
      p.skillCooldown = 0.62;
      this.spawnParticles(p.x, p.y, 4, 10, "#A78BFA", 100, 2.6, 0.32);
      if (p.team === "HOME") this.setCallout("¡Bicicleta!", "#A78BFA", 0.85);
    } else {
      // ELASTICO — explosive diagonal burst & strong defender stun!
      p.vx = (dx * 0.92 - perpX * 0.42) * (248 + driBoost);
      p.vy = (dy * 0.92 - perpY * 0.42) * (248 + driBoost);
      p.skillTimer = 0.36;
      p.shieldTimer = 0.78;
      p.skillCooldown = 0.75;
      this.spawnParticles(p.x, p.y, 4, 14, "#F5C542", 110, 3.0, 0.38);
      if (p.team === "HOME") this.setCallout("¡Elástico!", "#F5C542", 0.9);
    }

    p.skillKind = kind;
    p.stamina = Math.max(0.2, p.stamina - 0.05);
    p.hitFlash = 0.12;
    const skillColor = kind === "ROULETTE" ? "#38BDF8" : kind === "STEP_OVER" ? "#A78BFA" : "#F5C542";
    this.addShockwave(p.x, p.y, 44, skillColor, 0.34);
    this.addPopup(
      p.x,
      p.y - 30,
      kind === "ROULETTE" ? "RULETA" : kind === "STEP_OVER" ? "BICICLETA" : "ELÁSTICO",
      skillColor,
      0.75
    );
    stadiumAudio.playUiTick();

    // Freeze nearby rival defenders briefly when ankled by a skill move!
    for (const opp of this.players) {
      if (opp.team !== p.team && !opp.isGk && Math.hypot(opp.x - p.x, opp.y - p.y) < 76) {
        opp.stunTimer = Math.max(opp.stunTimer, 0.38);
      }
    }
  }

  private executeTackle(p: SimPlayer) {
    const dx = this.ball.x - p.x;
    const dy = this.ball.y - p.y;
    const dist = Math.hypot(dx, dy);
    const dirX = dist > 5 ? dx / dist : p.facingX;
    const dirY = dist > 5 ? dy / dist : p.facingY;
    const tackleSpeed = 215 + Math.max(-10, Math.min(55, (p.defStat - 70) * 0.75));
    p.vx = dirX * tackleSpeed;
    p.vy = dirY * tackleSpeed;
    p.facingX = dirX;
    p.facingY = dirY;
    p.tackleTimer = 0.24;
    p.tackleCooldown = p.team === "AWAY" ? 1.55 : 0.72; // Away tackles are fairer!
    p.stamina = Math.max(0.18, p.stamina - 0.06);
    this.skidMarks.push({ x: p.x, y: p.y, ang: Math.atan2(dirY, dirX), len: 28, life: 4.5 });
    stadiumAudio.playTackle();
    this.spawnParticles(p.x, p.y, 1, 12, "#34D399", 95, 2.8, 0.36);
  }

  private findNearestPlayer(
    team: "HOME" | "AWAY",
    x: number,
    y: number,
    excludeGk = false,
    excludeId?: string
  ): SimPlayer | null {
    let best: SimPlayer | null = null;
    let bestDist = Infinity;
    for (const p of this.players) {
      if (p.team !== team) continue;
      if (excludeGk && p.isGk) continue;
      if (p.id === excludeId) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  private updatePlayers(dt: number) {
    const active = this.getActivePlayer();
    const isSprinting =
      this.heldKeys.has("ShiftLeft") || this.heldKeys.has("ShiftRight") || this.touchSprint;
    const isPressing = this.heldKeys.has("KeyQ") || this.touchPress;

    const presser =
      isPressing && this.ball.lastTouchTeam === "AWAY"
        ? this.findNearestPlayer("HOME", this.ball.x, this.ball.y, true, this.activePlayerId)
        : null;

    for (const p of this.players) {
      if (p.kickCooldown > 0) p.kickCooldown -= dt;
      if (p.kickAnimTimer > 0) p.kickAnimTimer -= dt;
      if (p.tackleCooldown > 0) p.tackleCooldown -= dt;
      if (p.skillCooldown > 0) p.skillCooldown -= dt;
      if (p.shieldTimer > 0) p.shieldTimer -= dt;
      if (p.stunTimer > 0) p.stunTimer -= dt;
      if (p.hitFlash > 0) p.hitFlash -= dt;
      if (p.diveTimer > 0) p.diveTimer -= dt;

      if (p.tackleTimer > 0) {
        p.tackleTimer -= dt;
        p.vx *= Math.pow(0.18, dt);
        p.vy *= Math.pow(0.18, dt);
        if (Math.random() < 0.45) {
          this.spawnParticles(p.x, p.y, 1, 1, "#22C55E", 48, 2.4, 0.28);
        }
        this.applyPlayerPosition(p, dt);
        continue;
      }

      if (p.skillTimer > 0) {
        p.skillTimer -= dt;
        if (Math.random() < 0.55) {
          const skillColor = p.skillKind === "ROULETTE" ? "#38BDF8" : p.skillKind === "STEP_OVER" ? "#A78BFA" : "#F5C542";
          this.afterimages.push({
            x: p.x,
            y: p.y,
            ang: Math.atan2(p.facingY, p.facingX),
            color: skillColor,
            life: 0.22,
            maxLife: 0.22,
          });
        }
        if (p.skillTimer <= 0) p.skillKind = null;
        p.vx *= Math.pow(0.45, dt);
        p.vy *= Math.pow(0.45, dt);
        this.applyPlayerPosition(p, dt);
        continue;
      }

      if (p.stunTimer > 0) {
        p.vx *= Math.pow(0.08, dt);
        p.vy *= Math.pow(0.08, dt);
        this.applyPlayerPosition(p, dt);
        continue;
      }

      const clampedPace = Math.min(75, Math.max(-15, p.speedStat - 70));
      const baseSpeed = 108 + clampedPace * 0.72;
      const carrySlow = this.ball.ownerId === p.id ? 0.93 + Math.max(0, p.driStat - 70) / 680 : 1;

      if (p.team === "HOME" && active && p.id === active.id) {
        const dir = this.getInputDir();
        const moving = Math.hypot(dir.dx, dir.dy) > 0.08;
        const sprintMul = isSprinting && moving && p.stamina > 0.14 ? 1.24 : 1;
        if (isSprinting && moving) {
          p.stamina = Math.max(0.12, p.stamina - 0.12 * dt);
        } else {
          p.stamina = Math.min(1, p.stamina + 0.18 * dt);
        }

        const chargeSlow = this.shotCharging ? 0.78 : 1;
        const targetVx = dir.dx * baseSpeed * carrySlow * sprintMul * chargeSlow;
        const targetVy = dir.dy * baseSpeed * carrySlow * sprintMul * chargeSlow;
        const agility = 9.5 + Math.max(0, p.driStat - 70) * 0.055;
        p.vx += (targetVx - p.vx) * Math.min(1, agility * dt);
        p.vy += (targetVy - p.vy) * Math.min(1, agility * dt);

        if (moving) {
          p.facingX = dir.dx;
          p.facingY = dir.dy;
          if (isSprinting && Math.random() < 0.26) {
            this.spawnParticles(p.x - dir.dx * 10, p.y - dir.dy * 10, 0, 1, "#34D399", 42, 2.3, 0.26);
          }
          if (isSprinting && Math.random() < 0.16) {
            this.afterimages.push({
              x: p.x,
              y: p.y,
              ang: Math.atan2(dir.dy, dir.dx),
              color: "#10B981",
              life: 0.16,
              maxLife: 0.16,
            });
          }
        }
      } else if (p.isGk) {
        this.updateGoalkeeperAI(p, dt);
      } else if (p.team === "HOME") {
        this.updateHomeTeammateAI(p, dt, baseSpeed, presser?.id === p.id);
      } else {
        this.updateAwayAI(p, dt, baseSpeed * this.difficultyFactor);
      }

      this.applyPlayerPosition(p, dt);
    }

    // Soft separation so players don't stack
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = PLAYER_R * 2.08;
        if (dist > 0.01 && dist < minDist) {
          const push = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  private applyPlayerPosition(p: SimPlayer, dt: number) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = Math.max(PLAYER_R + 6, Math.min(PITCH_W - PLAYER_R - 6, p.x));
    p.y = Math.max(PLAYER_R + 6, Math.min(PITCH_H - PLAYER_R - 6, p.y));
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > 14) {
      p.stepPhase += speed * dt * 0.092;
    }
  }

  private steerToward(p: SimPlayer, tx: number, ty: number, speed: number, dt: number) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 6) {
      p.vx *= Math.pow(0.06, dt);
      p.vy *= Math.pow(0.06, dt);
      return;
    }
    const desiredVx = (dx / dist) * speed;
    const desiredVy = (dy / dist) * speed;
    p.vx += (desiredVx - p.vx) * Math.min(1, 9.5 * dt);
    p.vy += (desiredVy - p.vy) * Math.min(1, 9.5 * dt);
    p.facingX = dx / dist;
    p.facingY = dy / dist;
  }

  private updateGoalkeeperAI(gk: SimPlayer, dt: number) {
    const isHome = gk.team === "HOME";
    const goalX = isHome ? 34 : PITCH_W - 34;
    const ballThreat = isHome ? this.ball.x < PITCH_W * 0.45 : this.ball.x > PITCH_W * 0.55;

    let targetY = Math.max(GOAL_TOP + 18, Math.min(GOAL_BOT - 18, this.ball.y));
    const approaching = isHome ? this.ball.vx < -140 : this.ball.vx > 140;

    if (approaching && this.ball.shotActive) {
      const timeToGoal = Math.abs((goalX - this.ball.x) / this.ball.vx);
      if (timeToGoal < 1.2) {
        const predY = this.ball.y + this.ball.vy * timeToGoal + 0.5 * this.ball.spin * 60 * timeToGoal * timeToGoal;
        targetY = Math.max(GOAL_TOP + 10, Math.min(GOAL_BOT - 10, predY));
        if (Math.abs(targetY - gk.y) > 20 && gk.diveTimer <= 0 && timeToGoal < 0.46) {
          gk.diveTimer = 0.44;
          gk.diveDirY = targetY > gk.y ? 1 : -1;
        }
      }
    }

    const gkSpeed = (105 + Math.max(-10, Math.min(55, (gk.defStat - 75) * 0.78))) * (isHome ? 1 : this.difficultyFactor);
    const desiredX = ballThreat ? (isHome ? 46 : PITCH_W - 46) : goalX;

    if (this.ball.ownerId === gk.id && gk.kickCooldown <= 0) {
      this.executePass(gk, "GROUND");
    }

    this.steerToward(gk, desiredX, targetY, gk.diveTimer > 0 ? gkSpeed * 1.45 : gkSpeed, dt);
    gk.facingX = isHome ? 1 : -1;
    gk.facingY = 0;
  }

  private updateHomeTeammateAI(p: SimPlayer, dt: number, baseSpeed: number, isPresser: boolean) {
    if (isPresser) {
      this.steerToward(p, this.ball.x, this.ball.y, baseSpeed * 1.06, dt);
      return;
    }

    const ballRatioX = this.ball.x / PITCH_W;
    const weAttack = this.ball.lastTouchTeam === "HOME";
    let shiftX = (ballRatioX - 0.5) * 270;
    const shiftY = (this.ball.y - PITCH_H / 2) * 0.28;

    if (weAttack && (p.pos === "DC" || p.pos === "ED" || p.pos === "EI" || p.pos === "MCO")) {
      shiftX += 125;
      if (p.pos === "DC") shiftX += 60;
    }
    if (!weAttack && p.pos === "DFC") {
      shiftX -= 65;
    }

    const tx = Math.max(80, Math.min(PITCH_W - 85, p.homeX + shiftX));
    const ty = Math.max(55, Math.min(PITCH_H - 55, p.homeY + shiftY));
    this.steerToward(p, tx, ty, baseSpeed * 0.94, dt);
  }

  private updateAwayAI(p: SimPlayer, dt: number, baseSpeed: number) {
    if (this.config.mode === "PRACTICE") {
      const tx = Math.max(PITCH_W * 0.55, Math.min(PITCH_W - 70, p.homeX));
      this.steerToward(p, tx, p.homeY, baseSpeed * 0.42, dt);
      return;
    }

    const hasBall = this.ball.ownerId === p.id;
    const nearestAway = this.findNearestPlayer("AWAY", this.ball.x, this.ball.y, true);
    const awayHasTeamBall = this.ball.lastTouchTeam === "AWAY";

    if (hasBall) {
      const distToGoal = Math.hypot(p.x - 0, p.y - PITCH_H / 2);
      const nearestHomeDef = this.findNearestPlayer("HOME", p.x, p.y, true);
      const pressureDist = nearestHomeDef ? Math.hypot(nearestHomeDef.x - p.x, nearestHomeDef.y - p.y) : 999;

      if (distToGoal < 260 && p.kickCooldown <= 0) {
        const shotProb = (distToGoal < 165 ? 0.08 : 0.03) * this.difficultyFactor;
        if (Math.random() < shotProb) {
          this.executeShot(p, 0.58 + Math.random() * 0.25, Math.random() < 0.35);
          return;
        }
      }

      if (pressureDist < 72 && p.kickCooldown <= 0 && Math.random() < 0.08 * this.difficultyFactor) {
        this.executePass(p, Math.random() < 0.35 ? "THROUGH" : "GROUND");
        return;
      }

      this.steerToward(p, 48, PITCH_H / 2 + Math.sin(this.elapsedReal * 1.6 + p.number) * 65, baseSpeed * 0.9, dt);
      return;
    }

    // Balanced defending: closest defender shadows slightly instead of swarming unfairly!
    if (nearestAway && nearestAway.id === p.id && (!awayHasTeamBall || !this.ball.ownerId)) {
      const distToBall = Math.hypot(this.ball.x - p.x, this.ball.y - p.y);
      const ownerIsHome = Boolean(this.ball.ownerId && this.ball.ownerId.startsWith("home_"));
      const owner = ownerIsHome ? this.players.find((pl) => pl.id === this.ball.ownerId) : null;

      if (owner && owner.shieldTimer > 0) {
        // Respect player's ball shielding! Keep respectful containment distance
        this.steerToward(p, this.ball.x + 36, this.ball.y, baseSpeed * 0.72, dt);
      } else {
        this.steerToward(p, this.ball.x, this.ball.y, baseSpeed * 0.88, dt);
        if (
          distToBall < 46 &&
          ownerIsHome &&
          p.tackleCooldown <= 0 &&
          Math.random() < 0.01 * this.difficultyFactor // Much fairer tackle rate!
        ) {
          this.executeTackle(p);
        }
      }
      return;
    }

    const ballRatioX = this.ball.x / PITCH_W;
    const shiftX = (ballRatioX - 0.5) * 260 + (awayHasTeamBall ? -85 : 55);
    const shiftY = (this.ball.y - PITCH_H / 2) * 0.28;
    const tx = Math.max(85, Math.min(PITCH_W - 85, p.homeX + shiftX));
    const ty = Math.max(55, Math.min(PITCH_H - 55, p.homeY + shiftY));
    this.steerToward(p, tx, ty, baseSpeed * 0.82, dt);
  }

  private updateBallPhysics(dt: number) {
    const b = this.ball;

    for (let i = b.trail.length - 1; i >= 0; i--) {
      b.trail[i].life -= dt;
      if (b.trail[i].life <= 0) b.trail.splice(i, 1);
    }

    if (b.ownerId) {
      const owner = this.players.find((p) => p.id === b.ownerId);
      if (owner) {
        const carryOffset = PLAYER_R + BALL_R + 2.8;
        const targetX = owner.x + owner.facingX * carryOffset;
        const targetY = owner.y + owner.facingY * carryOffset;
        b.x += (targetX - b.x) * Math.min(1, 28 * dt);
        b.y += (targetY - b.y) * Math.min(1, 28 * dt);
        b.z *= Math.pow(0.01, dt);
        b.vx = owner.vx;
        b.vy = owner.vy;
        b.vz = 0;
        b.spin = 0;
        b.rollAngle += Math.hypot(owner.vx, owner.vy) * dt * 0.12;
        return;
      } else {
        b.ownerId = null;
      }
    }

    // Magnus lateral curve
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 40 && Math.abs(b.spin) > 0.01) {
      const nx = -b.vy / speed;
      const ny = b.vx / speed;
      const curveAccel = b.spin * speed * 0.44;
      b.vx += nx * curveAccel * dt;
      b.vy += ny * curveAccel * dt;
      b.spin *= Math.pow(0.45, dt);
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    b.vz -= 540 * dt;

    if (b.z <= 0) {
      b.z = 0;
      if (Math.abs(b.vz) > 45) {
        b.vz *= -0.54;
        b.vx *= 0.86;
        b.vy *= 0.86;
      } else {
        b.vz = 0;
        const drag = Math.pow(0.28, dt);
        b.vx *= drag;
        b.vy *= drag;
      }
    } else {
      const airDrag = Math.pow(0.77, dt);
      b.vx *= airDrag;
      b.vy *= airDrag;
    }

    b.rollAngle += speed * dt * 0.1;

    if (speed > 360 && b.shotActive) {
      b.trail.push({
        x: b.x,
        y: b.y,
        z: b.z,
        color:
          b.shotTimed === "GREEN"
            ? "#10B981"
            : Math.abs(b.spin) > 0.35
            ? "#F5C542"
            : "#F8FAFC",
        life: 0.25,
      });
    }

    if (b.y < BALL_R) {
      b.y = BALL_R;
      b.vy = Math.abs(b.vy) * 0.65;
    } else if (b.y > PITCH_H - BALL_R) {
      b.y = PITCH_H - BALL_R;
      b.vy = -Math.abs(b.vy) * 0.65;
    }

    const inGoalMouthY = b.y > GOAL_TOP + BALL_R * 0.4 && b.y < GOAL_BOT - BALL_R * 0.4;
    const underCrossbar = b.z < GOAL_HEIGHT_Z;

    // Goalposts
    const posts = [
      { x: 0, y: GOAL_TOP },
      { x: 0, y: GOAL_BOT },
      { x: PITCH_W, y: GOAL_TOP },
      { x: PITCH_W, y: GOAL_BOT },
    ];
    for (const post of posts) {
      const dx = b.x - post.x;
      const dy = b.y - post.y;
      const dist = Math.hypot(dx, dy);
      if (dist < BALL_R + 5.5 && b.z < GOAL_HEIGHT_Z + 8) {
        const nx = dx / Math.max(0.01, dist);
        const ny = dy / Math.max(0.01, dist);
        b.x = post.x + nx * (BALL_R + 6);
        b.y = post.y + ny * (BALL_R + 6);
        const dot = b.vx * nx + b.vy * ny;
        b.vx = (b.vx - 2 * dot * nx) * 0.85;
        b.vy = (b.vy - 2 * dot * ny) * 0.85;
        b.shotActive = false;
        this.hitstopTimer = 0.055;
        this.shakeMag = Math.max(this.shakeMag, 12);
        stadiumAudio.playPostClang();
        this.spawnParticles(post.x, post.y, b.z, 18, "#FDE68A", 220, 3.6, 0.45);
        this.setCallout("¡AL PALO!", "#F5C542", 1.1);
        return;
      }
    }

    if (this.phase === "PLAYING") {
      if (b.x > PITCH_W && inGoalMouthY && underCrossbar) {
        this.handleGoal("HOME");
        return;
      }
      if (b.x < 0 && inGoalMouthY && underCrossbar) {
        this.handleGoal("AWAY");
        return;
      }
    }

    if (this.phase === "GOAL") {
      if (b.x > PITCH_W + GOAL_DEPTH - BALL_R) {
        b.x = PITCH_W + GOAL_DEPTH - BALL_R;
        b.vx *= -0.25;
        this.netRippleRight = 1;
        this.netRippleY = b.y;
      }
      if (b.x < -GOAL_DEPTH + BALL_R) {
        b.x = -GOAL_DEPTH + BALL_R;
        b.vx *= -0.25;
        this.netRippleLeft = 1;
        this.netRippleY = b.y;
      }
      return;
    }

    if (b.x < BALL_R && (!inGoalMouthY || !underCrossbar)) {
      b.x = BALL_R;
      b.vx = Math.abs(b.vx) * 0.62;
      b.shotActive = false;
    } else if (b.x > PITCH_W - BALL_R && (!inGoalMouthY || !underCrossbar)) {
      b.x = PITCH_W - BALL_R;
      b.vx = -Math.abs(b.vx) * 0.62;
      b.shotActive = false;
    }
  }

  private handleGoal(scoringTeam: "HOME" | "AWAY") {
    this.phase = "GOAL";
    this.phaseTimer = this.config.mode === "VSA" ? 1.25 : 2.0;
    this.goalCelebrateTimer = 2.0;
    this.lastGoalSide = scoringTeam;
    this.hitstopTimer = 0.06;
    this.shakeMag = 16;

    if (scoringTeam === "HOME") {
      this.homeGoals++;
      this.homeOnTarget++;
      this.netRippleRight = 1;
    } else {
      this.awayGoals++;
      this.awayOnTarget++;
      this.netRippleLeft = 1;
    }
    this.netRippleY = this.ball.y;

    const scorer =
      this.players.find((p) => p.id === this.ball.lastTouchId && p.team === scoringTeam) ??
      this.players.find((p) => p.team === scoringTeam && p.pos === "DC");
    if (scorer) {
      scorer.goals++;
      this.lastScorer = scorer.name;
      if (this.ball.lastPasserId && this.ball.lastPasserId !== scorer.id) {
        const assister = this.players.find((p) => p.id === this.ball.lastPasserId);
        if (assister && assister.team === scoringTeam) assister.assists++;
      }
    } else {
      this.lastScorer = scoringTeam === "HOME" ? this.homeCrest.teamName : this.config.opponentName;
    }

    stadiumAudio.playGoalRoar();
    stadiumAudio.playWhistle(true);
    const gx = scoringTeam === "HOME" ? PITCH_W - 10 : 10;
    this.addShockwave(gx, this.ball.y, 135, scoringTeam === "HOME" ? "#F5C542" : "#EF4444", 0.65);
    this.spawnParticles(gx, this.ball.y, 18, 52, scoringTeam === "HOME" ? "#F5C542" : "#EF4444", 310, 4.8, 1.05);
    this.spawnParticles(gx, this.ball.y, 18, 34, scoringTeam === "HOME" ? "#10B981" : "#FFFFFF", 240, 4.0, 0.9);
    this.spawnParticles(gx, this.ball.y, 24, 22, "#38BDF8", 190, 3.6, 0.95);
    this.setCallout(
      scoringTeam === "HOME" ? `¡GOLAZO DE ${scorer?.shortName ?? "ELITE"}!` : `Gol de ${this.config.opponentCode}`,
      scoringTeam === "HOME" ? "#F5C542" : "#EF4444",
      1.9
    );
    this.emitHud();
  }

  private handleBallOwnershipAndInterceptions() {
    if (this.phase !== "PLAYING") return;
    const b = this.ball;

    for (const p of this.players) {
      if (p.kickCooldown > 0 || p.stunTimer > 0) continue;

      const dx = b.x - p.x;
      const dy = b.y - p.y;
      const dist = Math.hypot(dx, dy);

      // Goalkeeper heroic shot stopping
      if (p.isGk) {
        const reach = p.diveTimer > 0 ? 33 : 22;
        if (dist < reach && b.z < GOAL_HEIGHT_Z + 6) {
          const isIncomingShot = b.shotActive && b.lastTouchTeam !== p.team;
          if (isIncomingShot) {
            const shotSpeed = Math.hypot(b.vx, b.vy);
            const beatChance =
              (b.shotTimed === "GREEN" ? 0.42 : 0.16) * Math.max(0.4, (shotSpeed - 420) / 480);
            if (Math.random() < beatChance) continue;

            p.saves++;
            if (p.team === "AWAY") this.homeOnTarget++;
            else this.awayOnTarget++;

            stadiumAudio.playSave();
            this.hitstopTimer = 0.04;
            this.shakeMag = Math.max(this.shakeMag, 8);
            this.spawnParticles(b.x, b.y, b.z, 12, "#38BDF8", 160, 3, 0.35);

            if (shotSpeed < 640 && Math.random() < 0.4) {
              b.ownerId = p.id;
              b.shotActive = false;
              b.lastTouchTeam = p.team;
              b.lastTouchId = p.id;
              p.kickCooldown = 0.35;
              this.setCallout("¡Atajada!", "#38BDF8", 0.9);
            } else {
              const outX = p.team === "HOME" ? 1 : -1;
              b.ownerId = null;
              b.vx = outX * (280 + Math.random() * 140);
              b.vy = (Math.random() - 0.5) * 320;
              b.vz = 95;
              b.shotActive = false;
              b.lastTouchTeam = p.team;
              b.lastTouchId = p.id;
              p.kickCooldown = 0.3;
              this.setCallout("¡Paradón!", "#38BDF8", 1.0);
            }
            return;
          }
        }
      }

      // Lunge tackle stealing the ball (respects player's skill move & shield protection!)
      if (p.tackleTimer > 0 && dist < 29 && b.z < 24) {
        if (b.ownerId && b.ownerId !== p.id) {
          const victim = this.players.find((pl) => pl.id === b.ownerId);
          if (
            victim &&
            victim.team !== p.team &&
            victim.skillTimer <= 0 &&
            !(victim.team === "HOME" && victim.shieldTimer > 0.25)
          ) {
            victim.stunTimer = victim.team === "HOME" ? 0.36 : 0.52;
            victim.hitFlash = 0.22;
            p.tacklesWon++;
            b.ownerId = p.id;
            b.lastTouchTeam = p.team;
            b.lastTouchId = p.id;
            b.shotActive = false;
            victim.kickCooldown = victim.team === "HOME" ? 0.45 : 0.65;
            p.shieldTimer = p.team === "HOME" ? 0.85 : 0.2;
            this.hitstopTimer = 0.032;
            this.shakeMag = Math.max(this.shakeMag, 6);
            this.spawnParticles(b.x, b.y, 4, 10, "#10B981", 120, 3, 0.32);
            if (p.team === "HOME") {
              this.activePlayerId = p.id;
              this.setCallout("¡Robo limpio!", "#10B981", 0.85);
            }
            return;
          }
        }
      }

      // Smooth velvet first-touch reception!
      const controlRadius = PLAYER_R + BALL_R + (p.team === "HOME" ? 9 : 4.5);
      if (dist < controlRadius && b.z < 30) {
        if (!b.ownerId) {
          b.ownerId = p.id;
          b.lastTouchTeam = p.team;
          b.lastTouchId = p.id;
          b.shotActive = false;
          b.targetReticle = null;
          p.shieldTimer = p.team === "HOME" ? 0.65 : 0.2; // Auto-shield on first touch!
          if (p.team === "HOME" && !p.isGk) this.activePlayerId = p.id;
          return;
        } else if (b.ownerId !== p.id) {
          const owner = this.players.find((pl) => pl.id === b.ownerId);
          if (
            owner &&
            owner.team !== p.team &&
            owner.skillTimer <= 0 &&
            owner.shieldTimer <= 0 &&
            owner.kickCooldown <= 0
          ) {
            // Very low passive steal rate against the user so dribbling feels FUN & FLUID!
            const baseChance = owner.team === "HOME" ? 0.009 : 0.055;
            const stealChance = baseChance + (p.defStat - owner.driStat - owner.phyStat * 0.2) * 0.0012;
            if (Math.random() < Math.max(0.004, Math.min(owner.team === "HOME" ? 0.025 : 0.16, stealChance))) {
              b.ownerId = p.id;
              b.lastTouchTeam = p.team;
              b.lastTouchId = p.id;
              owner.kickCooldown = 0.45;
              p.shieldTimer = p.team === "HOME" ? 0.65 : 0.2;
              p.tacklesWon++;
              stadiumAudio.playTackle();
              if (p.team === "HOME" && !p.isGk) this.activePlayerId = p.id;
              return;
            }
          }
        }
      }
    }
  }

  private updateCamera(dt: number) {
    const b = this.ball;
    const leadX = Math.max(-75, Math.min(75, b.vx * 0.14));
    const leadY = Math.max(-40, Math.min(40, b.vy * 0.08));
    const targetX = Math.max(PITCH_W * 0.28, Math.min(PITCH_W * 0.72, b.x * 0.65 + PITCH_W * 0.175 + leadX));
    const targetY = Math.max(PITCH_H * 0.36, Math.min(PITCH_H * 0.64, b.y * 0.52 + PITCH_H * 0.24 + leadY));

    this.camX += (targetX - this.camX) * Math.min(1, 5.2 * dt);
    this.camY += (targetY - this.camY) * Math.min(1, 5.2 * dt);

    const inBox = b.x < 190 || b.x > PITCH_W - 190;
    const targetZoom = this.phase === "GOAL" ? 1.12 : inBox ? 1.06 : 1.0;
    this.camZoom += (targetZoom - this.camZoom) * Math.min(1, 2.8 * dt);
  }

  private finishMatch() {
    this.phase = "FULL_TIME";
    stadiumAudio.playWhistle(true);
    this.heldKeys.clear();
    this.shotCharging = false;

    const totalPoss = Math.max(1, this.possessionHomeTime + this.possessionAwayTime);
    const homePossPct = Math.round((this.possessionHomeTime / totalPoss) * 100);
    const won = this.homeGoals > this.awayGoals;
    const draw = this.homeGoals === this.awayGoals;

    const homePlayers = this.players.filter((p) => p.team === "HOME");
    homePlayers.sort(
      (a, b) =>
        b.goals * 10 + b.assists * 6 + b.saves * 5 + b.tacklesWon * 3 + b.passesCompleted -
        (a.goals * 10 + a.assists * 6 + a.saves * 5 + a.tacklesWon * 3 + a.passesCompleted)
    );
    const mvpName = homePlayers[0]?.name ?? "Capitán";

    const diffMult = this.difficultyFactor;
    const coinsEarned = Math.round(
      ((won ? 16500 : draw ? 7500 : 3500) + this.homeGoals * 3200 + this.timedShotsGreen * 1200) * diffMult
    );
    const gemsEarned = won
      ? Math.round(
          (this.config.mode === "CHAMPIONS_CUP" || this.config.mode === "WORLD_CUP" ? 120 : 55) * diffMult
        )
      : draw
      ? 20
      : 10;
    const xpEarned = Math.round(((won ? 180 : 85) + this.homeGoals * 45) * diffMult);
    const cupsDelta =
      this.config.mode === "H2H_1V1" || this.config.mode === "VSA"
        ? won
          ? 24000
          : draw
          ? 4000
          : -8000
        : 0;

    this.emitHud();
    this.callbacks.onMatchEnd({
      homeGoals: this.homeGoals,
      awayGoals: this.awayGoals,
      homeShots: this.homeShots,
      awayShots: this.awayShots,
      homeOnTarget: this.homeOnTarget,
      awayOnTarget: this.awayOnTarget,
      homePasses: this.homePasses,
      awayPasses: this.awayPasses,
      homePossessionPct: homePossPct,
      tacklesWon: homePlayers.reduce((s, p) => s + p.tacklesWon, 0),
      saves: homePlayers.reduce((s, p) => s + p.saves, 0),
      timedShotsGreen: this.timedShotsGreen,
      mvpName,
      coinsEarned,
      gemsEarned,
      xpEarned,
      opponentName: this.config.opponentName,
      opponentCode: this.config.opponentCode,
      opponentOvr: this.config.opponentOvr,
      won,
      draw,
      mode: this.config.mode,
      tournamentRound: this.config.tournamentRound,
      cupsDelta,
    });
  }

  private emitHud() {
    const active = this.getActivePlayer();
    const totalPoss = Math.max(1, this.possessionHomeTime + this.possessionAwayTime);
    const progress = Math.min(1, this.elapsedReal / Math.max(1, this.config.durationSeconds));
    const clockMinutes =
      this.config.mode === "VSA"
        ? Math.max(0, Math.ceil(this.config.durationSeconds - this.elapsedReal))
        : this.config.mode === "PRACTICE"
        ? 0
        : Math.min(90, Math.floor(progress * 90));

    this.callbacks.onHudUpdate({
      phase: this.phase,
      clockMinutes,
      addedTime: this.addedTime,
      half: this.half,
      homeGoals: this.homeGoals,
      awayGoals: this.awayGoals,
      activePlayerName: active?.shortName ?? "ELITE",
      activePlayerOvr: active?.ovr ?? 90,
      activePlayerPos: active?.pos ?? "DC",
      activeStamina: active?.stamina ?? 1,
      powerCharge: this.shotCharge,
      isChargingShot: this.shotCharging,
      lastCallout: this.calloutTimer > 0 ? this.calloutText : "",
      lastCalloutColor: this.calloutColor,
      hasBall: Boolean(active && this.ball.ownerId === active.id),
      pressing: this.heldKeys.has("KeyQ") || this.touchPress,
      timedWindowFlash: this.timedFlash,
      possessionHomePct: Math.round((this.possessionHomeTime / totalPoss) * 100),
      opponentName: this.config.opponentName,
      opponentCode: this.config.opponentCode,
      homeCode: this.homeCrest.shortCode,
      goalScorer: this.phase === "GOAL" ? this.lastScorer : undefined,
      goalSide: this.phase === "GOAL" ? this.lastGoalSide : undefined,
    });
  }

  // ── RENDERING ──────────────────────────────────────────────────────────

  private render() {
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = this.canvas.width / dpr;
    const vh = this.canvas.height / dpr;

    ctx.clearRect(0, 0, vw, vh);

    const bgGrad = ctx.createRadialGradient(vw / 2, vh / 2, vh * 0.2, vw / 2, vh / 2, vw * 0.78);
    bgGrad.addColorStop(0, "#0E2019");
    bgGrad.addColorStop(0.6, "#081219");
    bgGrad.addColorStop(1, "#03070B");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, vw, vh);

    const baseScale = Math.min(vw / (PITCH_W + 170), vh / (PITCH_H + 145));
    const scale = baseScale * this.camZoom;

    const shakeX = (Math.random() - 0.5) * this.shakeMag * 2;
    const shakeY = (Math.random() - 0.5) * this.shakeMag * 2;

    ctx.save();
    ctx.translate(vw / 2 + shakeX, vh / 2 + shakeY);
    ctx.scale(scale, scale);
    ctx.translate(-this.camX, -this.camY);

    this.drawStadiumSurround(ctx);
    this.drawPitch(ctx);
    this.drawSkidMarks(ctx);
    this.drawGoals(ctx);
    this.drawShockwaves(ctx);
    this.drawAfterimages(ctx);
    this.drawActiveIndicators(ctx);
    this.drawPlayers(ctx);
    this.drawBall(ctx);
    this.drawParticles(ctx);
    this.drawFloatingPopups(ctx);
    this.drawFloodlightBeams(ctx);

    ctx.restore();

    const vig = ctx.createRadialGradient(vw / 2, vh / 2, vh * 0.36, vw / 2, vh / 2, vw * 0.72);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(0,0,0,0.42)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, vw, vh);

    this.drawMinimap(ctx, vw, vh);
  }

  private drawStadiumSurround(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = "#081016";
    ctx.fillRect(-130, -105, PITCH_W + 260, PITCH_H + 210);

    ctx.fillStyle = "#0A3A25";
    ctx.fillRect(-52, -24, PITCH_W + 104, PITCH_H + 48);

    const adColors = ["#0F172A", "#10B981", "#0F172A", "#F5C542", "#0F172A", "#38BDF8"];
    const segW = PITCH_W / 12;
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = adColors[i % adColors.length];
      ctx.globalAlpha = 0.8;
      ctx.fillRect(i * segW + 2, -18, segW - 4, 8);
      ctx.fillRect(i * segW + 2, PITCH_H + 10, segW - 4, 8);
    }
    ctx.globalAlpha = 1;

    const bounceAmp = this.goalCelebrateTimer > 0 ? 4.4 : 0.7;
    const nowSec = performance.now() / 1000;
    for (const c of this.crowd) {
      const wave = Math.sin(nowSec * (this.goalCelebrateTimer > 0 ? 14 : 2.2) + c.phase) * bounceAmp;
      ctx.fillStyle = c.color;
      ctx.globalAlpha = this.goalCelebrateTimer > 0 ? 0.85 : 0.42;
      ctx.fillRect(c.x, c.y + wave, 4.2, 4.2);
    }
    ctx.globalAlpha = 1;

    if (this.goalCelebrateTimer > 0) {
      for (let i = 0; i < 14; i++) {
        const fx = -80 + Math.random() * (PITCH_W + 160);
        const fy = Math.random() < 0.5 ? -30 - Math.random() * 50 : PITCH_H + 30 + Math.random() * 50;
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.beginPath();
        ctx.arc(fx, fy, 4 + Math.random() * 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawPitch(ctx: CanvasRenderingContext2D) {
    const stripes = 14;
    const stripeW = PITCH_W / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#0F5E39" : "#0C4F30";
      ctx.fillRect(i * stripeW, 0, stripeW + 0.5, PITCH_H);
    }

    const sheen = ctx.createRadialGradient(PITCH_W / 2, PITCH_H / 2, 40, PITCH_W / 2, PITCH_H / 2, PITCH_W * 0.58);
    sheen.addColorStop(0, "rgba(180,255,210,0.09)");
    sheen.addColorStop(1, "rgba(0,0,0,0.12)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, PITCH_W, PITCH_H);

    ctx.strokeStyle = "rgba(241, 245, 249, 0.85)";
    ctx.lineWidth = 2.6;
    ctx.strokeRect(0, 0, PITCH_W, PITCH_H);

    ctx.beginPath();
    ctx.moveTo(PITCH_W / 2, 0);
    ctx.lineTo(PITCH_W / 2, PITCH_H);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(PITCH_W / 2, PITCH_H / 2, 82, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "rgba(241, 245, 249, 0.9)";
    ctx.beginPath();
    ctx.arc(PITCH_W / 2, PITCH_H / 2, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeRect(0, (PITCH_H - PENALTY_H) / 2, PENALTY_W, PENALTY_H);
    ctx.strokeRect(PITCH_W - PENALTY_W, (PITCH_H - PENALTY_H) / 2, PENALTY_W, PENALTY_H);

    ctx.strokeRect(0, (PITCH_H - 180) / 2, 54, 180);
    ctx.strokeRect(PITCH_W - 54, (PITCH_H - 180) / 2, 54, 180);

    ctx.beginPath();
    ctx.arc(110, PITCH_H / 2, 3.6, 0, Math.PI * 2);
    ctx.arc(PITCH_W - 110, PITCH_H / 2, 3.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(110, PITCH_H / 2, 72, -0.78, 0.78);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH_W - 110, PITCH_H / 2, 72, Math.PI - 0.78, Math.PI + 0.78);
    ctx.stroke();

    const corners = [
      [0, 0, 0, Math.PI / 2],
      [PITCH_W, 0, Math.PI / 2, Math.PI],
      [0, PITCH_H, -Math.PI / 2, 0],
      [PITCH_W, PITCH_H, Math.PI, Math.PI * 1.5],
    ];
    for (const [cx, cy, sa, ea] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, sa, ea);
      ctx.stroke();
      ctx.fillStyle = "#F5C542";
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawGoals(ctx: CanvasRenderingContext2D) {
    const drawGoal = (isLeft: boolean) => {
      const gx = isLeft ? -GOAL_DEPTH : PITCH_W;
      const ripple = isLeft ? this.netRippleLeft : this.netRippleRight;

      ctx.fillStyle = "rgba(4, 12, 10, 0.45)";
      ctx.fillRect(gx, GOAL_TOP, GOAL_DEPTH, GOAL_W);

      ctx.strokeStyle = "rgba(226, 232, 240, 0.36)";
      ctx.lineWidth = 1.1;
      for (let y = GOAL_TOP + 10; y < GOAL_BOT; y += 12) {
        const pull = ripple * Math.exp(-Math.pow((y - this.netRippleY) / 48, 2)) * (isLeft ? -14 : 14);
        ctx.beginPath();
        ctx.moveTo(isLeft ? 0 : PITCH_W, y);
        ctx.quadraticCurveTo(gx + GOAL_DEPTH * 0.5 + pull, y, (isLeft ? -GOAL_DEPTH : PITCH_W + GOAL_DEPTH) + pull, y);
        ctx.stroke();
      }
      for (let x = gx + 10; x < gx + GOAL_DEPTH; x += 11) {
        ctx.beginPath();
        ctx.moveTo(x, GOAL_TOP);
        ctx.lineTo(x, GOAL_BOT);
        ctx.stroke();
      }

      ctx.strokeStyle = "#F8FAFC";
      ctx.lineWidth = 4.2;
      ctx.strokeRect(gx, GOAL_TOP, GOAL_DEPTH, GOAL_W);

      const postX = isLeft ? 0 : PITCH_W;
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(postX, GOAL_TOP, 5.2, 0, Math.PI * 2);
      ctx.arc(postX, GOAL_BOT, 5.2, 0, Math.PI * 2);
      ctx.fill();
    };

    drawGoal(true);
    drawGoal(false);
  }

  private drawActiveIndicators(ctx: CanvasRenderingContext2D) {
    // Pass landing reticle on grass
    if (this.ball.targetReticle) {
      const r = this.ball.targetReticle;
      const alpha = Math.max(0, r.life / 0.72);
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = alpha * 0.8;
      ctx.lineWidth = 2.4;
      const rad = 10 + (1 - alpha) * 18;
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const active = this.getActivePlayer();
    if (!active) return;

    // Pass lane line preview when dribbling
    if (this.ball.ownerId === active.id) {
      const target = this.findBestPassTarget(active, "GROUND");
      if (target) {
        ctx.save();
        ctx.strokeStyle = "rgba(56, 189, 248, 0.42)";
        ctx.lineWidth = 2.2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(active.x, active.y);
        ctx.lineTo(target.x, target.y);
        ctx.stroke();
        ctx.restore();

        ctx.strokeStyle = "rgba(56, 189, 248, 0.75)";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(target.x, target.y, PLAYER_R + 7.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Active ball-protection shield ring!
    if (active.shieldTimer > 0 && this.ball.ownerId === active.id) {
      ctx.strokeStyle = "rgba(245, 197, 66, 0.75)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(active.x, active.y, PLAYER_R + 10.5, 0, Math.PI * 2 * Math.min(1, active.shieldTimer / 0.75));
      ctx.stroke();
    }

    // Active player indicator ring
    ctx.strokeStyle = this.shotCharging
      ? this.shotCharge >= 0.62 && this.shotCharge <= 0.89
        ? "#10B981"
        : this.shotCharge > 0.93
        ? "#EF4444"
        : "#F5C542"
      : "#10B981";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(active.x, active.y, PLAYER_R + 6.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#10B981";
    ctx.beginPath();
    ctx.moveTo(active.x, active.y - PLAYER_R - 11);
    ctx.lineTo(active.x - 6, active.y - PLAYER_R - 20);
    ctx.lineTo(active.x + 6, active.y - PLAYER_R - 20);
    ctx.closePath();
    ctx.fill();

    // Shot Power Bar under player
    if (this.shotCharging) {
      const bw = 58;
      const bh = 7.5;
      const bx = active.x - bw / 2;
      const by = active.y + PLAYER_R + 12;

      ctx.fillStyle = "rgba(6, 11, 16, 0.9)";
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = "rgba(16, 185, 129, 0.38)";
      ctx.fillRect(bx + bw * 0.62, by, bw * 0.27, bh);
      ctx.fillStyle =
        this.shotCharge >= 0.62 && this.shotCharge <= 0.89
          ? "#10B981"
          : this.shotCharge > 0.93
          ? "#EF4444"
          : "#F5C542";
      ctx.fillRect(bx, by, bw * this.shotCharge, bh);
    }
  }

  private drawSkidMarks(ctx: CanvasRenderingContext2D) {
    for (const sk of this.skidMarks) {
      ctx.save();
      ctx.translate(sk.x, sk.y);
      ctx.rotate(sk.ang);
      ctx.globalAlpha = Math.min(0.42, sk.life * 0.14);
      ctx.fillStyle = "#062D1C";
      ctx.fillRect(-sk.len * 0.25, -4, sk.len, 8);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  private drawShockwaves(ctx: CanvasRenderingContext2D) {
    for (const sw of this.shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = alpha * 0.78;
      ctx.lineWidth = 3.2 * alpha + 1;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawAfterimages(ctx: CanvasRenderingContext2D) {
    for (const ai of this.afterimages) {
      const alpha = Math.max(0, ai.life / ai.maxLife) * 0.34;
      ctx.save();
      ctx.translate(ai.x, ai.y);
      ctx.rotate(ai.ang);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = ai.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 9.5, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  private drawFloodlightBeams(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const corners: [number, number][] = [
      [0, 0],
      [PITCH_W, 0],
      [0, PITCH_H],
      [PITCH_W, PITCH_H],
    ];
    for (const [cx, cy] of corners) {
      const g = ctx.createRadialGradient(cx, cy, 20, cx, cy, 310);
      g.addColorStop(0, "rgba(255, 250, 220, 0.14)");
      g.addColorStop(0.45, "rgba(180, 255, 225, 0.04)");
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, PITCH_W, PITCH_H);
    }
    ctx.restore();
  }

  private drawFloatingPopups(ctx: CanvasRenderingContext2D) {
    for (const fp of this.floatingPopups) {
      const alpha = Math.max(0, fp.life / fp.maxLife);
      ctx.save();
      ctx.globalAlpha = Math.min(1, alpha * 1.4);
      ctx.font = "800 13px 'Barlow Condensed', sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = "rgba(4, 9, 13, 0.9)";
      ctx.strokeText(fp.text, fp.x, fp.y);
      ctx.fillStyle = fp.color;
      ctx.fillText(fp.text, fp.x, fp.y);
      ctx.restore();
    }
  }

  private drawPlayers(ctx: CanvasRenderingContext2D) {
    const sorted = [...this.players].sort((a, b) => a.y - b.y);
    const nowSec = performance.now() / 1000;
    const isGoalParty = this.phase === "GOAL";

    for (const p of sorted) {
      const isHome = p.team === "HOME";
      const kitPrimary = p.isGk
        ? isHome
          ? "#14B8A6"
          : "#F97316"
        : isHome
        ? this.homeCrest.secondaryColor
        : this.config.opponentPrimary;
      const kitSecondary = isHome ? this.homeCrest.primaryColor : this.config.opponentSecondary;
      const shortsColor = isHome ? (p.isGk ? "#0F172A" : this.homeCrest.primaryColor) : "#0F172A";
      const speed = Math.hypot(p.vx, p.vy);
      const ang = Math.atan2(p.facingY, p.facingX);
      const isCelebrating = isGoalParty && p.team === this.lastGoalSide;
      const isDribbling = this.ball.ownerId === p.id;
      const strideSin = speed > 18 ? Math.sin(p.stepPhase) : 0;
      const legStride = speed > 18 ? strideSin * 9.5 : 0;
      const armSwing = speed > 18 ? -strideSin * 8.5 : 0;
      const bob = isCelebrating ? -Math.abs(Math.sin(nowSec * 12 + p.number)) * 7 : speed > 18 ? Math.abs(Math.cos(p.stepPhase)) * 1.4 : 0;

      ctx.save();
      ctx.translate(p.x, p.y);

      // 1. Grounded contact shadow ellipse
      ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
      ctx.beginPath();
      if (p.diveTimer > 0 && p.isGk) {
        ctx.ellipse(3, 8, 12, 23, 0, 0, Math.PI * 2);
      } else if (p.tackleTimer > 0) {
        ctx.save();
        ctx.rotate(ang);
        ctx.ellipse(0, 5, 22, 9, 0, 0, Math.PI * 2);
        ctx.restore();
      } else {
        ctx.ellipse(3, 8, PLAYER_R * 1.05, PLAYER_R * 0.65, 0, 0, Math.PI * 2);
      }
      ctx.fill();

      // Skill Move animated swirl / step-over / elastico energy ribbon
      if (p.skillTimer > 0) {
        ctx.save();
        if (p.skillKind === "ROULETTE") {
          ctx.rotate(p.skillTimer * Math.PI * 10);
          ctx.strokeStyle = "#38BDF8";
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(0, 0, PLAYER_R + 13, 0, Math.PI * 1.45);
          ctx.stroke();
        } else if (p.skillKind === "STEP_OVER") {
          ctx.strokeStyle = "#A78BFA";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(0, 0, PLAYER_R + 15, PLAYER_R + 5, ang, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.strokeStyle = "#F5C542";
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(0, 0, PLAYER_R + 13, ang - 1.15, ang + 1.15);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Kick swing follow-through energy slash!
      if (p.kickAnimTimer > 0) {
        ctx.save();
        ctx.rotate(ang);
        ctx.strokeStyle = this.ball.shotTimed === "GREEN" ? "#10B981" : "rgba(255,255,255,0.78)";
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.arc(6, 0, PLAYER_R + 9, -0.82, 0.82);
        ctx.stroke();
        ctx.restore();
      }

      // Subtle vertical bob when running / celebrating
      ctx.translate(0, -bob);

      // 2. Rotate articulated top-down body toward facing angle
      ctx.save();
      if (p.skillTimer > 0 && p.skillKind === "ROULETTE") {
        ctx.rotate(p.skillTimer * Math.PI * 14);
      } else if (p.diveTimer > 0 && p.isGk) {
        ctx.rotate(p.diveDirY > 0 ? Math.PI / 2 : -Math.PI / 2);
      } else {
        ctx.rotate(ang);
      }

      // Slight forward sprint lean stretch
      if (p.tackleTimer > 0) {
        ctx.scale(1.18, 0.92);
      } else if (p.diveTimer > 0 && p.isGk) {
        ctx.scale(1.22, 0.88);
      }

      const kickReach = p.kickAnimTimer > 0 ? Math.sin((p.kickAnimTimer / 0.25) * Math.PI) * 12 : 0;

      // ── 2A. ARTICULATED LEGS (Thigh/Shorts + Calf/Socks + Boots/Cleats) ──
      const drawLeg = (sideSign: number, forwardOffset: number, isSlidingLead = false) => {
        const hipY = sideSign * 5.2;
        const footX = isSlidingLead ? 20 : forwardOffset;
        const footY = sideSign * (isSlidingLead ? 3.5 : 5.6);

        // Shorts thigh
        ctx.strokeStyle = shortsColor;
        ctx.lineWidth = 6.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-2, hipY);
        ctx.lineTo(footX * 0.55, (hipY + footY) * 0.5);
        ctx.stroke();

        // Calf + team sock
        ctx.strokeStyle = p.hitFlash > 0 ? "#FFFFFF" : kitSecondary;
        ctx.lineWidth = 4.6;
        ctx.beginPath();
        ctx.moveTo(footX * 0.52, (hipY + footY) * 0.5);
        ctx.lineTo(footX, footY);
        ctx.stroke();

        // Cleat / Boot
        ctx.fillStyle = p.bootColor;
        ctx.strokeStyle = "#0F172A";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(footX + 2.2, footY, 4.6, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      };

      if (p.tackleTimer > 0) {
        // Dramatic sliding tackle pose: extended lead leg + bent trail leg
        drawLeg(-1, -7, false);
        drawLeg(1, 0, true);
      } else if (p.diveTimer > 0 && p.isGk) {
        drawLeg(-1, -13, false);
        drawLeg(1, -11, false);
      } else {
        drawLeg(-1, legStride, false);
        drawLeg(1, -legStride + kickReach, false);
      }

      // ── 2B. ARTICULATED ARMS (Jersey Sleeve + Forearm Skin + Hand/Glove) ──
      const drawArm = (sideSign: number, forwardSwing: number, outstretched = false) => {
        const shoulderX = 1;
        const shoulderY = sideSign * 9.5;
        let elbowX = forwardSwing * 0.55;
        let elbowY = sideSign * (isDribbling ? 13.5 : 12.2);
        let handX = forwardSwing * 1.15;
        let handY = sideSign * (isDribbling ? 15.2 : 13.2);

        if (isCelebrating) {
          elbowX = 6;
          elbowY = sideSign * 14.5;
          handX = 13;
          handY = sideSign * 13;
        } else if (outstretched) {
          elbowX = 10;
          elbowY = sideSign * 11;
          handX = 19;
          handY = sideSign * 9;
        } else if (p.tackleTimer > 0) {
          elbowX = -6;
          elbowY = sideSign * 13;
          handX = -12;
          handY = sideSign * 14;
        }

        // Upper arm (jersey sleeve)
        ctx.strokeStyle = p.hitFlash > 0 ? "#FFFFFF" : kitPrimary;
        ctx.lineWidth = 5.4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(shoulderX, shoulderY);
        ctx.lineTo(elbowX, elbowY);
        ctx.stroke();

        // Forearm (skin tone)
        ctx.strokeStyle = p.skinTone;
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(elbowX, elbowY);
        ctx.lineTo(handX, handY);
        ctx.stroke();

        // Hand or oversized Goalkeeper Gloves!
        if (p.isGk) {
          ctx.fillStyle = "#FFFFFF";
          ctx.strokeStyle = isHome ? "#10B981" : "#F97316";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(handX + 1.5, handY, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = p.skinTone;
          ctx.beginPath();
          ctx.arc(handX, handY, 2.7, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      const isGkDiving = p.diveTimer > 0 && p.isGk;
      drawArm(-1, armSwing, isGkDiving);
      drawArm(1, -armSwing, isGkDiving);

      // ── 2C. ATHLETIC TORSO & SHOULDERS JERSEY ──
      ctx.fillStyle = p.hitFlash > 0 ? "#FFFFFF" : kitPrimary;
      ctx.strokeStyle = kitSecondary;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 8.6, 11.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Shoulder accent stripes
      ctx.strokeStyle = isHome ? "#F5C542" : "rgba(255,255,255,0.65)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-2, -10.2);
      ctx.lineTo(3, -10.2);
      ctx.moveTo(-2, 10.2);
      ctx.lineTo(3, 10.2);
      ctx.stroke();

      // Shirt number cleanly oriented on the torso back
      ctx.save();
      ctx.rotate(-ang);
      if (p.diveTimer > 0 && p.isGk) {
        ctx.rotate(ang - (p.diveDirY > 0 ? Math.PI / 2 : -Math.PI / 2));
      }
      ctx.fillStyle = p.hitFlash > 0 ? "#060B10" : "#FFFFFF";
      ctx.font = "800 9px 'Barlow Condensed', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(p.number), -3 * Math.cos(ang), -3 * Math.sin(ang));
      ctx.restore();

      // ── 2D. HEAD & STYLED HAIR ──
      const headX = 3.2;
      ctx.fillStyle = p.skinTone;
      ctx.strokeStyle = "rgba(15,23,42,0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(headX, 0, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hair styles (0: full cap, 1: fade, 2: swept back, 3: buzz)
      ctx.fillStyle = p.hairColor;
      if (p.hairStyle === 0) {
        ctx.beginPath();
        ctx.arc(headX - 1.1, 0, 5.9, Math.PI * 0.42, Math.PI * 1.58);
        ctx.fill();
      } else if (p.hairStyle === 1) {
        ctx.beginPath();
        ctx.ellipse(headX - 1.4, 0, 4.4, 4.8, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.hairStyle === 2) {
        ctx.beginPath();
        ctx.arc(headX - 1.8, 0, 5.4, Math.PI * 0.35, Math.PI * 1.65);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(headX - 6.2, 0, 2.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.arc(headX - 0.8, 0, 5.6, Math.PI * 0.5, Math.PI * 1.5);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.restore(); // end body rotation
      ctx.restore(); // end player translate

      if (p.id === this.activePlayerId || p.id === this.ball.ownerId) {
        ctx.font = "600 10px 'Plus Jakarta Sans', sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(6, 11, 16, 0.82)";
        ctx.fillRect(p.x - 34, p.y - PLAYER_R - 38, 68, 14);
        ctx.fillStyle = "#F8FAFC";
        ctx.fillText(p.shortName.slice(0, 10), p.x, p.y - PLAYER_R - 27);
      }
    }
  }

  private drawBall(ctx: CanvasRenderingContext2D) {
    const b = this.ball;

    for (const t of b.trail) {
      const alpha = Math.max(0, t.life / 0.25) * 0.6;
      ctx.fillStyle = t.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(t.x, t.y - t.z * 0.7, BALL_R * (0.4 + alpha * 0.75), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const shadowScale = Math.max(0.45, 1 - b.z / 210);
    ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
    ctx.beginPath();
    ctx.ellipse(b.x + 2, b.y + 4, BALL_R * shadowScale * 1.15, BALL_R * shadowScale * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();

    const drawY = b.y - b.z * 0.75;
    const drawR = BALL_R * (1 + b.z / 280);

    ctx.save();
    ctx.translate(b.x, drawY);
    ctx.rotate(b.rollAngle);

    ctx.fillStyle = "#F8FAFC";
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, drawR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#0F172A";
    ctx.beginPath();
    ctx.arc(0, 0, drawR * 0.36, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * drawR * 0.72, Math.sin(a) * drawR * 0.72, drawR * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D) {
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y - pt.z * 0.6, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private drawMinimap(ctx: CanvasRenderingContext2D, vw: number, vh: number) {
    const mw = Math.min(184, vw * 0.24);
    const mh = mw * (PITCH_H / PITCH_W);
    const mx = (vw - mw) / 2;
    const my = vh - mh - 14;

    ctx.save();
    ctx.fillStyle = "rgba(6, 15, 13, 0.72)";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 1;
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeRect(mx, my, mw, mh);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.beginPath();
    ctx.moveTo(mx + mw / 2, my);
    ctx.lineTo(mx + mw / 2, my + mh);
    ctx.stroke();

    for (const p of this.players) {
      const px = mx + (p.x / PITCH_W) * mw;
      const py = my + (p.y / PITCH_H) * mh;
      ctx.fillStyle =
        p.id === this.activePlayerId ? "#F5C542" : p.team === "HOME" ? "#10B981" : "#EF4444";
      ctx.beginPath();
      ctx.arc(px, py, p.id === this.activePlayerId ? 3.5 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    const bx = mx + (this.ball.x / PITCH_W) * mw;
    const by = my + (this.ball.y / PITCH_H) * mh;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
