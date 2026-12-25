import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Coins, Search, ShoppingBag } from "lucide-react";
import { CARD_CATALOG, getTierOrder, MAX_GRL, TIER_META, TIER_ORDER_LIST } from "../game/cards";
import { CardDefinition, CardTier, ClubSaveState } from "../game/types";
import { PlayerCard } from "./PlayerCard";

interface CardCollectionProps {
  save: ClubSaveState;
  onBuyFromMarket: (card: CardDefinition) => void;
}

const PAGE_SIZE = 25;

export const CardCollection: React.FC<CardCollectionProps> = ({ save, onBuyFromMarket }) => {
  const [tierFilter, setTierFilter] = useState<CardTier | "ALL">("ALL");
  const [posFilter, setPosFilter] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [notice, setNotice] = useState("");

  const ownedIds = useMemo(
    () => new Set(save.ownedCards.map((c) => c.cardId)),
    [save.ownedCards]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CARD_CATALOG.filter((card) => {
      if (tierFilter !== "ALL" && card.tier !== tierFilter) return false;
      if (posFilter !== "ALL" && card.role !== posFilter) return false;
      if (q) {
        if (
          !card.name.toLowerCase().includes(q) &&
          !card.nationName.toLowerCase().includes(q) &&
          !card.league.toLowerCase().includes(q) &&
          !card.position.toLowerCase().includes(q) &&
          !String(card.baseOvr).includes(q)
        ) {
          return false;
        }
      }
      return true;
    }).sort((a, b) => b.baseOvr - a.baseOvr || getTierOrder(b.tier) - getTierOrder(a.tier));
  }, [tierFilter, posFilter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const visibleCards = useMemo(
    () => filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE),
    [filtered, safePage]
  );

  const handleBuy = (card: CardDefinition) => {
    if (save.coins < card.marketPrice) {
      setNotice(`Necesitas ${card.marketPrice.toLocaleString()} monedas para fichar a ${card.shortName}.`);
      return;
    }
    onBuyFromMarket(card);
    setNotice(`¡${card.name} (${card.baseOvr} GRL) fichado por ${card.marketPrice.toLocaleString()} monedas!`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="font-display text-3xl font-extrabold text-white tracking-tight">
            Colección y Mercado ({CARD_CATALOG.length.toLocaleString()} Cartas)
          </h2>
          <p className="text-sm text-slate-400 tabular-nums">
            {ownedIds.size.toLocaleString()} de {CARD_CATALOG.length.toLocaleString()} desbloqueadas · 12 rarezas hasta {MAX_GRL} GRL · Mostrando {filtered.length.toLocaleString()} resultados.
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Buscar nombre, GRL, país, liga..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0D161F] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
          />
        </div>
      </div>

      {/* Filters (12 Rarities + Positions) */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0D161F] border border-white/10">
          <button
            onClick={() => {
              setTierFilter("ALL");
              setPage(0);
            }}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              tierFilter === "ALL" ? "bg-emerald-500 text-slate-950" : "text-slate-300 hover:text-white"
            }`}
          >
            Todas
          </button>
          {TIER_ORDER_LIST.map((t) => (
            <button
              key={t}
              onClick={() => {
                setTierFilter(t);
                setPage(0);
              }}
              className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                tierFilter === t ? "text-slate-950" : "text-slate-300 hover:text-white"
              }`}
              style={tierFilter === t ? { backgroundColor: TIER_META[t].accent } : undefined}
            >
              {TIER_META[t].shortLabel}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0D161F] border border-white/10">
            {[
              ["ALL", "Pos."],
              ["ATT", "DEL"],
              ["MID", "MED"],
              ["DEF", "DEF"],
              ["GK", "POR"],
            ].map(([key, label]) => (
              <button
                key={key}
                onClick={() => {
                  setPosFilter(key);
                  setPage(0);
                }}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  posFilter === key ? "bg-white/15 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Pagination bar */}
          <div className="flex items-center gap-2 text-xs font-mono-num text-slate-300">
            <button
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="p-1.5 rounded-md bg-[#0D161F] border border-white/10 hover:border-white/25 disabled:opacity-35"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span>
              Página {safePage + 1} / {totalPages.toLocaleString()}
            </span>
            <button
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              className="p-1.5 rounded-md bg-[#0D161F] border border-white/10 hover:border-white/25 disabled:opacity-35"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {notice && <p className="text-sm font-medium text-amber-300">{notice}</p>}

      {/* Paginated Cards Grid (Instant 60fps across 15,020 cards!) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-6 justify-items-center">
        {visibleCards.map((card) => {
          const ownedInstance = save.ownedCards.find((o) => o.cardId === card.id);
          const isOwned = Boolean(ownedInstance);
          const canBuy = save.coins >= card.marketPrice;
          return (
            <div key={card.id} className="flex flex-col items-center gap-2.5">
              <div className={isOwned ? "" : "opacity-90"}>
                <PlayerCard card={card} owned={ownedInstance} size="md" />
              </div>
              <div className="w-[178px] flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px] text-slate-400 px-0.5">
                  <span className="truncate">{card.nationName}</span>
                  <span className="font-mono-num">
                    {isOwned ? "En Club" : `${card.marketPrice.toLocaleString()}`}
                  </span>
                </div>
                <button
                  onClick={() => handleBuy(card)}
                  className={`w-full py-1.5 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    canBuy
                      ? "bg-[#12202E] hover:bg-emerald-500 text-slate-100 hover:text-slate-950 border border-white/10"
                      : "bg-[#0D161F] text-slate-500 border border-white/5"
                  }`}
                >
                  {isOwned ? <ShoppingBag className="w-3.5 h-3.5" /> : <Coins className="w-3.5 h-3.5 text-amber-300" />}
                  {isOwned ? "Fichar copia" : "Fichar"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-4 border-t border-white/10">
          <button
            disabled={safePage === 0}
            onClick={() => {
              setPage((p) => Math.max(0, p - 1));
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="px-4 py-2 rounded-lg bg-[#0D161F] border border-white/10 text-sm text-white hover:border-white/25 disabled:opacity-35"
          >
            Anterior
          </button>
          <span className="font-mono-num text-xs text-slate-400">
            {safePage + 1} / {totalPages.toLocaleString()}
          </span>
          <button
            disabled={safePage >= totalPages - 1}
            onClick={() => {
              setPage((p) => Math.min(totalPages - 1, p + 1));
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="px-4 py-2 rounded-lg bg-[#0D161F] border border-white/10 text-sm text-white hover:border-white/25 disabled:opacity-35"
          >
            Siguiente
          </button>
        </div>
      )}
    </div>
  );
};
