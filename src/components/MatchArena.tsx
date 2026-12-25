import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Gamepad2,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { stadiumAudio } from "../game/audio";
import { FootballEngine } from "../game/engine";
import { CameraMode3D, Match3DRenderer } from "../game/renderer3d";
import {
  ActiveMatchPlayer,
  CustomCrest,
  MatchConfig,
  MatchHudSnapshot,
  MatchStats,
} from "../game/types";
import { ClubCrestSvg } from "./ClubCrestSvg";
import { tryEnterLandscape } from "./LandscapeGuard";
import { VirtualJoystick } from "./VirtualJoystick";

interface MatchArenaProps {
  config: MatchConfig;
  roster: ActiveMatchPlayer[];
  crest: CustomCrest;
  muted: boolean;
  onToggleMute: () => void;
  onMatchFinish: (stats: MatchStats) => void;
  onExitMatch: () => void;
  onRematch: () => void;
}

export const MatchArena: React.FC<MatchArenaProps> = ({
  config,
  roster,
  crest,
  muted,
  onToggleMute,
  onMatchFinish,
  onExitMatch,
  onRematch,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FootballEngine | null>(null);
  const renderer3dRef = useRef<Match3DRenderer | null>(null);
  const sprintBtnRef = useRef(false);
  const stickSprintRef = useRef(false);
  const [cameraMode, setCameraMode] = useState<CameraMode3D>("TV");
  const [hud, setHud] = useState<MatchHudSnapshot>({
    phase: "KICKOFF",
    clockMinutes: 0,
    addedTime: 2,
    half: 1,
    homeGoals: 0,
    awayGoals: 0,
    activePlayerName: roster[6]?.card.shortName ?? "ELITE",
    activePlayerOvr: roster[6]?.effectiveOvr ?? 90,
    activePlayerPos: roster[6]?.position ?? "DC",
    activeStamina: 1,
    powerCharge: 0,
    isChargingShot: false,
    lastCallout: "",
    lastCalloutColor: "#10B981",
    hasBall: false,
    pressing: false,
    timedWindowFlash: "NONE",
    possessionHomePct: 50,
    opponentName: config.opponentName,
    opponentCode: config.opponentCode,
    homeCode: crest.shortCode,
  });
  const [finalStats, setFinalStats] = useState<MatchStats | null>(null);
  const [showTouchPad, setShowTouchPad] = useState(false);

  useEffect(() => {
    setShowTouchPad(
      "ontouchstart" in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 1024
    );
  }, []);

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new FootballEngine(null, config, roster, crest, {
      onHudUpdate: (snap) => setHud(snap),
      onMatchEnd: (stats) => {
        setFinalStats(stats);
        onMatchFinish(stats);
      },
    });
    const renderer3d = new Match3DRenderer(mountRef.current, engine);
    renderer3d.setCameraMode(cameraMode);
    engineRef.current = engine;
    renderer3dRef.current = renderer3d;
    renderer3d.start();

    return () => {
      renderer3d.destroy();
      engine.destroy();
      renderer3dRef.current = null;
      engineRef.current = null;
    };
    // Mount 3D engine once per match instance
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  useEffect(() => {
    renderer3dRef.current?.setCameraMode(cameraMode);
  }, [cameraMode]);

  const cycleCamera = () => {
    setCameraMode((prev) => (prev === "TV" ? "ACTION" : prev === "ACTION" ? "TACTICAL" : "TV"));
    stadiumAudio.playUiTick();
  };

  const handleJoystickChange = useCallback((dx: number, dy: number, autoSprint: boolean) => {
    stickSprintRef.current = autoSprint;
    engineRef.current?.setTouchMove(dx, dy);
    engineRef.current?.setTouchSprint(autoSprint || sprintBtnRef.current);
  }, []);

  const setSprintButton = (active: boolean) => {
    sprintBtnRef.current = active;
    engineRef.current?.setTouchSprint(active || stickSprintRef.current);
  };

  const cameraLabel =
    cameraMode === "TV" ? "TV 3D" : cameraMode === "ACTION" ? "Acción" : "Aérea";

  return (
    <div className="relative w-full h-[100dvh] bg-[#03070B] overflow-hidden select-none">
      {/* Isolated 3D WebGL Stadium Container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Low-Occlusion Broadcast HUD Wrapper (pointer-events-none) */}
      <div className="pointer-events-none fixed inset-0 flex flex-col justify-between p-3 sm:p-4">
        {/* Top Broadcast Scoreboard */}
        <div className="flex items-start justify-between gap-2">
          {/* Score Bug */}
          <div className="flex items-center gap-0 rounded-lg overflow-hidden bg-[#060B10]/85 border border-white/15 shadow-lg">
            <div className="flex items-center gap-2 px-3 py-1.5">
              <ClubCrestSvg crest={crest} size={22} />
              <span className="font-display text-lg font-extrabold tracking-wide text-white">
                {hud.homeCode}
              </span>
            </div>
            <div className="px-3.5 py-1.5 bg-emerald-500 text-slate-950 font-mono-num text-lg font-extrabold flex items-center gap-2">
              <span>{hud.homeGoals}</span>
              <span className="opacity-60">-</span>
              <span>{hud.awayGoals}</span>
            </div>
            <div className="flex items-center gap-2 px-3 py-1.5">
              <span className="font-display text-lg font-extrabold tracking-wide text-slate-200">
                {hud.opponentCode}
              </span>
            </div>
            <div className="px-3 py-1.5 border-l border-white/10 font-mono-num text-sm font-bold text-amber-300">
              {config.mode === "PRACTICE"
                ? "LIBRE"
                : config.mode === "VSA"
                ? `${hud.clockMinutes}s`
                : `${String(hud.clockMinutes).padStart(2, "0")}'`}
            </div>
          </div>

          {/* Right Quick Actions */}
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              onClick={cycleCamera}
              aria-label="Cambiar cámara 3D"
              className="px-2.5 py-2 rounded-lg bg-[#060B10]/85 border border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/20 text-xs font-display font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5" />
              {cameraLabel}
            </button>
            <button
              onClick={() => setShowTouchPad((v) => !v)}
              aria-label="Mostrar u ocultar joystick virtual"
              className={`p-2 rounded-lg border transition-colors ${
                showTouchPad
                  ? "bg-emerald-500/25 border-emerald-400/50 text-emerald-300"
                  : "bg-[#060B10]/80 border-white/15 text-slate-300 hover:bg-white/15"
              }`}
            >
              <Gamepad2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => void tryEnterLandscape(true)}
              aria-label="Pantalla completa horizontal"
              className="p-2 rounded-lg bg-[#060B10]/80 border border-white/15 text-slate-200 hover:bg-white/15 transition-colors"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              onClick={onToggleMute}
              aria-label={muted ? "Activar sonido" : "Silenciar sonido"}
              className="p-2 rounded-lg bg-[#060B10]/80 border border-white/15 text-slate-200 hover:bg-white/15 transition-colors"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={() => engineRef.current?.togglePause()}
              aria-label="Pausar partido"
              className="p-2 rounded-lg bg-[#060B10]/80 border border-white/15 text-slate-200 hover:bg-white/15 transition-colors"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center Callout Banner (Timed shot, Goal, Post, Skill) */}
        <div className="flex flex-col items-center justify-center flex-1">
          {hud.phase === "GOAL" && (
            <div className="text-center animate-walkout-burst">
              <div className="font-display text-6xl sm:text-8xl font-extrabold italic tracking-tight text-amber-300 drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)]">
                {hud.goalSide === "HOME" ? "¡GOOOL!" : "GOL RIVAL"}
              </div>
              <div className="font-display text-2xl font-bold text-white tracking-wide mt-1 drop-shadow">
                {hud.goalScorer}
              </div>
            </div>
          )}
          {hud.phase !== "GOAL" && hud.lastCallout && (
            <div
              className="font-display text-3xl sm:text-4xl font-extrabold tracking-wide drop-shadow-[0_4px_14px_rgba(0,0,0,0.9)]"
              style={{ color: hud.lastCalloutColor }}
            >
              {hud.lastCallout}
            </div>
          )}
        </div>

        {/* Bottom HUD Row: Active Player Card Readout + Action Buttons */}
        <div className="flex items-end justify-between gap-4">
          {/* Active Player Compact Bar */}
          <div className="rounded-lg bg-[#060B10]/82 border border-white/15 px-3 py-2 min-w-[180px]">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-display text-lg font-extrabold text-white tracking-wide truncate max-w-[120px]">
                {hud.activePlayerName}
              </span>
              <span className="font-mono-num text-xs font-bold text-amber-300">
                {hud.activePlayerOvr} {hud.activePlayerPos}
              </span>
            </div>
            {/* Stamina bar */}
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${Math.round(hud.activeStamina * 100)}%`,
                  backgroundColor: hud.activeStamina > 0.38 ? "#10B981" : "#EF4444",
                }}
              />
            </div>
            <div className="mt-1 hidden md:block text-[10px] text-slate-400">
              WASD · E Pase · Q Filtrado · B Elevado · Espacio Tiro · F Rosca · R/Z/V Regates
            </div>
          </div>

          {/* Interactive Action Controls (Always clickable/tappable for touch & mouse comfort!) */}
          <div className="pointer-events-auto flex flex-wrap justify-end items-end gap-1.5 z-30">
            <button
              onPointerDown={() => setSprintButton(true)}
              onPointerUp={() => setSprintButton(false)}
              onPointerLeave={() => setSprintButton(false)}
              onPointerCancel={() => setSprintButton(false)}
              className="px-2.5 py-2 rounded-lg bg-[#060B10]/85 border border-emerald-400/45 text-emerald-300 font-display text-xs font-bold tracking-wide hover:bg-emerald-500/20 active:scale-95 transition-transform"
            >
              Sprint
            </button>
            <button
              onPointerDown={() => engineRef.current?.actionSkill("ROULETTE")}
              className="px-2.5 py-2 rounded-lg bg-[#060B10]/85 border border-sky-400/40 text-sky-300 font-display text-xs font-bold tracking-wide hover:bg-sky-500/20 active:scale-95 transition-transform"
            >
              Ruleta
            </button>
            <button
              onPointerDown={() => engineRef.current?.actionSkill("STEP_OVER")}
              className="hidden sm:block px-2.5 py-2 rounded-lg bg-[#060B10]/85 border border-violet-400/40 text-violet-300 font-display text-xs font-bold tracking-wide hover:bg-violet-500/20 active:scale-95 transition-transform"
            >
              Bicicleta
            </button>
            <button
              onPointerDown={() => engineRef.current?.actionSkill("ELASTICO")}
              className="hidden sm:block px-2.5 py-2 rounded-lg bg-[#060B10]/85 border border-amber-400/40 text-amber-300 font-display text-xs font-bold tracking-wide hover:bg-amber-500/20 active:scale-95 transition-transform"
            >
              Elástico
            </button>
            <button
              onPointerDown={() => engineRef.current?.actionLob()}
              className="px-2.5 py-2 rounded-lg bg-[#060B10]/85 border border-amber-300/35 text-amber-200 font-display text-xs font-bold tracking-wide hover:bg-white/15 active:scale-95 transition-transform"
            >
              Elevado
            </button>
            <button
              onPointerDown={() => engineRef.current?.actionThrough()}
              className="px-2.5 py-2 rounded-lg bg-[#060B10]/85 border border-white/20 text-slate-100 font-display text-xs font-bold tracking-wide hover:bg-white/15 active:scale-95 transition-transform"
            >
              {hud.hasBall ? "Filtrado" : "Presión"}
            </button>
            <button
              onPointerDown={() => engineRef.current?.actionPass()}
              className="px-3 py-2.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white font-display text-base font-bold tracking-wide active:scale-95 transition-transform"
            >
              {hud.hasBall ? "Pase" : "Cambiar"}
            </button>
            {hud.hasBall && (
              <button
                onPointerDown={() => engineRef.current?.beginShot(true)}
                onPointerUp={() => engineRef.current?.releaseShot()}
                onPointerLeave={() => engineRef.current?.releaseShot()}
                onPointerCancel={() => engineRef.current?.releaseShot()}
                className="px-3 py-2.5 rounded-lg bg-sky-500/90 hover:bg-sky-400 text-slate-950 font-display text-sm font-extrabold tracking-wide active:scale-95 transition-transform"
              >
                Rosca
              </button>
            )}
            <button
              onPointerDown={() => engineRef.current?.beginShot(false)}
              onPointerUp={() => engineRef.current?.releaseShot()}
              onPointerLeave={() => engineRef.current?.releaseShot()}
              onPointerCancel={() => engineRef.current?.releaseShot()}
              className="px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-base font-extrabold tracking-wide active:scale-95 transition-transform"
            >
              {hud.hasBall ? "Tiro" : "Entrada"}
            </button>
          </div>
        </div>
      </div>

      {/* Upgraded Dynamic Floating Multi-Touch Virtual Joystick */}
      <VirtualJoystick
        visible={
          showTouchPad &&
          hud.phase !== "PAUSED" &&
          hud.phase !== "HALF_TIME" &&
          hud.phase !== "FULL_TIME"
        }
        onChange={handleJoystickChange}
      />

      {/* Half-Time Modal */}
      {hud.phase === "HALF_TIME" && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl bg-[#0D161F] border border-white/15 p-6 text-center shadow-2xl">
            <div className="font-display text-sm font-bold tracking-widest text-amber-300">
              Entretiempo
            </div>
            <div className="mt-3 flex items-center justify-center gap-6">
              <div className="flex flex-col items-center">
                <ClubCrestSvg crest={crest} size={46} />
                <span className="font-display text-xl font-bold text-white mt-1">{hud.homeCode}</span>
              </div>
              <div className="font-mono-num text-5xl font-extrabold text-emerald-400">
                {hud.homeGoals} - {hud.awayGoals}
              </div>
              <div className="flex flex-col items-center">
                <div className="w-11 h-11 rounded-full border-2 border-white/20 flex items-center justify-center font-display font-bold text-white bg-slate-800">
                  {hud.opponentCode}
                </div>
                <span className="font-display text-xl font-bold text-slate-300 mt-1">{hud.opponentCode}</span>
              </div>
            </div>
            <p className="mt-3 text-sm text-slate-400 font-mono-num">
              Posesión {hud.possessionHomePct}% — {100 - hud.possessionHomePct}%
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                onClick={() => engineRef.current?.resumeSecondHalf()}
                className="px-6 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-xl font-bold flex items-center gap-2 transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                Iniciar 2° Tiempo
              </button>
              <button
                onClick={onExitMatch}
                className="px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 font-display text-lg font-bold transition-colors"
              >
                Salir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {hud.phase === "PAUSED" && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-xl bg-[#0D161F] border border-white/15 p-6 text-center shadow-2xl">
            <h2 className="font-display text-4xl font-extrabold text-white">Pausa</h2>
            <p className="text-sm text-slate-400 mt-1 font-mono-num">
              {hud.homeCode} {hud.homeGoals} - {hud.awayGoals} {hud.opponentCode} · {hud.clockMinutes}&apos;
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                onClick={() => engineRef.current?.togglePause()}
                className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-xl font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                Reanudar
              </button>
              <button
                onClick={() => {
                  stadiumAudio.playUiTick();
                  onRematch();
                }}
                className="w-full py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-display text-lg font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Reiniciar partido
              </button>
              <button
                onClick={onExitMatch}
                className="w-full py-2.5 rounded-lg bg-transparent hover:bg-white/10 text-slate-300 font-display text-lg font-bold transition-colors"
              >
                Volver al Club
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Time Results Modal */}
      {hud.phase === "FULL_TIME" && finalStats && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
          <div className="w-full max-w-lg rounded-xl bg-[#0D161F] border border-white/15 p-6 shadow-2xl">
            <div className="text-center">
              <div className="inline-flex items-center gap-2 font-display text-sm font-bold tracking-widest uppercase text-amber-300">
                <Trophy className="w-4 h-4" />
                {finalStats.won ? "Victoria" : finalStats.draw ? "Empate" : "Final del Partido"}
              </div>
              <div className="mt-2 flex items-center justify-center gap-6">
                <div className="flex flex-col items-center">
                  <ClubCrestSvg crest={crest} size={50} />
                  <span className="font-display text-xl font-bold text-white mt-1">{hud.homeCode}</span>
                </div>
                <div className="font-mono-num text-5xl font-extrabold text-white">
                  {finalStats.homeGoals} - {finalStats.awayGoals}
                </div>
                <div className="flex flex-col items-center">
                  <div className="w-12 h-12 rounded-full border-2 border-white/20 flex items-center justify-center font-display font-bold text-white bg-slate-800">
                    {finalStats.opponentCode}
                  </div>
                  <span className="font-display text-xl font-bold text-slate-300 mt-1">{finalStats.opponentCode}</span>
                </div>
              </div>
            </div>

            {/* Stats Table */}
            <div className="mt-5 space-y-2 border-y border-white/10 py-4 text-sm font-mono-num">
              <div className="flex justify-between">
                <span className="text-emerald-400 font-bold">{finalStats.homePossessionPct}%</span>
                <span className="font-sans text-slate-400 text-xs">Posesión</span>
                <span className="text-slate-300">{100 - finalStats.homePossessionPct}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white font-bold">{finalStats.homeShots} ({finalStats.homeOnTarget})</span>
                <span className="font-sans text-slate-400 text-xs">Tiros (a puerta)</span>
                <span className="text-slate-300">{finalStats.awayShots} ({finalStats.awayOnTarget})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white font-bold">{finalStats.homePasses}</span>
                <span className="font-sans text-slate-400 text-xs">Pases completados</span>
                <span className="text-slate-300">{finalStats.awayPasses}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-emerald-400 font-bold">{finalStats.timedShotsGreen}</span>
                <span className="font-sans text-slate-400 text-xs">Tiros perfectos</span>
                <span className="text-slate-500">—</span>
              </div>
              <div className="flex justify-between pt-1">
                <span className="text-amber-300 font-bold font-sans">{finalStats.mvpName}</span>
                <span className="font-sans text-slate-400 text-xs">MVP del partido</span>
                <span className="text-slate-400 text-xs">{finalStats.opponentName}</span>
              </div>
            </div>

            {/* Rewards strip */}
            <div className="mt-4 flex items-center justify-around text-center font-mono-num">
              <div>
                <div className="text-xs text-slate-400 font-sans">Monedas</div>
                <div className="text-lg font-bold text-amber-300">+{finalStats.coinsEarned.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-xs text-slate-400 font-sans">Gemas</div>
                <div className="text-lg font-bold text-sky-400">+{finalStats.gemsEarned}</div>
              </div>
              <div>
                <div className="text-xs text-slate-400 font-sans">Entreno XP</div>
                <div className="text-lg font-bold text-emerald-400">+{finalStats.xpEarned}</div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                onClick={onRematch}
                className="flex-1 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-xl font-bold transition-colors"
              >
                Revancha
              </button>
              <button
                onClick={onExitMatch}
                className="flex-1 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-display text-xl font-bold transition-colors"
              >
                Volver al Club
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
