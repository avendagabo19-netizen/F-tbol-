import React, { useState } from "react";
import { GAME_ASSETS, getEffectiveOvr, getEffectiveStats, TIER_META } from "../game/cards";
import { CardDefinition, OwnedCard } from "../game/types";

interface PlayerCardProps {
  card: CardDefinition;
  owned?: OwnedCard;
  size?: "compact" | "md" | "lg";
  selected?: boolean;
  onClick?: () => void;
  foilActive?: boolean;
}

export const PlayerCard: React.FC<PlayerCardProps> = ({
  card,
  owned,
  size = "md",
  selected = false,
  onClick,
  foilActive = false,
}) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [imgFailed, setImgFailed] = useState(false);

  const meta = TIER_META[card.tier];
  const ovr = owned ? getEffectiveOvr(owned) : card.baseOvr;
  const stats = owned ? getEffectiveStats(owned) : card.stats;
  const level = owned?.level ?? 0;
  const rank = owned?.rank ?? 0;
  const portraitSrc = GAME_ASSETS.portraits[card.portrait];

  const dims =
    size === "compact"
      ? "w-[116px] h-[160px]"
      : size === "lg"
      ? "w-[244px] h-[348px]"
      : "w-[178px] h-[256px]";

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (size === "compact") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 14,
      ry: (px - 0.5) * 16,
    });
  };

  return (
    <div
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) => {
        if (onClick && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onClick();
        }
      }}
      onMouseMove={handleMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
      className={`relative select-none transition-transform duration-150 ease-out ${dims} ${
        onClick ? "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400" : ""
      }`}
      style={
        size === "compact"
          ? { transform: selected ? "scale(1.04)" : undefined }
          : {
              transform: `perspective(760px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) ${
                selected ? "scale(1.04)" : "scale(1)"
              }`,
            }
      }
    >
      {/* Shield-shaped metallic foil chassis */}
      <div
        className={`relative w-full h-full overflow-hidden rounded-[14px] ${
          size !== "compact" || foilActive ? "card-foil-sweep" : ""
        } ${foilActive ? "card-foil-active" : ""}`}
        style={{
          background: meta.frameBg,
          border: `1.5px solid ${selected ? "#10B981" : meta.border}`,
          boxShadow: selected
            ? "0 0 0 2px rgba(16,185,129,0.45), 0 10px 20px rgba(0,0,0,0.55)"
            : size === "compact"
            ? "0 6px 14px rgba(0,0,0,0.48)"
            : "0 12px 26px rgba(0,0,0,0.55)",
        }}
      >
        {/* Geometric crown/chevron metallic accent inside top */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none opacity-25"
          viewBox="0 0 200 290"
          preserveAspectRatio="none"
        >
          <polygon points="100,0 198,64 198,84 100,20 2,84 2,64" fill={meta.accent} />
          <polygon points="0,192 100,148 200,192 200,202 100,158 0,202" fill={meta.accent} opacity="0.7" />
        </svg>

        {/* Player Portrait with zero-broken-image fallback */}
        <div className="absolute inset-x-0 top-0 h-[66%] overflow-hidden">
          {!imgFailed ? (
            <img
              src={portraitSrc}
              alt={card.name}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-top transition-transform duration-300"
              style={{
                filter: card.kitTint,
                maskImage: "linear-gradient(to bottom, black 62%, transparent 100%)",
                WebkitMaskImage: "linear-gradient(to bottom, black 62%, transparent 100%)",
              }}
            />
          ) : (
            <div
              className="w-full h-full flex items-center justify-center"
              style={{
                background: `radial-gradient(circle at 50% 35%, ${meta.accent}33, transparent 70%)`,
              }}
            >
              <span className="font-display font-bold text-4xl opacity-60" style={{ color: meta.text }}>
                {card.position}
              </span>
            </div>
          )}
          {/* Contrast scrim behind top-left rating & bottom name */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/90" />
          <div className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-black/55 to-transparent" />
        </div>

        {/* Top-left OVR + POS + Nation Flag */}
        <div className={`absolute ${size === "compact" ? "top-2 left-2" : "top-3 left-3"} flex flex-col items-center leading-none z-10`}>
          <span
            className={`font-display font-extrabold tabular-nums tracking-tight ${
              size === "compact" ? "text-[26px]" : size === "lg" ? "text-[52px]" : "text-[38px]"
            }`}
            style={{ color: meta.text, textShadow: "0 2px 8px rgba(0,0,0,0.85)" }}
          >
            {ovr}
          </span>
          <span
            className={`font-display font-bold tracking-wider uppercase ${
              size === "compact" ? "text-[10px]" : size === "lg" ? "text-[16px]" : "text-[12px]"
            }`}
            style={{ color: meta.accent }}
          >
            {card.position}
          </span>

          {/* Crisp 3-stripe SVG flag */}
          {size !== "compact" && (
            <svg
              width={size === "lg" ? 26 : 20}
              height={size === "lg" ? 16 : 12}
              viewBox="0 0 30 18"
              className="mt-1.5 rounded-[2px] border border-white/25"
            >
              <rect x="0" y="0" width="10" height="18" fill={card.flagColors[0]} />
              <rect x="10" y="0" width="10" height="18" fill={card.flagColors[1]} />
              <rect x="20" y="0" width="10" height="18" fill={card.flagColors[2]} />
            </svg>
          )}
        </div>

        {/* Top-right Tier Emblem & Training Level */}
        <div className={`absolute ${size === "compact" ? "top-2 right-2" : "top-3 right-3"} flex flex-col items-end z-10`}>
          <span
            className={`font-display font-bold tracking-widest ${
              size === "compact" ? "text-[8px]" : "text-[10px]"
            }`}
            style={{ color: meta.accent }}
          >
            {meta.shortLabel}
          </span>
          {level > 0 && (
            <span className="font-mono-num text-[10px] font-bold text-emerald-300 mt-0.5">
              +{level}
            </span>
          )}
        </div>

        {/* Bottom Info Zone */}
        <div
          className={`absolute inset-x-0 bottom-0 z-10 flex flex-col items-center ${
            size === "compact" ? "px-1.5 pb-2" : size === "lg" ? "px-4 pb-3.5" : "px-2.5 pb-2.5"
          }`}
        >
          {/* Rank diamonds */}
          {rank > 0 && size !== "compact" && (
            <div className="flex items-center gap-1 mb-1">
              {Array.from({ length: rank }).map((_, idx) => (
                <span
                  key={idx}
                  className="inline-block w-2 h-2 rotate-45"
                  style={{ backgroundColor: meta.accent, boxShadow: `0 0 6px ${meta.accent}` }}
                />
              ))}
            </div>
          )}

          {/* Player Name */}
          <div
            className={`font-display font-extrabold tracking-wide uppercase truncate max-w-full text-center ${
              size === "compact" ? "text-[13px]" : size === "lg" ? "text-[24px]" : "text-[17px]"
            }`}
            style={{ color: meta.text }}
          >
            {card.shortName}
          </div>

          {size !== "compact" && (
            <>
              <div className="w-full h-px my-1.5" style={{ background: `linear-gradient(90deg, transparent, ${meta.accent}88, transparent)` }} />
              {/* 6 core attributes */}
              <div
                className={`grid grid-cols-3 gap-x-2 gap-y-0.5 w-full text-center ${
                  size === "lg" ? "text-[13px]" : "text-[10px]"
                }`}
              >
                <div className="flex items-center justify-center gap-1">
                  <span className="font-mono-num font-bold text-white">{stats.pac}</span>
                  <span className="text-slate-300/80 font-display tracking-wide">RIT</span>
                </div>
                <div className="flex items-center justify-center gap-1">
                  <span className="font-mono-num font-bold text-white">{stats.sho}</span>
                  <span className="text-slate-300/80 font-display tracking-wide">TIR</span>
                </div>
                <div className="flex items-center justify-center gap-1">
                  <span className="font-mono-num font-bold text-white">{stats.pas}</span>
                  <span className="text-slate-300/80 font-display tracking-wide">PAS</span>
                </div>
                <div className="flex items-center justify-center gap-1">
                  <span className="font-mono-num font-bold text-white">{stats.dri}</span>
                  <span className="text-slate-300/80 font-display tracking-wide">REG</span>
                </div>
                <div className="flex items-center justify-center gap-1">
                  <span className="font-mono-num font-bold text-white">{stats.def}</span>
                  <span className="text-slate-300/80 font-display tracking-wide">DEF</span>
                </div>
                <div className="flex items-center justify-center gap-1">
                  <span className="font-mono-num font-bold text-white">{stats.phy}</span>
                  <span className="text-slate-300/80 font-display tracking-wide">FIS</span>
                </div>
              </div>
              {size === "lg" && (
                <div className="mt-2 pt-1.5 border-t border-white/10 w-full flex items-center justify-between text-[11px] text-slate-300">
                  <span>{card.trait}</span>
                  <span className="font-mono-num">
                    MP {card.weakFoot}★ · FIL {card.skillMoves}★
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
