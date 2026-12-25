/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Coins,
  Gem,
  Globe,
  Maximize2,
  Play,
  Shield,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { CardCollection } from "./components/CardCollection";
import { ClubCrestSvg } from "./components/ClubCrestSvg";
import { ClubWorkshop } from "./components/ClubWorkshop";
import { LandscapeGuard, tryEnterLandscape } from "./components/LandscapeGuard";
import { MatchArena } from "./components/MatchArena";
import { PackTheatre } from "./components/PackTheatre";
import { PenaltyShootout } from "./components/PenaltyShootout";
import { PlayerCard } from "./components/PlayerCard";
import { SquadBuilder } from "./components/SquadBuilder";
import { stadiumAudio } from "./game/audio";
import {
  CARD_CATALOG,
  computeTeamChemistry,
  computeTeamOvr,
  FORMATIONS,
  GAME_ASSETS,
  getCardById,
  getEffectiveOvr,
  getEffectiveStats,
  getRankUpCost,
  getTrainingCost,
  MAX_GRL,
  NATIONAL_TEAMS,
  OPPONENT_CLUBS,
} from "./game/cards";
import { createUid, loadSave, persistSave } from "./game/storage";
import {
  ActiveMatchPlayer,
  CardDefinition,
  ClubSaveState,
  CustomCrest,
  DifficultyLevel,
  FormationId,
  MatchConfig,
  MatchMode,
  MatchStats,
  OwnedCard,
  PackDefinition,
} from "./game/types";

type Screen = "TITLE" | "HUB" | "MATCH";
type HubTab = "HOME" | "SQUAD" | "PACKS" | "COLLECTION" | "WORKSHOP";

const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  AMATEUR: "Amateur",
  PRO: "Profesional",
  LEGEND: "Leyenda",
  WORLD_CLASS: "Clase Mundial",
};

export default function App() {
  const [save, setSave] = useState<ClubSaveState>(() => loadSave());
  const [screen, setScreen] = useState<Screen>("TITLE");
  const [hubTab, setHubTab] = useState<HubTab>("HOME");
  const [activeMatch, setActiveMatch] = useState<MatchConfig | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Sync mute state & persist save to localStorage
  useEffect(() => {
    stadiumAudio.setMuted(save.muted);
    persistSave(save);
  }, [save]);

  const starters = useMemo(() => {
    return save.lineup
      .map((uid) => save.ownedCards.find((c) => c.uid === uid))
      .filter(Boolean) as OwnedCard[];
  }, [save.lineup, save.ownedCards]);

  const teamOvr = useMemo(() => computeTeamOvr(starters), [starters]);
  const teamChem = useMemo(() => computeTeamChemistry(starters), [starters]);

  const topStars = useMemo(() => {
    return [...save.ownedCards]
      .sort((a, b) => getEffectiveOvr(b) - getEffectiveOvr(a))
      .slice(0, 3);
  }, [save.ownedCards]);

  const buildMatchRoster = useCallback((): ActiveMatchPlayer[] => {
    const formation = FORMATIONS[save.formation];
    return formation.slots.map((slot, idx) => {
      const uid = save.lineup[idx];
      const owned =
        save.ownedCards.find((c) => c.uid === uid) ?? save.ownedCards[idx % save.ownedCards.length];
      const card = getCardById(owned.cardId);
      return {
        id: owned.uid,
        card,
        effectiveOvr: getEffectiveOvr(owned),
        effectiveStats: getEffectiveStats(owned),
        role: slot.role,
        position: slot.label,
        slotX: slot.x,
        slotY: slot.y,
      };
    });
  }, [save.formation, save.lineup, save.ownedCards]);

  const launchMatch = useCallback(
    (mode: MatchMode, diffOverride?: DifficultyLevel) => {
      stadiumAudio.unlock();
      stadiumAudio.playUiTick();
      void tryEnterLandscape(false);
      const diff = diffOverride ?? save.difficulty;

      let opp: { name: string; code: string; primary: string; secondary: string; baseOvr: number };
      let tourRound: number | undefined;

      if (mode === "WORLD_CUP") {
        tourRound = save.tournament.cupType === "WORLD_CUP" ? save.tournament.round % 4 : 0;
        opp = NATIONAL_TEAMS[tourRound % NATIONAL_TEAMS.length];
      } else if (mode === "CHAMPIONS_CUP") {
        tourRound = save.tournament.cupType === "CHAMPIONS_CUP" ? save.tournament.round % 4 : 0;
        const idx = Math.min(OPPONENT_CLUBS.length - 1, 2 + tourRound);
        opp = OPPONENT_CLUBS[idx];
      } else if (mode === "TOURNAMENT") {
        tourRound = save.tournament.round % 3;
        opp = OPPONENT_CLUBS[Math.min(OPPONENT_CLUBS.length - 1, 2 + tourRound)];
      } else if (mode === "H2H_1V1" || mode === "VSA") {
        const idx =
          diff === "AMATEUR" ? 1 : diff === "PRO" ? 2 : diff === "LEGEND" ? 4 : 5;
        opp = OPPONENT_CLUBS[idx];
      } else {
        const clubIdx =
          diff === "AMATEUR" ? 0 : diff === "PRO" ? 1 : diff === "LEGEND" ? 3 : 5;
        opp = OPPONENT_CLUBS[clubIdx];
      }

      const durationSeconds =
        mode === "VSA"
          ? 60
          : mode === "QUICK_90"
          ? 90
          : mode === "H2H_1V1" || mode === "WORLD_CUP"
          ? 120
          : mode === "CHAMPIONS_CUP"
          ? 135
          : mode === "PRACTICE"
          ? 9999
          : 150;

      const cfg: MatchConfig = {
        mode,
        difficulty: diff,
        opponentName: opp.name,
        opponentCode: opp.code,
        opponentOvr: opp.baseOvr,
        opponentPrimary: opp.primary,
        opponentSecondary: opp.secondary,
        durationSeconds,
        tournamentRound: tourRound,
      };
      setActiveMatch(cfg);
      setScreen("MATCH");
    },
    [save.difficulty, save.tournament.cupType, save.tournament.round]
  );

  // Enter / Space shortcut on Title Screen
  useEffect(() => {
    if (screen !== "TITLE") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        launchMatch("QUICK_90");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen, launchMatch]);

  const handleToggleMute = () => {
    setSave((prev) => ({ ...prev, muted: !prev.muted }));
  };

  const handleMatchFinish = (stats: MatchStats) => {
    setSave((prev) => {
      let nextTour = { ...prev.tournament };
      let bonusCoins = 0;
      let bonusGems = 0;

      if (stats.mode === "CHAMPIONS_CUP" || stats.mode === "WORLD_CUP") {
        const isCurrentCup = prev.tournament.cupType === stats.mode;
        const currRound = isCurrentCup ? prev.tournament.round : 0;
        if (stats.won) {
          if (currRound >= 3) {
            if (stats.mode === "WORLD_CUP") {
              bonusCoins = 90000;
              bonusGems = 500;
              nextTour.worldCupsWon = (nextTour.worldCupsWon ?? 0) + 1;
            } else {
              bonusCoins = 75000;
              bonusGems = 400;
              nextTour.championsTrophies = (nextTour.championsTrophies ?? 0) + 1;
            }
            nextTour = { ...nextTour, active: false, round: 0, cupType: stats.mode };
          } else {
            nextTour = { ...nextTour, active: true, round: currRound + 1, cupType: stats.mode };
          }
        } else if (!stats.draw) {
          nextTour = { ...nextTour, active: false, round: 0, cupType: stats.mode };
        }
      } else if (stats.mode === "TOURNAMENT") {
        if (stats.won) {
          if (prev.tournament.round >= 2) {
            bonusCoins = 45000;
            bonusGems = 280;
            nextTour = { ...nextTour, active: false, round: 0, difficulty: prev.difficulty };
          } else {
            nextTour = { ...nextTour, active: true, round: prev.tournament.round + 1, difficulty: prev.difficulty };
          }
        } else if (!stats.draw) {
          nextTour = { ...nextTour, active: false, round: 0, difficulty: prev.difficulty };
        }
      }

      const wins = prev.wins + (stats.won ? 1 : 0);
      const nextDivision = Math.max(1, 10 - Math.floor(wins / 2));

      return {
        ...prev,
        coins: prev.coins + stats.coinsEarned + bonusCoins,
        gems: prev.gems + stats.gemsEarned + bonusGems,
        trainingPoints: prev.trainingPoints + stats.xpEarned,
        cups: Math.max(0, (prev.cups ?? 0) + (stats.cupsDelta ?? 0)),
        wins,
        draws: prev.draws + (stats.draw ? 1 : 0),
        losses: prev.losses + (!stats.won && !stats.draw ? 1 : 0),
        goalsScored: prev.goalsScored + stats.homeGoals,
        division: nextDivision,
        tournament: nextTour,
      };
    });
  };

  const handlePurchasePack = (pack: PackDefinition, pulledCards: CardDefinition[]) => {
    setSave((prev) => {
      const addedOwned: OwnedCard[] = pulledCards.map((c) => ({
        uid: createUid("pack"),
        cardId: c.id,
        level: 0,
        rank: 0,
        acquiredAt: Date.now(),
      }));
      return {
        ...prev,
        coins: pack.currency === "coins" ? Math.max(0, prev.coins - pack.cost) : prev.coins,
        gems: pack.currency === "gems" ? Math.max(0, prev.gems - pack.cost) : prev.gems,
        packsOpened: prev.packsOpened + 1,
        trainingPoints: prev.trainingPoints + pulledCards.length * 25,
        ownedCards: [...addedOwned, ...prev.ownedCards],
      };
    });
  };

  const handleBuyFromMarket = (card: CardDefinition) => {
    setSave((prev) => {
      if (prev.coins < card.marketPrice) return prev;
      const newOwned: OwnedCard = {
        uid: createUid("mkt"),
        cardId: card.id,
        level: 0,
        rank: 0,
        acquiredAt: Date.now(),
      };
      return {
        ...prev,
        coins: prev.coins - card.marketPrice,
        ownedCards: [newOwned, ...prev.ownedCards],
      };
    });
  };

  const handleSwapSlot = (slotIndex: number, ownedUid: string) => {
    stadiumAudio.playUiTick();
    setSave((prev) => {
      const next = [...prev.lineup];
      const existingIdx = next.indexOf(ownedUid);
      if (existingIdx !== -1) {
        next[existingIdx] = next[slotIndex];
      }
      next[slotIndex] = ownedUid;
      return { ...prev, lineup: next };
    });
  };

  const handleAutoBestXi = () => {
    stadiumAudio.playUiTick();
    setSave((prev) => {
      const formation = FORMATIONS[prev.formation];
      const pool = [...prev.ownedCards].sort((a, b) => getEffectiveOvr(b) - getEffectiveOvr(a));
      const picked = new Set<string>();
      const nextLineup: (string | null)[] = formation.slots.map((slot) => {
        const exact = pool.find((o) => !picked.has(o.uid) && getCardById(o.cardId).role === slot.role);
        const choice = exact ?? pool.find((o) => !picked.has(o.uid));
        if (choice) {
          picked.add(choice.uid);
          return choice.uid;
        }
        return null;
      });
      return { ...prev, lineup: nextLineup };
    });
  };

  const handleTrainCard = (ownedUid: string) => {
    setSave((prev) => {
      const target = prev.ownedCards.find((c) => c.uid === ownedUid);
      if (!target || target.level >= 20) return prev;
      const cost = getTrainingCost(target);
      if (prev.coins < cost.coins || prev.trainingPoints < cost.tp) return prev;
      stadiumAudio.playUiTick();
      return {
        ...prev,
        coins: prev.coins - cost.coins,
        trainingPoints: prev.trainingPoints - cost.tp,
        ownedCards: prev.ownedCards.map((c) =>
          c.uid === ownedUid ? { ...c, level: c.level + 1 } : c
        ),
      };
    });
  };

  const handleRankUpCard = (ownedUid: string) => {
    setSave((prev) => {
      const target = prev.ownedCards.find((c) => c.uid === ownedUid);
      if (!target || target.rank >= 5) return prev;
      const cost = getRankUpCost(target);
      if (prev.coins < cost.coins || prev.trainingPoints < cost.tp) return prev;
      stadiumAudio.playWalkoutFanfare(true);
      return {
        ...prev,
        coins: prev.coins - cost.coins,
        trainingPoints: prev.trainingPoints - cost.tp,
        ownedCards: prev.ownedCards.map((c) =>
          c.uid === ownedUid ? { ...c, rank: c.rank + 1 } : c
        ),
      };
    });
  };

  const handleUpdateCrest = (crest: CustomCrest) => {
    setSave((prev) => ({ ...prev, crest }));
  };

  const handleChangeFormation = (formation: FormationId) => {
    stadiumAudio.playUiTick();
    setSave((prev) => ({ ...prev, formation }));
  };

  // ── 1. FULL-VIEWPORT TITLE SCREEN (LANDSCAPE OPTIMIZED) ──────────
  if (screen === "TITLE") {
    return (
      <div className="relative w-full h-[100dvh] bg-[#04090D] overflow-hidden select-none">
        <LandscapeGuard />
        {/* Atmospheric live-drift floodlit stadium backdrop */}
        {!heroImgFailed ? (
          <img
            src={GAME_ASSETS.stadiumHero}
            alt="Estadio iluminado de noche"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover animate-stadium-drift"
          />
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_65%_45%,#0F5E39_0%,#060B10_70%)]" />
        )}

        {/* Measured scrim protecting typography contrast */}
        <div className="absolute inset-0 bg-gradient-to-tr from-[#04090D] via-[#04090D]/72 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#04090D]/45 via-transparent to-[#04090D]/85" />

        {/* Corner Landscape + Mute buttons */}
        <div className="absolute top-4 right-5 z-20 flex items-center gap-2">
          <button
            onClick={() => void tryEnterLandscape(true)}
            aria-label="Pantalla completa horizontal"
            className="p-2.5 rounded-lg bg-black/45 border border-white/15 text-slate-200 hover:bg-white/15 transition-colors"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleToggleMute}
            aria-label={save.muted ? "Activar sonido" : "Silenciar sonido"}
            className="p-2.5 rounded-lg bg-black/45 border border-white/15 text-slate-200 hover:bg-white/15 transition-colors"
          >
            {save.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>

        {/* Main Hero Lockup over calm lower-left negative space */}
        <div className="relative z-10 h-full max-w-7xl mx-auto px-6 sm:px-10 flex flex-col justify-between py-5 sm:py-8">
          {/* Top quiet club stamp */}
          <div className="flex items-center gap-3">
            <ClubCrestSvg crest={save.crest} size={34} />
            <div className="text-xs text-slate-300 tracking-wide">
              {save.crest.teamName} · GRL <span className="font-mono-num text-amber-300">{teamOvr}</span> · División <span className="font-mono-num">{save.division}</span> · <span className="font-mono-num text-emerald-400">{CARD_CATALOG.length.toLocaleString()}</span> cartas
            </div>
          </div>

          {/* Center-Left Lockup & CTAs */}
          <div className="max-w-xl space-y-4 sm:space-y-5 my-auto">
            <svg viewBox="0 0 540 128" className="w-full max-w-[440px] h-auto" aria-label="ELITE FC 27">
              <defs>
                <linearGradient id="titleGold" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FFF7DC" />
                  <stop offset="50%" stopColor="#F5C542" />
                  <stop offset="100%" stopColor="#B88212" />
                </linearGradient>
              </defs>
              <text
                x="0"
                y="92"
                fill="#FFFFFF"
                fontFamily="Barlow Condensed, sans-serif"
                fontWeight="800"
                fontStyle="italic"
                fontSize="106"
                letterSpacing="-2"
              >
                ELITE
              </text>
              <text
                x="236"
                y="92"
                fill="url(#titleGold)"
                fontFamily="Barlow Condensed, sans-serif"
                fontWeight="800"
                fontStyle="italic"
                fontSize="106"
                letterSpacing="-2"
              >
                FC 27
              </text>
              <rect x="2" y="106" width="168" height="4" fill="#10B981" />
              <rect x="176" y="106" width="44" height="4" fill="#F5C542" />
            </svg>

            <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-md" style={{ textWrap: "balance" }}>
              {CARD_CATALOG.length.toLocaleString()} cartas únicas · 12 rarezas hasta {MAX_GRL} GRL · 1c1 Cara a Cara, Vs Ataque, Penaltis, Copa Champions y Mundial en modo horizontal 60fps.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={() => launchMatch("H2H_1V1")}
                className="px-6 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-2xl font-extrabold tracking-wide flex items-center gap-2 shadow-[0_10px_28px_rgba(16,185,129,0.35)] transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-5 h-5 fill-current" />
                Jugar 1c1
              </button>
              <button
                onClick={() => {
                  stadiumAudio.unlock();
                  stadiumAudio.playUiTick();
                  void tryEnterLandscape(false);
                  setHubTab("HOME");
                  setScreen("HUB");
                }}
                className="px-6 py-3 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white font-display text-2xl font-bold tracking-wide transition-colors whitespace-nowrap shrink-0"
              >
                Entrar al Club
              </button>
            </div>
          </div>

          {/* Single flat control-hint line */}
          <div className="text-xs text-slate-400 tracking-wide">
            WASD Mover · E Pase · Q Filtrado · B Elevado · Espacio Tiro · F Rosca · R/Z/V Regates · Shift Sprint · Esc Pausa
          </div>
        </div>
      </div>
    );
  }

  // ── 2. ACTIVE 60FPS MATCH ARENA / PENALTIES ──────────────────────
  if (screen === "MATCH" && activeMatch) {
    if (activeMatch.mode === "PENALTIES") {
      return (
        <>
          <LandscapeGuard />
          <PenaltyShootout
            config={activeMatch}
            crest={save.crest}
            onFinish={handleMatchFinish}
            onExit={() => {
              setScreen("HUB");
              setHubTab("HOME");
            }}
          />
        </>
      );
    }

    return (
      <>
        <LandscapeGuard />
        <MatchArena
          config={activeMatch}
          roster={buildMatchRoster()}
          crest={save.crest}
          muted={save.muted}
          onToggleMute={handleToggleMute}
          onMatchFinish={handleMatchFinish}
          onRematch={() => setActiveMatch({ ...activeMatch })}
          onExitMatch={() => {
            setScreen("HUB");
            setHubTab("HOME");
          }}
        />
      </>
    );
  }

  // ── 3. CLUB HUB (Top Bar Contract: 3 zones) ──────────────────────
  const navItems: { id: HubTab; label: string }[] = [
    { id: "HOME", label: "Inicio" },
    { id: "SQUAD", label: "Plantilla" },
    { id: "PACKS", label: "Sobres" },
    { id: "COLLECTION", label: "Colección" },
    { id: "WORKSHOP", label: "Taller" },
  ];

  const championsRoundLabel =
    save.tournament.cupType === "CHAMPIONS_CUP"
      ? ["Octavos", "Cuartos", "Semifinal", "Gran Final"][save.tournament.round % 4]
      : "Octavos";
  const worldCupRoundLabel =
    save.tournament.cupType === "WORLD_CUP"
      ? ["Octavos", "Cuartos", "Semifinal", "Final Mundial"][save.tournament.round % 4]
      : "Octavos";

  return (
    <div className="min-h-screen bg-[#060B10] text-slate-100 flex flex-col">
      <LandscapeGuard />
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#060B10]/92 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single wordmark */}
          <button
            onClick={() => setScreen("TITLE")}
            className="font-display text-2xl font-extrabold italic tracking-tight text-white whitespace-nowrap shrink-0 hover:text-emerald-300 transition-colors"
          >
            ELITE FC 27
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  stadiumAudio.playUiTick();
                  setHubTab(item.id);
                }}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  hubTab === item.id
                    ? "border-emerald-400 text-white"
                    : "border-transparent text-slate-400 hover:text-white"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              onClick={() => launchMatch("QUICK_90")}
              className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-lg font-extrabold tracking-wide whitespace-nowrap shrink-0 transition-colors"
            >
              Jugar Ahora
            </button>
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <div className="flex md:hidden items-center justify-around border-t border-white/5 px-2 py-2 overflow-x-auto gap-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setHubTab(item.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 ${
                hubTab === item.id ? "bg-emerald-500 text-slate-950" : "text-slate-400"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Workspace Resource Sub-Strip */}
      <div className="border-b border-white/5 bg-[#091119]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <ClubCrestSvg crest={save.crest} size={26} />
            <span className="font-semibold text-white">{save.crest.teamName}</span>
            <span className="text-slate-500">·</span>
            <span className="text-slate-300 font-mono-num">GRL {teamOvr}/{MAX_GRL}</span>
            <span className="text-slate-500">·</span>
            <span className="text-emerald-400 font-mono-num">Química {teamChem}</span>
            <span className="text-slate-500">·</span>
            <span className="text-slate-400 font-mono-num">
              Div {save.division} ({save.wins}V-{save.draws}E-{save.losses}D)
            </span>
            {((save.tournament.championsTrophies ?? 0) > 0 || (save.tournament.worldCupsWon ?? 0) > 0) && (
              <>
                <span className="text-slate-500">·</span>
                <span className="text-amber-300 font-mono-num">
                  {save.tournament.championsTrophies ?? 0} Champ · {save.tournament.worldCupsWon ?? 0} Mund.
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-5 font-mono-num">
            <span className="flex items-center gap-1.5 text-amber-300 font-semibold">
              <Trophy className="w-3.5 h-3.5" />
              {(save.cups ?? 0).toLocaleString()} Copas
            </span>
            <span className="flex items-center gap-1.5 text-amber-300 font-semibold">
              <Coins className="w-3.5 h-3.5" />
              {save.coins.toLocaleString()}
            </span>
            <span className="flex items-center gap-1.5 text-sky-400 font-semibold">
              <Gem className="w-3.5 h-3.5" />
              {save.gems.toLocaleString()}
            </span>
            <span className="flex items-center gap-1.5 text-emerald-400 font-semibold">
              <Zap className="w-3.5 h-3.5" />
              {save.trainingPoints.toLocaleString()} XP
            </span>
            <button
              onClick={() => void tryEnterLandscape(true)}
              aria-label="Pantalla completa horizontal"
              className="text-slate-400 hover:text-white transition-colors"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              onClick={handleToggleMute}
              aria-label={save.muted ? "Activar sonido" : "Silenciar sonido"}
              className="text-slate-400 hover:text-white transition-colors"
            >
              {save.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {hubTab === "HOME" && (
          <div className="space-y-10">
            {/* Hero Match Launch Row */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              {/* Left: Featured Stars Showcase */}
              <div className="lg:col-span-7 rounded-xl bg-[#0D161F] border border-white/10 p-6 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-amber-300 font-semibold tracking-wide">
                      Figuras del Club
                    </div>
                    <h1 className="font-display text-4xl font-extrabold text-white tracking-tight mt-0.5">
                      {save.crest.teamName}
                    </h1>
                  </div>
                  <button
                    onClick={() => setHubTab("SQUAD")}
                    className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
                  >
                    Editar plantilla
                  </button>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-center sm:justify-start gap-5">
                  {topStars.map((owned) => (
                    <PlayerCard
                      key={owned.uid}
                      card={getCardById(owned.cardId)}
                      owned={owned}
                      size="md"
                      onClick={() => setHubTab("SQUAD")}
                    />
                  ))}
                </div>
              </div>

              {/* Right: Difficulty & Quick Shortcuts */}
              <div className="lg:col-span-5 rounded-xl bg-[#0D161F] border border-white/10 p-6 flex flex-col justify-between gap-6">
                <div>
                  <h2 className="font-display text-3xl font-extrabold text-white">
                    Centro de Partidos
                  </h2>
                  <p className="text-sm text-slate-400 mt-1">
                    Ajusta la dificultad de la IA y elige tu formato. Tus cartas entrenadas rinden más en el campo.
                  </p>

                  <div className="mt-5">
                    <div className="text-xs text-slate-400 mb-2">Dificultad de la IA</div>
                    <div className="grid grid-cols-2 gap-2">
                      {(["AMATEUR", "PRO", "LEGEND", "WORLD_CLASS"] as DifficultyLevel[]).map(
                        (diff) => (
                          <button
                            key={diff}
                            onClick={() => {
                              stadiumAudio.playUiTick();
                              setSave((prev) => ({ ...prev, difficulty: diff }));
                            }}
                            className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                              save.difficulty === diff
                                ? "bg-emerald-500 text-slate-950 border-emerald-400"
                                : "bg-[#081018] text-slate-300 border-white/10 hover:border-white/25"
                            }`}
                          >
                            {DIFFICULTY_LABELS[diff]}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <button
                    onClick={() => launchMatch("QUICK_90")}
                    className="w-full py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-2xl font-extrabold tracking-wide flex items-center justify-center gap-2 transition-colors"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    Duelo Rápido (90s)
                  </button>
                  <button
                    onClick={() => setHubTab("PACKS")}
                    className="w-full py-2.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-300 font-display text-xl font-bold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Sparkles className="w-4 h-4" />
                    Abrir Sobres Especiales
                  </button>
                </div>
              </div>
            </div>

            {/* 8 Match Mode Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <button
                onClick={() => launchMatch("H2H_1V1")}
                className="text-left p-5 rounded-xl bg-[#0D161F] border border-emerald-500/30 hover:border-emerald-400 transition-colors flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-semibold">
                    <Swords className="w-3.5 h-3.5" />
                    Competitivo
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white mt-1">1c1 Cara a Cara</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Duelo táctico completo de 120s con ascensos de división y copas.
                  </p>
                </div>
                <div className="text-xs font-mono-num text-amber-300">+24,000 Copas por victoria</div>
              </button>

              <button
                onClick={() => launchMatch("VSA")}
                className="text-left p-5 rounded-xl bg-[#0D161F] border border-sky-500/30 hover:border-sky-400 transition-colors flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-sky-400 font-semibold">
                    <Zap className="w-3.5 h-3.5" />
                    Alta velocidad
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white mt-1">Vs Ataque (60s)</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Solo jugadas de gol en el último tercio. ¡Marca sin parar!
                  </p>
                </div>
                <div className="text-xs font-mono-num text-amber-300">+24,000 Copas · 60 seg</div>
              </button>

              <button
                onClick={() => launchMatch("PENALTIES")}
                className="text-left p-5 rounded-xl bg-[#0D161F] border border-rose-500/25 hover:border-rose-400 transition-colors flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-rose-400 font-semibold">
                    <Target className="w-3.5 h-3.5" />
                    Duelo directo
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white mt-1">Tanda de Penaltis</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Tira a las 6 esquinas y lánzate como portero hasta muerte súbita.
                  </p>
                </div>
                <div className="text-xs font-mono-num text-amber-300">Hasta 20,000 + 85 gemas</div>
              </button>

              <button
                onClick={() => launchMatch("CHAMPIONS_CUP")}
                className="text-left p-5 rounded-xl bg-[#0D161F] border border-violet-500/30 hover:border-violet-400 transition-colors flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-violet-300 font-semibold">
                    <Trophy className="w-3.5 h-3.5" />
                    {championsRoundLabel}
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white mt-1">Copa Champions</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    4 eliminatorias contra los clubes más fuertes hasta 117 GRL.
                  </p>
                </div>
                <div className="text-xs font-mono-num text-amber-300">Bote: 75,000 + 400 gemas</div>
              </button>

              <button
                onClick={() => launchMatch("WORLD_CUP")}
                className="text-left p-5 rounded-xl bg-[#0D161F] border border-amber-400/35 hover:border-amber-300 transition-colors flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-amber-300 font-semibold">
                    <Globe className="w-3.5 h-3.5" />
                    {worldCupRoundLabel}
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white mt-1">Copa Mundial</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Enfrenta a España, Brasil, Francia y Argentina por la copa dorada.
                  </p>
                </div>
                <div className="text-xs font-mono-num text-amber-300">Bote: 90,000 + 500 gemas</div>
              </button>

              <button
                onClick={() => launchMatch("QUICK_90")}
                className="text-left p-5 rounded-xl bg-[#0D161F] border border-white/10 hover:border-emerald-400/60 transition-colors flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="text-xs text-emerald-400 font-semibold">Formato rápido</div>
                  <h3 className="font-display text-2xl font-bold text-white mt-1">Duelo Rápido</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Acción intensa de 90 segundos con tiros perfectos y recompensas.
                  </p>
                </div>
                <div className="text-xs font-mono-num text-amber-300">90s · Recompensa rápida</div>
              </button>

              <button
                onClick={() => launchMatch("FULL_MATCH")}
                className="text-left p-5 rounded-xl bg-[#0D161F] border border-white/10 hover:border-sky-400/60 transition-colors flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="text-xs text-sky-400 font-semibold">Clásico</div>
                  <h3 className="font-display text-2xl font-bold text-white mt-1">Partido Completo</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Dos tiempos con descanso táctico y estadísticas completas.
                  </p>
                </div>
                <div className="text-xs font-mono-num text-amber-300">150s · 2 tiempos</div>
              </button>

              <button
                onClick={() => launchMatch("PRACTICE")}
                className="text-left p-5 rounded-xl bg-[#0D161F] border border-white/10 hover:border-white/30 transition-colors flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-400 font-semibold">
                    <Shield className="w-3.5 h-3.5" />
                    Entrenamiento
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white mt-1">Práctica Libre</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Sin reloj ni presión rival: domina regates, pases y tiro con rosca.
                  </p>
                </div>
                <div className="text-xs font-mono-num text-slate-400">Ilimitado</div>
              </button>
            </div>
          </div>
        )}

        {hubTab === "SQUAD" && (
          <SquadBuilder
            save={save}
            onChangeFormation={handleChangeFormation}
            onSwapSlot={handleSwapSlot}
            onAutoBestXi={handleAutoBestXi}
            onTrainCard={handleTrainCard}
            onRankUpCard={handleRankUpCard}
          />
        )}

        {hubTab === "PACKS" && (
          <PackTheatre
            coins={save.coins}
            gems={save.gems}
            onPurchasePack={handlePurchasePack}
          />
        )}

        {hubTab === "COLLECTION" && (
          <CardCollection save={save} onBuyFromMarket={handleBuyFromMarket} />
        )}

        {hubTab === "WORKSHOP" && (
          <ClubWorkshop save={save} onUpdateCrest={handleUpdateCrest} />
        )}
      </main>
    </div>
  );
}
