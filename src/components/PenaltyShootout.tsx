import React, { useState } from "react";
import { Maximize2, Trophy } from "lucide-react";
import { stadiumAudio } from "../game/audio";
import { CustomCrest, MatchConfig, MatchStats } from "../game/types";
import { ClubCrestSvg } from "./ClubCrestSvg";
import { tryEnterLandscape } from "./LandscapeGuard";

interface PenaltyShootoutProps {
  config: MatchConfig;
  crest: CustomCrest;
  onFinish: (stats: MatchStats) => void;
  onExit: () => void;
}

const TARGETS = [
  { id: 0, label: "Sup. Izq", x: 18, y: 24, dive: "LEFT_HIGH" },
  { id: 1, label: "Sup. Cen", x: 50, y: 20, dive: "UP" },
  { id: 2, label: "Sup. Der", x: 82, y: 24, dive: "RIGHT_HIGH" },
  { id: 3, label: "Inf. Izq", x: 18, y: 74, dive: "LEFT_LOW" },
  { id: 4, label: "Inf. Cen", x: 50, y: 76, dive: "STAY" },
  { id: 5, label: "Inf. Der", x: 82, y: 74, dive: "RIGHT_LOW" },
] as const;

const ArticulatedKeeperSvg: React.FC<{
  jerseyColor: string;
  shortsColor: string;
  dive: string;
}> = ({ jerseyColor, shortsColor, dive }) => {
  const isLeft = dive.startsWith("LEFT");
  const isRight = dive.startsWith("RIGHT");
  const isHigh = dive.endsWith("HIGH") || dive === "UP";
  const tilt = isLeft ? (isHigh ? -62 : -76) : isRight ? (isHigh ? 62 : 76) : 0;
  const armStretch = isLeft || isRight || isHigh ? -32 : -8;

  return (
    <svg
      viewBox="-55 -55 110 120"
      className="w-24 h-28 drop-shadow-[0_12px_18px_rgba(0,0,0,0.65)] transition-transform duration-300 ease-out"
      style={{ transform: `rotate(${tilt}deg)` }}
    >
      {/* Left Leg + Sock + Boot */}
      <g>
        <line x1="-10" y1="18" x2={isLeft ? -22 : -13} y2={isRight ? 40 : 48} stroke={shortsColor} strokeWidth="9" strokeLinecap="round" />
        <line x1={isLeft ? -16 : -12} y1="30" x2={isLeft ? -24 : -13} y2="49" stroke="#F8FAFC" strokeWidth="6" strokeLinecap="round" />
        <ellipse cx={isLeft ? -26 : -14} cy="52" rx="7" ry="4" fill="#0F172A" stroke="#34D399" strokeWidth="1.2" />
      </g>
      {/* Right Leg + Sock + Boot */}
      <g>
        <line x1="10" y1="18" x2={isRight ? 22 : 13} y2={isLeft ? 40 : 48} stroke={shortsColor} strokeWidth="9" strokeLinecap="round" />
        <line x1={isRight ? 16 : 12} y1="30" x2={isRight ? 24 : 13} y2="49" stroke="#F8FAFC" strokeWidth="6" strokeLinecap="round" />
        <ellipse cx={isRight ? 26 : 14} cy="52" rx="7" ry="4" fill="#0F172A" stroke="#34D399" strokeWidth="1.2" />
      </g>
      {/* Shorts */}
      <rect x="-15" y="10" width="30" height="14" rx="4" fill={shortsColor} />
      {/* Left Arm + Glove */}
      <line x1="-15" y1="-10" x2="-36" y2={armStretch} stroke={jerseyColor} strokeWidth="7.5" strokeLinecap="round" />
      <line x1="-26" y1={(armStretch - 10) / 2} x2="-39" y2={armStretch - 6} stroke="#E2B089" strokeWidth="5.5" strokeLinecap="round" />
      <circle cx="-41" cy={armStretch - 8} r="7" fill="#FFFFFF" stroke="#10B981" strokeWidth="2" />
      {/* Right Arm + Glove */}
      <line x1="15" y1="-10" x2="36" y2={armStretch} stroke={jerseyColor} strokeWidth="7.5" strokeLinecap="round" />
      <line x1="26" y1={(armStretch - 10) / 2} x2="39" y2={armStretch - 6} stroke="#E2B089" strokeWidth="5.5" strokeLinecap="round" />
      <circle cx="41" cy={armStretch - 8} r="7" fill="#FFFFFF" stroke="#10B981" strokeWidth="2" />
      {/* Torso Jersey */}
      <path d="M -17 -14 Q 0 -18 17 -14 L 14 14 L -14 14 Z" fill={jerseyColor} stroke="#FFFFFF" strokeWidth="1.4" />
      <text x="0" y="5" textAnchor="middle" fill="#060B10" fontSize="14" fontWeight="900" fontFamily="Barlow Condensed, sans-serif">
        1
      </text>
      {/* Head + Hair */}
      <circle cx="0" cy="-26" r="10.5" fill="#E2B089" stroke="#9A6B47" strokeWidth="1" />
      <path d="M -10 -28 A 10.5 10.5 0 0 1 10 -28 Q 6 -37 0 -36 Q -6 -37 -10 -28 Z" fill="#1F2937" />
    </svg>
  );
};

const ArticulatedKickerSvg: React.FC<{
  jerseyColor: string;
  shortsColor: string;
  kicking: boolean;
}> = ({ jerseyColor, shortsColor, kicking }) => {
  return (
    <svg
      viewBox="-55 -55 110 120"
      className="w-24 h-28 drop-shadow-[0_14px_16px_rgba(0,0,0,0.6)] pointer-events-none transition-transform duration-200 ease-out"
      style={{ transform: kicking ? "translateY(-14px) scale(0.95)" : "translateY(0)" }}
    >
      {/* Planted Left Leg */}
      <line x1="-8" y1="16" x2="-14" y2="48" stroke={shortsColor} strokeWidth="9" strokeLinecap="round" />
      <line x1="-11" y1="32" x2="-14" y2="49" stroke={jerseyColor} strokeWidth="6" strokeLinecap="round" />
      <ellipse cx="-15" cy="52" rx="7.5" ry="4" fill="#0F172A" stroke="#F5C542" strokeWidth="1.2" />
      {/* Swinging Right Kicking Leg */}
      <g
        style={{
          transformOrigin: "8px 16px",
          transform: kicking ? "rotate(-48deg)" : "rotate(12deg)",
          transition: "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <line x1="8" y1="16" x2="18" y2="46" stroke={shortsColor} strokeWidth="9" strokeLinecap="round" />
        <line x1="12" y1="30" x2="19" y2="48" stroke={jerseyColor} strokeWidth="6" strokeLinecap="round" />
        <ellipse cx="21" cy="51" rx="8" ry="4.2" fill="#F5C542" stroke="#0F172A" strokeWidth="1.2" />
      </g>
      {/* Shorts */}
      <rect x="-14" y="10" width="28" height="13" rx="4" fill={shortsColor} />
      {/* Left Balance Arm */}
      <line x1="-15" y1="-10" x2={kicking ? -34 : -26} y2={kicking ? -20 : 6} stroke={jerseyColor} strokeWidth="7" strokeLinecap="round" />
      <circle cx={kicking ? -36 : -28} cy={kicking ? -22 : 8} r="4.5" fill="#D49B72" />
      {/* Right Arm */}
      <line x1="15" y1="-10" x2={kicking ? 30 : 25} y2={kicking ? 12 : 4} stroke={jerseyColor} strokeWidth="7" strokeLinecap="round" />
      <circle cx={kicking ? 32 : 27} cy={kicking ? 14 : 6} r="4.5" fill="#D49B72" />
      {/* Back of Jersey */}
      <path d="M -16 -14 Q 0 -18 16 -14 L 13 13 L -13 13 Z" fill={jerseyColor} stroke="#F5C542" strokeWidth="1.5" />
      <text x="0" y="5" textAnchor="middle" fill="#FFFFFF" fontSize="14" fontWeight="900" fontFamily="Barlow Condensed, sans-serif">
        9
      </text>
      {/* Head + Hair (back view) */}
      <circle cx="0" cy="-26" r="10.5" fill="#D49B72" />
      <circle cx="0" cy="-28" r="10" fill="#18181B" />
    </svg>
  );
};

export const PenaltyShootout: React.FC<PenaltyShootoutProps> = ({
  config,
  crest,
  onFinish,
  onExit,
}) => {
  const [role, setRole] = useState<"SHOOT" | "SAVE">("SHOOT");
  const [round, setRound] = useState(1);
  const [homeScore, setHomeScore] = useState(0);
  const [awayScore, setAwayScore] = useState(0);
  const [homeLog, setHomeLog] = useState<boolean[]>([]);
  const [awayLog, setAwayLog] = useState<boolean[]>([]);
  const [lastMsg, setLastMsg] = useState("Elige la esquina para disparar");
  const [keeperPos, setKeeperPos] = useState<number>(4);
  const [ballPos, setBallPos] = useState<number | null>(null);
  const [animating, setAnimating] = useState(false);
  const [kickerSwinging, setKickerSwinging] = useState(false);
  const [shake, setShake] = useState(false);
  const [netHit, setNetHit] = useState(false);
  const [ended, setEnded] = useState(false);

  const finalize = (h: number, a: number) => {
    setEnded(true);
    const won = h > a;
    onFinish({
      homeGoals: h,
      awayGoals: a,
      homeShots: homeLog.length + (role === "SHOOT" ? 1 : 0),
      awayShots: awayLog.length + (role === "SAVE" ? 1 : 0),
      homeOnTarget: h,
      awayOnTarget: a,
      homePasses: 0,
      awayPasses: 0,
      homePossessionPct: 50,
      tacklesWon: 0,
      saves: awayLog.filter((g) => !g).length,
      timedShotsGreen: h,
      mvpName: crest.teamName,
      coinsEarned: won ? 20000 : 7000,
      gemsEarned: won ? 85 : 18,
      xpEarned: won ? 180 : 85,
      opponentName: config.opponentName,
      opponentCode: config.opponentCode,
      opponentOvr: config.opponentOvr,
      won,
      draw: h === a,
      mode: "PENALTIES",
    });
  };

  const handlePick = (targetId: number) => {
    if (animating || ended) return;
    stadiumAudio.unlock();
    setAnimating(true);
    setKickerSwinging(true);
    const aiPick = Math.floor(Math.random() * TARGETS.length);

    if (role === "SHOOT") {
      setBallPos(targetId);
      setKeeperPos(aiPick);
      const isGoal = aiPick !== targetId;
      const nextH = homeScore + (isGoal ? 1 : 0);
      setHomeScore(nextH);
      setHomeLog((p) => [...p, isGoal]);
      setShake(true);
      window.setTimeout(() => setShake(false), 380);

      if (isGoal) {
        setNetHit(true);
        stadiumAudio.playGoalRoar();
        setLastMsg("¡GOOOL! Engañaste al portero");
      } else {
        stadiumAudio.playSave();
        setLastMsg("¡Atajado por el arquero rival!");
      }

      window.setTimeout(() => {
        setBallPos(null);
        setKeeperPos(4);
        setKickerSwinging(false);
        setNetHit(false);
        setRole("SAVE");
        setLastMsg("¡Elige hacia dónde te lanzas!");
        setAnimating(false);
      }, 950);
    } else {
      setBallPos(aiPick);
      setKeeperPos(targetId);
      const isSaved = targetId === aiPick;
      const nextA = awayScore + (isSaved ? 0 : 1);
      setAwayScore(nextA);
      setAwayLog((p) => [...p, !isSaved]);
      setShake(true);
      window.setTimeout(() => setShake(false), 380);

      if (isSaved) {
        stadiumAudio.playSave();
        setLastMsg("¡PARADÓN! Adivinaste la esquina");
      } else {
        setNetHit(true);
        stadiumAudio.playKick(0.85);
        setLastMsg("Gol del rival");
      }

      window.setTimeout(() => {
        const nextRound = round + 1;
        setBallPos(null);
        setKeeperPos(4);
        setKickerSwinging(false);
        setNetHit(false);
        setAnimating(false);

        if (round >= 5 && homeScore !== nextA) {
          finalize(homeScore, nextA);
        } else {
          setRound(nextRound);
          setRole("SHOOT");
          setLastMsg(nextRound > 5 ? "¡Muerte súbita! Elige esquina" : "Tu turno de tirar");
        }
      }, 950);
    }
  };

  const ballCoords = ballPos !== null ? TARGETS[ballPos] : null;
  const kpCoords = TARGETS[keeperPos];

  return (
    <div
      className={`h-[100dvh] w-full bg-[#04090D] flex flex-col items-center justify-between px-4 py-2.5 select-none overflow-hidden ${
        shake ? "animate-goal-shake" : ""
      }`}
    >
      {/* Compact Horizontal Scoreboard */}
      <div className="w-full max-w-4xl flex items-center justify-between gap-4 px-4 py-2 rounded-xl bg-[#0D161F] border border-white/15 shrink-0">
        <div className="flex items-center gap-2.5">
          <ClubCrestSvg crest={crest} size={28} />
          <div>
            <div className="font-display text-lg font-extrabold text-white leading-none">{crest.shortCode}</div>
            <div className="flex gap-1 mt-1">
              {Array.from({ length: 5 }).map((_, i) => (
                <span
                  key={i}
                  className={`w-2.5 h-2.5 rounded-full ${
                    homeLog[i] === true
                      ? "bg-emerald-400"
                      : homeLog[i] === false
                      ? "bg-rose-500"
                      : "bg-white/15"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="text-center">
          <div className="text-[10px] text-amber-300 font-bold tracking-widest uppercase">
            Ronda {round} · {role === "SHOOT" ? "Tiras" : "Atajas"} · {lastMsg}
          </div>
          <div className="font-mono-num text-3xl sm:text-4xl font-extrabold text-white leading-tight">
            {homeScore} - {awayScore}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="font-display text-lg font-extrabold text-slate-200 leading-none">
              {config.opponentCode}
            </div>
            <div className="flex gap-1 mt-1 justify-end">
              {Array.from({ length: 5 }).map((_, i) => (
                <span
                  key={i}
                  className={`w-2.5 h-2.5 rounded-full ${
                    awayLog[i] === true
                      ? "bg-amber-400"
                      : awayLog[i] === false
                      ? "bg-sky-400"
                      : "bg-white/15"
                  }`}
                />
              ))}
            </div>
          </div>
          <button
            onClick={() => void tryEnterLandscape(true)}
            aria-label="Pantalla completa horizontal"
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 transition-colors"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Interactive Goal Frame with Articulated Keeper & Kicker */}
      <div
        className="relative flex-1 w-full max-w-4xl my-2.5 rounded-xl overflow-hidden border-4 border-white/90 shadow-2xl min-h-0"
        style={{
          background:
            "radial-gradient(ellipse at 50% 0%, rgba(16,185,129,0.22) 0%, transparent 55%), repeating-linear-gradient(0deg, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 1px, transparent 1px, transparent 22px), repeating-linear-gradient(90deg, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 1px, transparent 1px, transparent 22px), linear-gradient(180deg, #061813 0%, #0D4B30 72%, #0A3C26 100%)",
        }}
      >
        {/* Net Ripple Overlay on Goal */}
        {netHit && (
          <div className="absolute inset-0 bg-amber-300/15 animate-pulse pointer-events-none" />
        )}

        {/* Grass floor band */}
        <div className="absolute bottom-0 inset-x-0 h-[14%] bg-gradient-to-t from-[#0A5A34] to-[#0E6E40]/60 border-t-2 border-white/70 pointer-events-none" />

        {/* Articulated Diving Goalkeeper */}
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ease-out pointer-events-none z-10"
          style={{ left: `${kpCoords.x}%`, top: `${kpCoords.y}%` }}
        >
          <ArticulatedKeeperSvg
            jerseyColor={role === "SHOOT" ? "#F97316" : "#14B8A6"}
            shortsColor="#0F172A"
            dive={animating ? kpCoords.dive : "STAY"}
          />
        </div>

        {/* Ball flight */}
        {ballCoords ? (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white border-2 border-slate-900 shadow-[0_0_24px_rgba(245,197,66,0.75)] transition-all duration-300 ease-out pointer-events-none z-20 flex items-center justify-center"
            style={{ left: `${ballCoords.x}%`, top: `${ballCoords.y}%` }}
          >
            <div className="w-3.5 h-3.5 rounded-full bg-slate-900" />
          </div>
        ) : (
          <div className="absolute left-1/2 bottom-[8%] -translate-x-1/2 w-9 h-9 rounded-full bg-white border-2 border-slate-900 shadow-2xl pointer-events-none z-10 flex items-center justify-center">
            <div className="w-3 h-3 rounded-full bg-slate-900" />
          </div>
        )}

        {/* Foreground Articulated Kicker */}
        <div className="absolute left-[43%] -bottom-4 pointer-events-none z-20 hidden sm:block">
          <ArticulatedKickerSvg
            jerseyColor={role === "SHOOT" ? crest.secondaryColor : config.opponentPrimary}
            shortsColor={role === "SHOOT" ? crest.primaryColor : config.opponentSecondary}
            kicking={kickerSwinging}
          />
        </div>

        {/* 6 Interactive Target Zones */}
        <div className="absolute inset-0 grid grid-cols-3 grid-rows-2 z-30">
          {TARGETS.map((t) => (
            <button
              key={t.id}
              disabled={animating || ended}
              onClick={() => handlePick(t.id)}
              className="group relative border border-white/10 hover:bg-emerald-400/20 transition-colors flex items-center justify-center"
            >
              <span className="opacity-0 group-hover:opacity-100 px-3 py-1 rounded-md bg-black/75 border border-emerald-400/40 text-xs font-display font-bold text-emerald-300 transition-opacity">
                {role === "SHOOT" ? `Tirar ${t.label}` : `Lanzarse ${t.label}`}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="flex items-center justify-center gap-3 shrink-0">
        {ended ? (
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 font-display text-2xl font-bold text-amber-300">
              <Trophy className="w-5 h-5" />
              {homeScore > awayScore ? "¡Campeón de Penaltis!" : "Fin de la Tanda"}
            </span>
            <button
              onClick={onExit}
              className="px-6 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-xl font-bold"
            >
              Volver al Club
            </button>
          </div>
        ) : (
          <button
            onClick={onExit}
            className="px-5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 font-display text-lg font-bold"
          >
            Abandonar Tanda
          </button>
        )}
      </div>
    </div>
  );
};
