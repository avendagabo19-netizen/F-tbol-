import React, { useEffect, useRef, useState } from "react";
import { ArrowUpCircle, Check, GripVertical, Sparkles, Wand2, X } from "lucide-react";
import {
  computeTeamChemistry,
  computeTeamOvr,
  FORMATIONS,
  getCardById,
  getEffectiveOvr,
  getEffectiveStats,
  getRankUpCost,
  getTrainingCost,
  TIER_META,
} from "../game/cards";
import { ClubSaveState, FormationId, OwnedCard } from "../game/types";
import { PlayerCard } from "./PlayerCard";

interface SquadBuilderProps {
  save: ClubSaveState;
  onChangeFormation: (formation: FormationId) => void;
  onSwapSlot: (slotIndex: number, ownedUid: string) => void;
  onAutoBestXi: () => void;
  onTrainCard: (ownedUid: string) => void;
  onRankUpCard: (ownedUid: string) => void;
}

interface DragState {
  ownedUid: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean; // becomes true after >8px move
  fromSlot: number | null;
}

export const SquadBuilder: React.FC<SquadBuilderProps> = ({
  save,
  onChangeFormation,
  onSwapSlot,
  onAutoBestXi,
  onTrainCard,
  onRankUpCard,
}) => {
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [inspectUid, setInspectUid] = useState<string | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [hoverSlot, setHoverSlot] = useState<number | null>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const suppressClickRef = useRef(false);

  const formation = FORMATIONS[save.formation];
  const starters: (OwnedCard | undefined)[] = save.lineup.map((uid) =>
    save.ownedCards.find((c) => c.uid === uid)
  );
  const validStarters = starters.filter(Boolean) as OwnedCard[];
  const teamOvr = computeTeamOvr(validStarters);
  const teamChem = computeTeamChemistry(validStarters);

  const inspectedOwned = inspectUid ? save.ownedCards.find((c) => c.uid === inspectUid) : null;
  const inspectedCard = inspectedOwned ? getCardById(inspectedOwned.cardId) : null;

  const benchCards = save.ownedCards
    .filter((c) => !save.lineup.includes(c.uid))
    .sort((a, b) => getEffectiveOvr(b) - getEffectiveOvr(a));

  const findSlotAtPoint = (x: number, y: number): number | null => {
    let bestIdx: number | null = null;
    let bestDist = 92; // generous snap radius for comfortable sliding on touch/mouse
    slotRefs.current.forEach((el, idx) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      const inside = x >= r.left - 18 && x <= r.right + 18 && y >= r.top - 18 && y <= r.bottom + 18;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dist = Math.hypot(x - cx, y - cy);
      if (inside && dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });
    return bestIdx;
  };

  useEffect(() => {
    if (!drag) return;

    const handleMove = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      const nowActive = drag.active || moved > 8;
      setDrag((prev) =>
        prev ? { ...prev, x: e.clientX, y: e.clientY, active: nowActive } : null
      );
      if (nowActive) {
        setHoverSlot(findSlotAtPoint(e.clientX, e.clientY));
      }
    };

    const handleUp = (e: PointerEvent) => {
      const targetSlot = drag.active ? findSlotAtPoint(e.clientX, e.clientY) : null;
      if (drag.active) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 80);
      }
      if (targetSlot !== null && targetSlot !== drag.fromSlot) {
        onSwapSlot(targetSlot, drag.ownedUid);
        setSelectedSlot(null);
      }
      setHoverSlot(null);
      setDrag(null);
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
    };
  }, [drag, onSwapSlot]);

  const startDrag = (
    e: React.PointerEvent,
    ownedUid: string,
    fromSlot: number | null
  ) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    setDrag({
      ownedUid,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      active: false,
      fromSlot,
    });
  };

  const draggedOwned = drag?.active
    ? save.ownedCards.find((c) => c.uid === drag.ownedUid) ?? null
    : null;
  const draggedCard = draggedOwned ? getCardById(draggedOwned.cardId) : null;

  return (
    <div className="space-y-6">
      {/* Header & Formation Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="font-display text-3xl font-extrabold text-white tracking-tight">
            Plantilla Titular
          </h2>
          <p className="text-sm text-slate-400">
            {formation.description} · Desliza cualquier jugador sobre la posición donde quieras colocarlo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Team OVR & Chemistry readouts */}
          <div className="flex items-center gap-5 px-4 py-2 rounded-lg bg-[#0D161F] border border-white/10">
            <div>
              <div className="text-[10px] text-slate-400 tracking-wide">GRL Equipo</div>
              <div className="font-display text-2xl font-extrabold text-amber-300 leading-none tabular-nums">
                {teamOvr}
              </div>
            </div>
            <div className="w-px h-7 bg-white/10" />
            <div>
              <div className="text-[10px] text-slate-400 tracking-wide">Química</div>
              <div className="font-display text-2xl font-extrabold text-emerald-400 leading-none tabular-nums">
                {teamChem}
              </div>
            </div>
          </div>

          {/* Formation Segmented Control */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0D161F] border border-white/10">
            {(Object.keys(FORMATIONS) as FormationId[]).map((fid) => (
              <button
                key={fid}
                onClick={() => onChangeFormation(fid)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  save.formation === fid
                    ? "bg-emerald-500 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {fid}
              </button>
            ))}
          </div>

          <button
            onClick={onAutoBestXi}
            className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Wand2 className="w-3.5 h-3.5 text-amber-300" />
            Mejor XI
          </button>
        </div>
      </div>

      {/* Pitch View + Right Side Swap/Bench */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-6 items-start">
        {/* Interactive Tactical Pitch */}
        <div
          className="md:col-span-8 relative rounded-xl overflow-hidden border border-white/15 aspect-[16/10] min-h-[300px] md:min-h-[340px] select-none"
          style={{
            background:
              "repeating-linear-gradient(90deg, #0D5735 0%, #0D5735 10%, #0A4A2D 10%, #0A4A2D 20%)",
          }}
        >
          {/* Pitch chalk lines */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 1000 620" preserveAspectRatio="none">
            <rect x="24" y="24" width="952" height="572" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="2" />
            <line x1="500" y1="24" x2="500" y2="596" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
            <circle cx="500" cy="310" r="82" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
            <rect x="24" y="160" width="136" height="300" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
            <rect x="840" y="160" width="136" height="300" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
          </svg>

          {/* Subtle chemistry links between starters */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none">
            {formation.slots.map((slotA, i) =>
              formation.slots.slice(i + 1).map((slotB, jOff) => {
                const j = i + 1 + jOff;
                const a = starters[i];
                const b = starters[j];
                if (!a || !b) return null;
                const ca = getCardById(a.cardId);
                const cb = getCardById(b.cardId);
                const sameNation = ca.nationCode === cb.nationCode;
                const sameLeague = ca.league === cb.league;
                const dist = Math.hypot(slotA.x - slotB.x, slotA.y - slotB.y);
                if (dist > 0.44 || (!sameNation && !sameLeague)) return null;
                return (
                  <line
                    key={`${i}-${j}`}
                    x1={`${(slotA.x * 1.15 + 0.08) * 100}%`}
                    y1={`${slotA.y * 100}%`}
                    x2={`${(slotB.x * 1.15 + 0.08) * 100}%`}
                    y2={`${slotB.y * 100}%`}
                    stroke={sameNation ? "#10B981" : "#F5C542"}
                    strokeWidth="2.5"
                    strokeOpacity="0.65"
                  />
                );
              })
            )}
          </svg>

          {/* Placed Starter Cards (Draggable & Drop Targets) */}
          {formation.slots.map((slot, idx) => {
            const owned = starters[idx];
            const card = owned ? getCardById(owned.cardId) : null;
            const leftPct = (slot.x * 1.15 + 0.08) * 100;
            const topPct = slot.y * 100;
            const isSelected = selectedSlot === idx;
            const isBeingDragged = Boolean(drag?.active && drag.fromSlot === idx);
            const isDropTarget = Boolean(drag?.active && hoverSlot === idx && drag.fromSlot !== idx);

            return (
              <div
                key={idx}
                ref={(el) => {
                  slotRefs.current[idx] = el;
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 rounded-xl transition-transform duration-150 ${
                  isDropTarget ? "scale-110 z-20" : "z-10"
                }`}
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
              >
                {isDropTarget && (
                  <div className="pointer-events-none absolute -inset-2 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-400/20 shadow-[0_0_24px_rgba(16,185,129,0.55)] flex items-start justify-center">
                    <span className="-mt-3 px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-display text-[11px] font-extrabold uppercase tracking-wide shadow">
                      Soltar aquí
                    </span>
                  </div>
                )}

                {owned && card ? (
                  <div
                    className={`relative group touch-none cursor-grab active:cursor-grabbing transition-opacity ${
                      isBeingDragged ? "opacity-35 scale-95" : "opacity-100"
                    }`}
                    onPointerDown={(e) => startDrag(e, owned.uid, idx)}
                  >
                    <PlayerCard
                      card={card}
                      owned={owned}
                      size="compact"
                      selected={isSelected}
                      onClick={() => {
                        if (suppressClickRef.current) return;
                        setSelectedSlot(isSelected ? null : idx);
                      }}
                    />
                    <button
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setInspectUid(owned.uid);
                      }}
                      title="Entrenar / Subir Rango"
                      className="absolute -bottom-2 -right-2 p-1.5 rounded-full bg-[#060B10] border border-emerald-400 text-emerald-300 hover:bg-emerald-500 hover:text-slate-950 transition-colors shadow-lg"
                    >
                      <ArrowUpCircle className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setSelectedSlot(idx)}
                    className="w-[100px] h-[140px] rounded-xl border-2 border-dashed border-white/40 bg-black/35 text-white font-display font-bold text-xl flex items-center justify-center"
                  >
                    + {slot.label}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Right Panel: Bench & Draggable Swap Selector */}
        <div className="md:col-span-4 rounded-xl bg-[#0D161F] border border-white/10 p-3 lg:p-4 max-h-[360px] md:max-h-[440px] overflow-x-hidden overflow-y-auto select-none">
          <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-3">
            <div>
              <h3 className="font-display text-xl font-bold text-white">
                {selectedSlot !== null
                  ? `Elegir reemplazo · ${formation.slots[selectedSlot].label}`
                  : `Banquillo del Club (${benchCards.length})`}
              </h3>
              <p className="text-xs text-slate-400">
                {selectedSlot !== null
                  ? "Desliza o pulsa «Poner» para reemplazar al titular."
                  : "Mantén y desliza un jugador hacia cualquier posición del campo."}
              </p>
            </div>
            {selectedSlot !== null && (
              <button
                onClick={() => setSelectedSlot(null)}
                className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="space-y-2">
            {benchCards.map((owned) => {
              const card = getCardById(owned.cardId);
              const meta = TIER_META[card.tier];
              const ovr = getEffectiveOvr(owned);
              const isBeingDragged = Boolean(drag?.active && drag.ownedUid === owned.uid);

              return (
                <div
                  key={owned.uid}
                  onPointerDown={(e) => startDrag(e, owned.uid, null)}
                  className={`flex items-center justify-between gap-2.5 p-2.5 rounded-lg bg-[#081018] border touch-none cursor-grab active:cursor-grabbing transition-colors ${
                    isBeingDragged
                      ? "opacity-40 border-emerald-400"
                      : "border-white/5 hover:border-emerald-400/40"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <GripVertical className="w-4 h-4 text-slate-500 shrink-0" />
                    <div
                      className="w-10 h-10 rounded-md flex flex-col items-center justify-center shrink-0 font-display leading-none border"
                      style={{
                        background: meta.frameBg,
                        borderColor: meta.border,
                      }}
                    >
                      <span className="text-lg font-extrabold text-white tabular-nums">{ovr}</span>
                      <span className="text-[9px] font-bold" style={{ color: meta.accent }}>
                        {card.position}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{card.name}</div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                        <span style={{ color: meta.accent }}>{meta.shortLabel}</span>
                        <span>·</span>
                        <span>{card.nationCode}</span>
                        {owned.level > 0 && (
                          <>
                            <span>·</span>
                            <span className="text-emerald-400">Nv.{owned.level}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => setInspectUid(owned.uid)}
                      className="px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/15 text-xs text-slate-200 transition-colors"
                    >
                      Entrenar
                    </button>
                    {selectedSlot !== null && (
                      <button
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => {
                          onSwapSlot(selectedSlot, owned.uid);
                          setSelectedSlot(null);
                        }}
                        className="px-2.5 py-1.5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1 transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Poner
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {benchCards.length === 0 && (
              <p className="text-sm text-slate-400 py-6 text-center">
                No tienes suplentes. Abre sobres para fichar más estrellas.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Floating Ghost Card while Dragging (GPU-safe: translate3d only, no filters/drop-shadow/mask/animations) */}
      {drag?.active && draggedOwned && draggedCard && (() => {
        const meta = TIER_META[draggedCard.tier];
        const ovr = getEffectiveOvr(draggedOwned);
        return (
          <div
            className="fixed top-0 left-0 z-[90] pointer-events-none select-none"
            style={{
              transform: `translate3d(${drag.x}px, ${drag.y}px, 0) translate(-50%, -50%)`,
              willChange: "transform",
            }}
          >
            <div
              className="w-[104px] h-[132px] rounded-xl p-2 flex flex-col justify-between border-2"
              style={{
                background: meta.frameBg,
                borderColor: "#34D399",
              }}
            >
              <div className="flex items-start justify-between leading-none">
                <div className="flex flex-col">
                  <span
                    className="font-display text-2xl font-extrabold tabular-nums"
                    style={{ color: meta.text }}
                  >
                    {ovr}
                  </span>
                  <span
                    className="font-display text-[10px] font-bold tracking-wider uppercase"
                    style={{ color: meta.accent }}
                  >
                    {draggedCard.position}
                  </span>
                </div>
                <span
                  className="font-display text-[9px] font-bold tracking-wider uppercase"
                  style={{ color: meta.accent }}
                >
                  {meta.shortLabel}
                </span>
              </div>

              <div className="flex items-center justify-center">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center font-display font-extrabold text-sm border"
                  style={{
                    backgroundColor: "#060B10",
                    borderColor: meta.accent,
                    color: meta.text,
                  }}
                >
                  {draggedCard.position}
                </div>
              </div>

              <div className="text-center leading-tight">
                <div
                  className="font-display text-xs font-extrabold uppercase truncate"
                  style={{ color: meta.text }}
                >
                  {draggedCard.shortName}
                </div>
                <div className="text-[9px] font-semibold text-slate-300 tracking-wide">
                  {draggedCard.nationCode}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Training & Rank-Up Modal */}
      {inspectedOwned && inspectedCard && (() => {
        const stats = getEffectiveStats(inspectedOwned);
        const ovr = getEffectiveOvr(inspectedOwned);
        const trainCost = getTrainingCost(inspectedOwned);
        const rankCost = getRankUpCost(inspectedOwned);
        const canTrain =
          inspectedOwned.level < 20 &&
          save.coins >= trainCost.coins &&
          save.trainingPoints >= trainCost.tp;
        const canRank =
          inspectedOwned.rank < 5 &&
          save.coins >= rankCost.coins &&
          save.trainingPoints >= rankCost.tp;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
            <div className="w-full max-w-2xl rounded-xl bg-[#0D161F] border border-white/15 p-6 shadow-2xl relative">
              <button
                onClick={() => setInspectUid(null)}
                aria-label="Cerrar"
                className="absolute top-4 right-4 p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex flex-col sm:flex-row items-center gap-6">
                <PlayerCard card={inspectedCard} owned={inspectedOwned} size="lg" foilActive />

                <div className="flex-1 w-full space-y-4">
                  <div>
                    <div
                      className="text-xs font-bold tracking-wider uppercase"
                      style={{ color: TIER_META[inspectedCard.tier].accent }}
                    >
                      {TIER_META[inspectedCard.tier].label} · {inspectedCard.league}
                    </div>
                    <h3 className="font-display text-4xl font-extrabold text-white">
                      {inspectedCard.name}
                    </h3>
                    <p className="text-sm text-slate-400">
                      {inspectedCard.title} · {inspectedCard.nationName} · Pie {inspectedCard.preferredFoot}
                    </p>
                  </div>

                  {/* Live Attribute Bars */}
                  <div className="grid grid-cols-2 gap-x-5 gap-y-2 text-xs">
                    {[
                      ["Ritmo", stats.pac],
                      ["Tiro", stats.sho],
                      ["Pase", stats.pas],
                      ["Regate", stats.dri],
                      ["Defensa", stats.def],
                      ["Físico", stats.phy],
                    ].map(([label, val]) => (
                      <div key={label as string}>
                        <div className="flex justify-between font-mono-num">
                          <span className="font-sans text-slate-400">{label}</span>
                          <span className="font-bold text-white">{val}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden mt-1">
                          <div
                            className="h-full bg-emerald-400"
                            style={{ width: `${Math.min(100, ((val as number) / 145) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-white/10 text-xs text-slate-400 flex items-center justify-between font-mono-num">
                    <span>GLB Actual: <strong className="text-amber-300">{ovr}</strong></span>
                    <span>Nivel: <strong className="text-white">{inspectedOwned.level}/20</strong></span>
                    <span>Rango: <strong className="text-white">{inspectedOwned.rank}/5</strong></span>
                  </div>

                  {/* Upgrade Buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <button
                      onClick={() => onTrainCard(inspectedOwned.uid)}
                      disabled={!canTrain}
                      className={`py-2.5 px-4 rounded-lg font-display text-lg font-bold flex flex-col items-center transition-colors ${
                        canTrain
                          ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                          : "bg-slate-800 text-slate-500 cursor-not-allowed"
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <ArrowUpCircle className="w-4 h-4" />
                        {inspectedOwned.level >= 20 ? "Nivel Máximo" : "Entrenar +1 Nv"}
                      </span>
                      {inspectedOwned.level < 20 && (
                        <span className="text-[11px] font-mono-num opacity-85">
                          {trainCost.coins.toLocaleString()} · {trainCost.tp} XP
                        </span>
                      )}
                    </button>

                    <button
                      onClick={() => onRankUpCard(inspectedOwned.uid)}
                      disabled={!canRank}
                      className={`py-2.5 px-4 rounded-lg font-display text-lg font-bold flex flex-col items-center transition-colors ${
                        canRank
                          ? "bg-amber-400 hover:bg-amber-300 text-slate-950"
                          : "bg-slate-800 text-slate-500 cursor-not-allowed"
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4" />
                        {inspectedOwned.rank >= 5 ? "Rango Máximo" : "Subir Rango (+1 GLB)"}
                      </span>
                      {inspectedOwned.rank < 5 && (
                        <span className="text-[11px] font-mono-num opacity-85">
                          {rankCost.coins.toLocaleString()} · {rankCost.tp} XP
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
