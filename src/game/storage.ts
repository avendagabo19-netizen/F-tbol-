import { ClubSaveState, CustomCrest, OwnedCard } from "./types";

const STORAGE_KEY = "elite_fc_27_save_v2";

export function makeDefaultCrest(): CustomCrest {
  return {
    teamName: "ELITE FC",
    shortCode: "EFC",
    primaryColor: "#0F172A",
    secondaryColor: "#10B981",
    accentColor: "#F5C542",
    layers: [
      {
        id: "layer_shield",
        kind: "shield",
        label: "Escudo Base",
        visible: true,
        color: "#0F172A",
        secondaryColor: "#F5C542",
        variant: "classic",
      },
      {
        id: "layer_pattern",
        kind: "pattern",
        label: "Franjas Interiores",
        visible: true,
        color: "#10B981",
        secondaryColor: "#064E3B",
        variant: "diagonal",
      },
      {
        id: "layer_motif",
        kind: "motif",
        label: "Emblema Central",
        visible: true,
        color: "#F5C542",
        variant: "ball",
      },
      {
        id: "layer_crown",
        kind: "crown",
        label: "Corona Superior",
        visible: true,
        color: "#F5C542",
        variant: "royal",
      },
      {
        id: "layer_stars",
        kind: "stars",
        label: "Estrellas de Título",
        visible: true,
        color: "#FFF3B0",
        variant: "three",
      },
      {
        id: "layer_banner",
        kind: "banner",
        label: "Cinta del Club",
        visible: true,
        color: "#060B10",
        secondaryColor: "#F5C542",
        variant: "ribbon",
      },
    ],
  };
}

export function createUid(prefix = "card"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createInitialSave(): ClubSaveState {
  const starterCardIds = [
    "g_martinez",   // POR 84 - Emiliano Martínez
    "g_araujo",     // DFC 83 - Ronald Araújo
    "g_militao",    // DFC 83 - Éder Militão
    "g_valverde",   // MC 85  - Federico Valverde
    "g_odegaard",   // MCO 85 - Martin Ødegaard
    "g_diaz",       // ED 84  - Luis Díaz
    "g_alvarez",    // DC 84  - Julián Álvarez
    // Bench reserves (Gold 82-85, no free 120/Omega!)
    "g_saka",       // ED 85  - Bukayo Saka
    "g_rudiger",    // DFC 84 - Antonio Rüdiger
    "g_camavinga",  // MC 83  - Eduardo Camavinga
    "g_darwin",     // DC 82  - Darwin Núñez
  ];

  const ownedCards: OwnedCard[] = starterCardIds.map((cardId, idx) => ({
    uid: `starter_${idx}_${cardId}`,
    cardId,
    level: 0,
    rank: 0,
    acquiredAt: Date.now() - (starterCardIds.length - idx) * 1000,
  }));

  const lineup = ownedCards.slice(0, 7).map((c) => c.uid);

  return {
    coins: 28000, // Balanced start: earn coins & gems to chase TOTS/Omega 120!
    gems: 90,
    trainingPoints: 250,
    division: 10,
    cups: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsScored: 0,
    packsOpened: 0,
    ownedCards,
    lineup,
    formation: "4-3-3",
    difficulty: "PRO",
    muted: false,
    crest: makeDefaultCrest(),
    tournament: {
      active: false,
      round: 0,
      difficulty: "PRO",
      cupType: "CHAMPIONS_CUP",
      championsTrophies: 0,
      worldCupsWon: 0,
    },
  };
}

export function loadSave(): ClubSaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw) as Partial<ClubSaveState>;
    const defaults = createInitialSave();
    if (!Array.isArray(parsed.ownedCards) || parsed.ownedCards.length === 0) {
      return defaults;
    }
    return {
      ...defaults,
      ...parsed,
      crest: parsed.crest?.layers ? parsed.crest : defaults.crest,
      tournament: parsed.tournament ?? defaults.tournament,
      lineup:
        Array.isArray(parsed.lineup) && parsed.lineup.length === 7
          ? parsed.lineup
          : defaults.lineup,
    };
  } catch {
    return createInitialSave();
  }
}

export function persistSave(state: ClubSaveState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}
