import React, { useEffect, useState } from "react";
import { Coins, Gem, Sparkles, X } from "lucide-react";
import { stadiumAudio } from "../game/audio";
import { PACK_CATALOG, rollPack, TIER_META } from "../game/cards";
import { CardDefinition, PackDefinition } from "../game/types";
import { PlayerCard } from "./PlayerCard";

interface PackTheatreProps {
  coins: number;
  gems: number;
  onPurchasePack: (pack: PackDefinition, pulledCards: CardDefinition[]) => void;
}

const PackArtSvg: React.FC<{ pack: PackDefinition }> = ({ pack }) => (
  <svg viewBox="0 0 180 245" className="w-full h-full drop-shadow-[0_18px_28px_rgba(0,0,0,0.72)]">
    <defs>
      <linearGradient id={`pkg-${pack.id}`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#121C26" />
        <stop offset="48%" stopColor="#091017" />
        <stop offset="100%" stopColor={pack.accentColor} stopOpacity="0.42" />
      </linearGradient>
    </defs>
    {/* Metallic crimp top & bottom */}
    <rect x="14" y="8" width="152" height="14" rx="2" fill={pack.accentColor} opacity="0.85" />
    <rect x="14" y="223" width="152" height="14" rx="2" fill={pack.accentColor} opacity="0.85" />
    {/* Foil body */}
    <rect
      x="16"
      y="20"
      width="148"
      height="205"
      rx="6"
      fill={`url(#pkg-${pack.id})`}
      stroke={pack.accentColor}
      strokeWidth="2.5"
    />
    {/* Embossed chevrons */}
    <polygon points="32,42 90,78 148,42 148,54 90,90 32,54" fill={pack.accentColor} opacity="0.3" />
    <polygon points="32,202 90,166 148,202 148,190 90,154 32,190" fill={pack.secondaryColor} opacity="0.28" />
    {/* Center soccer ball crest */}
    <circle cx="90" cy="122" r="34" fill="#060B10" stroke={pack.accentColor} strokeWidth="2.6" />
    <polygon points="90,104 106,115 100,134 80,134 74,115" fill={pack.accentColor} />
    <line x1="90" y1="104" x2="90" y2="88" stroke={pack.accentColor} strokeWidth="2" />
    <line x1="106" y1="115" x2="122" y2="109" stroke={pack.accentColor} strokeWidth="2" />
    <line x1="100" y1="134" x2="112" y2="148" stroke={pack.accentColor} strokeWidth="2" />
    <line x1="80" y1="134" x2="68" y2="148" stroke={pack.accentColor} strokeWidth="2" />
    <line x1="74" y1="115" x2="58" y2="109" stroke={pack.accentColor} strokeWidth="2" />
    {/* Label band */}
    <text
      x="90"
      y="45"
      textAnchor="middle"
      fill={pack.accentColor}
      fontSize="11"
      fontWeight="700"
      fontFamily="Barlow Condensed, sans-serif"
      letterSpacing="3"
    >
      ELITE FC 27
    </text>
    <text
      x="90"
      y="198"
      textAnchor="middle"
      fill="#F8FAFC"
      fontSize="14"
      fontWeight="800"
      fontFamily="Barlow Condensed, sans-serif"
      letterSpacing="1.6"
    >
      {pack.guaranteedMinOvr}+ OVR
    </text>
  </svg>
);

export const PackTheatre: React.FC<PackTheatreProps> = ({ coins, gems, onPurchasePack }) => {
  const [openingPack, setOpeningPack] = useState<PackDefinition | null>(null);
  const [stage, setStage] = useState<"IDLE" | "SHAKING" | "BURST" | "WALKOUT" | "SUMMARY">("IDLE");
  const [pulled, setPulled] = useState<CardDefinition[]>([]);
  const [revealIndex, setRevealIndex] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (stage === "SHAKING") {
      const t = window.setTimeout(() => {
        setStage("BURST");
        const best = pulled[pulled.length - 1];
        stadiumAudio.playWalkoutFanfare(best ? best.baseOvr >= 96 : false);
      }, 950);
      return () => window.clearTimeout(t);
    }
    if (stage === "BURST") {
      const t = window.setTimeout(() => {
        setStage("WALKOUT");
        setRevealIndex(pulled.length - 1); // Dramatic reveal of highest card first!
      }, 650);
      return () => window.clearTimeout(t);
    }
  }, [stage, pulled]);

  const handleBuy = (pack: PackDefinition) => {
    setErrorMsg("");
    const balance = pack.currency === "coins" ? coins : gems;
    if (balance < pack.cost) {
      setErrorMsg(
        pack.currency === "coins"
          ? `Necesitas ${pack.cost.toLocaleString()} monedas. Juega partidos para ganar más.`
          : `Necesitas ${pack.cost.toLocaleString()} gemas. Gana torneos o partidos para conseguirlas.`
      );
      return;
    }

    const cards = rollPack(pack);
    onPurchasePack(pack, cards);
    setPulled(cards);
    setOpeningPack(pack);
    setStage("SHAKING");
    stadiumAudio.unlock();
    stadiumAudio.playPackShake();
  };

  const closeTheatre = () => {
    setStage("IDLE");
    setOpeningPack(null);
    setPulled([]);
  };

  const bestCard = pulled[pulled.length - 1];
  const bestMeta = bestCard ? TIER_META[bestCard.tier] : TIER_META.GOLD;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-white/10 pb-4">
        <div>
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-white">
            Tienda de Sobres
          </h2>
          <p className="text-sm text-slate-400">
            Abre sobres con efecto walkout para fichar Leyendas Supremas, Iconos y cartas TOTY.
          </p>
        </div>
        {errorMsg && (
          <p className="text-xs font-medium text-rose-400">{errorMsg}</p>
        )}
      </div>

      {/* Pack Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {PACK_CATALOG.map((pack) => {
          const canAfford = pack.currency === "coins" ? coins >= pack.cost : gems >= pack.cost;
          return (
            <div
              key={pack.id}
              className="group relative flex flex-col justify-between p-5 rounded-xl bg-[#0D161F] border border-white/10 hover:border-white/25 transition-colors"
            >
              <div className="flex flex-col items-center">
                <div className="w-[150px] h-[204px] transition-transform duration-200 group-hover:-translate-y-1.5 group-hover:scale-[1.03]">
                  <PackArtSvg pack={pack} />
                </div>
                <h3 className="mt-4 font-display text-2xl font-bold text-white tracking-tight text-center">
                  {pack.name}
                </h3>
                <p className="text-xs text-slate-400 text-center mt-1">{pack.subtitle}</p>
                <div className="mt-3 text-[11px] text-slate-400 flex items-center gap-2 font-mono-num">
                  <span>TOTS {(pack.odds.TOTS + pack.odds.UTOTY).toFixed(1)}%</span>
                  <span>·</span>
                  <span>OMEGA {(pack.odds.OMEGA + pack.odds.ETERNAL).toFixed(1)}%</span>
                </div>
              </div>

              <button
                onClick={() => handleBuy(pack)}
                className={`mt-5 w-full py-2.5 px-4 rounded-lg font-display text-lg font-bold tracking-wide flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                  canAfford
                    ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                    : "bg-slate-800 hover:bg-slate-700 text-slate-300"
                }`}
              >
                {pack.currency === "coins" ? (
                  <Coins className="w-4 h-4" />
                ) : (
                  <Gem className="w-4 h-4" />
                )}
                <span className="font-mono-num">{pack.cost.toLocaleString()}</span>
                <span>Abrir</span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Walkout Pack Opening Modal */}
      {stage !== "IDLE" && openingPack && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-4">
          <button
            onClick={closeTheatre}
            aria-label="Cerrar apertura"
            className="absolute top-5 right-5 p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>

          {stage === "SHAKING" && (
            <div className="flex flex-col items-center gap-5">
              <div className="w-[220px] h-[300px] animate-pack-shake">
                <PackArtSvg pack={openingPack} />
              </div>
              <p className="font-display text-2xl font-bold tracking-wide text-amber-300">
                Abriendo {openingPack.name}...
              </p>
            </div>
          )}

          {stage === "BURST" && (
            <div className="relative flex items-center justify-center w-full h-full">
              <div
                className="w-full h-36 animate-flash-beam"
                style={{
                  background: `linear-gradient(90deg, transparent, ${bestMeta.beam}, #FFFFFF, ${bestMeta.beam}, transparent)`,
                }}
              />
              <div className="absolute text-center animate-walkout-burst">
                <div className="font-display text-xl tracking-widest" style={{ color: bestMeta.accent }}>
                  {bestMeta.label}
                </div>
                <div className="font-display text-7xl font-extrabold text-white mt-1 tabular-nums">
                  {bestCard?.baseOvr} · {bestCard?.position}
                </div>
                <div className="text-lg font-medium text-slate-200 mt-1">{bestCard?.nationName}</div>
              </div>
            </div>
          )}

          {stage === "WALKOUT" && pulled[revealIndex] && (
            <div className="flex flex-col items-center gap-6 animate-walkout-burst">
              <div className="text-center">
                <div
                  className="font-display text-lg font-bold tracking-widest uppercase"
                  style={{ color: TIER_META[pulled[revealIndex].tier].accent }}
                >
                  {TIER_META[pulled[revealIndex].tier].label}
                </div>
                <h3 className="font-display text-4xl font-extrabold text-white mt-0.5">
                  {pulled[revealIndex].name}
                </h3>
                <p className="text-sm text-slate-400">{pulled[revealIndex].title} · {pulled[revealIndex].league}</p>
              </div>

              <PlayerCard card={pulled[revealIndex]} size="lg" foilActive />

              <div className="flex items-center gap-3">
                <button
                  onClick={() => setStage("SUMMARY")}
                  className="px-6 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-xl font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 flex items-center gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  Ver todas las cartas ({pulled.length})
                </button>
              </div>
            </div>
          )}

          {stage === "SUMMARY" && (
            <div className="max-w-5xl w-full flex flex-col items-center gap-6">
              <div className="text-center">
                <h3 className="font-display text-4xl font-extrabold text-white">
                  Nuevos Fichajes Añadidos al Club
                </h3>
                <p className="text-sm text-slate-400 mt-1">
                  Ya disponibles en tu Plantilla y en tu Colección para entrenar y jugar.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-5">
                {pulled.map((card, i) => (
                  <div key={`${card.id}_${i}`} className="animate-walkout-burst" style={{ animationDelay: `${i * 60}ms` }}>
                    <PlayerCard card={card} size="md" foilActive={i === pulled.length - 1} />
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-3 mt-2">
                <button
                  onClick={closeTheatre}
                  className="px-6 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-lg font-bold tracking-wide transition-colors whitespace-nowrap shrink-0"
                >
                  Guardar y Continuar
                </button>
                <button
                  onClick={() => {
                    const p = openingPack;
                    closeTheatre();
                    setTimeout(() => handleBuy(p), 100);
                  }}
                  className="px-5 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-display text-lg font-bold tracking-wide transition-colors whitespace-nowrap shrink-0"
                >
                  Abrir Otro ({openingPack.cost.toLocaleString()})
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
