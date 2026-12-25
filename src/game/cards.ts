import { generateMassiveCatalog } from "./cardGenerator";
import { CardDefinition, CardTier, FormationId, FormationSlot, OwnedCard, PackDefinition, PlayerStats } from "./types";

export const MAX_GRL = 120;

export const GAME_ASSETS = {
  stadiumHero: "/src/assets/images/stadium_night_hero_1798222632682.jpg",
  portraits: {
    striker: "/src/assets/images/player_striker_legend_1798222634085.jpg",
    playmaker: "/src/assets/images/player_playmaker_toty_1798222633696.jpg",
    defender: "/src/assets/images/player_defender_titan_1798222635855.jpg",
    keeper: "/src/assets/images/player_keeper_wall_1798222634998.jpg",
  },
} as const;

export const TIER_ORDER_LIST: CardTier[] = [
  "OMEGA",
  "ETERNAL",
  "TOTS",
  "UTOTY",
  "SUPREME",
  "CENTURION",
  "ICON",
  "TOTY",
  "CHAMPIONS",
  "HERO",
  "FUTURE",
  "GOLD",
];

export const TIER_META: Record<
  CardTier,
  {
    label: string;
    shortLabel: string;
    accent: string;
    secondary: string;
    frameBg: string;
    border: string;
    text: string;
    beam: string;
  }
> = {
  OMEGA: {
    label: "Inmortal Omega",
    shortLabel: "OMEGA",
    accent: "#FDE047",
    secondary: "#F43F5E",
    frameBg: "linear-gradient(150deg, #16061A 0%, #3F0A3D 34%, #120612 65%, #713F12 100%)",
    border: "#FDE047",
    text: "#FEFCE8",
    beam: "#FDE047",
  },
  ETERNAL: {
    label: "Eterno Cósmico",
    shortLabel: "ETERNO",
    accent: "#22D3EE",
    secondary: "#E879F9",
    frameBg: "linear-gradient(155deg, #041326 0%, #152C66 40%, #240E42 75%, #064E63 100%)",
    border: "#22D3EE",
    text: "#ECFEFF",
    beam: "#22D3EE",
  },
  TOTS: {
    label: "Equipo Temporada",
    shortLabel: "TOTS",
    accent: "#FACC15",
    secondary: "#60A5FA",
    frameBg: "linear-gradient(155deg, #091B3A 0%, #102F6B 42%, #07142C 76%, #785A0D 100%)",
    border: "#FACC15",
    text: "#FEF9C3",
    beam: "#FACC15",
  },
  UTOTY: {
    label: "TOTY Definitivo",
    shortLabel: "UTOTY",
    accent: "#F5C542",
    secondary: "#38BDF8",
    frameBg: "linear-gradient(155deg, #0A1832 0%, #1E3A8A 45%, #0B1220 75%, #926D15 100%)",
    border: "#F5C542",
    text: "#FFFBEB",
    beam: "#F5C542",
  },
  SUPREME: {
    label: "Leyenda Suprema",
    shortLabel: "SUPREMA",
    accent: "#F5C542",
    secondary: "#FFF3B0",
    frameBg: "linear-gradient(155deg, #1E1708 0%, #3A2A0A 38%, #100E09 72%, #59410E 100%)",
    border: "#F5C542",
    text: "#FFF7DC",
    beam: "#F5C542",
  },
  CENTURION: {
    label: "Centurión",
    shortLabel: "CENTURIÓN",
    accent: "#FB923C",
    secondary: "#FDE68A",
    frameBg: "linear-gradient(155deg, #271206 0%, #5C280C 44%, #1A0B04 76%, #7C3D12 100%)",
    border: "#FB923C",
    text: "#FFF7ED",
    beam: "#FB923C",
  },
  ICON: {
    label: "Icono Inmortal",
    shortLabel: "ICONO",
    accent: "#E8D49E",
    secondary: "#FFFFFF",
    frameBg: "linear-gradient(160deg, #2B2A26 0%, #524C3C 45%, #1D1C19 78%, #6D6044 100%)",
    border: "#E8D49E",
    text: "#FFFDF5",
    beam: "#F3E5AB",
  },
  TOTY: {
    label: "Equipo del Año",
    shortLabel: "TOTY",
    accent: "#38BDF8",
    secondary: "#F5C542",
    frameBg: "linear-gradient(155deg, #071936 0%, #0E3A7A 44%, #061327 78%, #1D4ED8 100%)",
    border: "#60A5FA",
    text: "#E0F2FE",
    beam: "#38BDF8",
  },
  CHAMPIONS: {
    label: "Champions Élite",
    shortLabel: "CHAMPIONS",
    accent: "#A78BFA",
    secondary: "#E0E7FF",
    frameBg: "linear-gradient(155deg, #120F2B 0%, #261D59 46%, #0D0B1F 78%, #3B2F7D 100%)",
    border: "#A78BFA",
    text: "#EEF2FF",
    beam: "#818CF8",
  },
  HERO: {
    label: "Héroe de Culto",
    shortLabel: "HÉROE",
    accent: "#F87171",
    secondary: "#FDE68A",
    frameBg: "linear-gradient(155deg, #2C0B10 0%, #5E141E 45%, #1A070A 78%, #7F1D1D 100%)",
    border: "#FB7185",
    text: "#FFE4E6",
    beam: "#F43F5E",
  },
  FUTURE: {
    label: "Estrella Futura",
    shortLabel: "FUTURA",
    accent: "#34D399",
    secondary: "#A7F3D0",
    frameBg: "linear-gradient(155deg, #052017 0%, #0B4B36 45%, #051711 78%, #0F6A4C 100%)",
    border: "#34D399",
    text: "#ECFDF5",
    beam: "#10B981",
  },
  GOLD: {
    label: "Oro Élite",
    shortLabel: "ORO",
    accent: "#D9A441",
    secondary: "#F6E2A3",
    frameBg: "linear-gradient(155deg, #261E0D 0%, #4E3B16 48%, #1C160A 80%, #6A5220 100%)",
    border: "#D9A441",
    text: "#FEF3C7",
    beam: "#EAB308",
  },
};

export const FORMATIONS: Record<FormationId, { name: string; description: string; slots: FormationSlot[] }> = {
  "4-3-3": {
    name: "4-3-3 Ataque",
    description: "Extremos abiertos y presión vertical en campo rival.",
    slots: [
      { label: "POR", role: "GK", x: 0.06, y: 0.5 },
      { label: "DFC", role: "DEF", x: 0.21, y: 0.3 },
      { label: "DFC", role: "DEF", x: 0.21, y: 0.7 },
      { label: "MC", role: "MID", x: 0.38, y: 0.26 },
      { label: "MCO", role: "MID", x: 0.42, y: 0.74 },
      { label: "ED", role: "ATT", x: 0.62, y: 0.24 },
      { label: "DC", role: "ATT", x: 0.66, y: 0.56 },
    ],
  },
  "4-2-3-1": {
    name: "4-2-3-1 Control",
    description: "Doble pivote sólido y enganche creativo para filtrar pases.",
    slots: [
      { label: "POR", role: "GK", x: 0.06, y: 0.5 },
      { label: "DFC", role: "DEF", x: 0.2, y: 0.34 },
      { label: "DFC", role: "DEF", x: 0.2, y: 0.66 },
      { label: "MC", role: "MID", x: 0.36, y: 0.2 },
      { label: "MCO", role: "MID", x: 0.46, y: 0.5 },
      { label: "MC", role: "MID", x: 0.36, y: 0.8 },
      { label: "DC", role: "ATT", x: 0.67, y: 0.5 },
    ],
  },
  "3-4-3": {
    name: "3-4-3 Presión",
    description: "Tridente ofensivo total con ritmo asfixiante arriba.",
    slots: [
      { label: "POR", role: "GK", x: 0.06, y: 0.5 },
      { label: "DFC", role: "DEF", x: 0.2, y: 0.5 },
      { label: "MC", role: "MID", x: 0.37, y: 0.24 },
      { label: "MC", role: "MID", x: 0.37, y: 0.76 },
      { label: "EI", role: "ATT", x: 0.6, y: 0.18 },
      { label: "DC", role: "ATT", x: 0.68, y: 0.5 },
      { label: "ED", role: "ATT", x: 0.6, y: 0.82 },
    ],
  },
};

// ── FEATURED HAND-CRAFTED LEGENDS & REAL STARS (Up to 120 GRL!) ──────────
const FEATURED_CARDS: CardDefinition[] = [
  {
    id: "omg_messi",
    name: "Lionel Messi",
    shortName: "MESSI 120",
    title: "Dios del Fútbol",
    tier: "OMEGA",
    position: "ED",
    role: "ATT",
    baseOvr: 120,
    nationCode: "ARG",
    nationName: "Argentina",
    flagColors: ["#38BDF8", "#FFFFFF", "#38BDF8"],
    league: "Leyendas",
    stats: { pac: 122, sho: 126, pas: 124, dri: 130, def: 66, phy: 98 },
    weakFoot: 5,
    skillMoves: 5,
    trait: "Tiro con rosca",
    portrait: "striker",
    kitTint: "hue-rotate(-14deg) saturate(1.22) contrast(1.06)",
    marketPrice: 2800000,
    preferredFoot: "IZQ",
  },
  {
    id: "omg_ronaldo",
    name: "Cristiano Ronaldo",
    shortName: "C. RONALDO",
    title: "Emperador Omega",
    tier: "OMEGA",
    position: "DC",
    role: "ATT",
    baseOvr: 119,
    nationCode: "POR",
    nationName: "Portugal",
    flagColors: ["#15803D", "#DC2626", "#FACC15"],
    league: "Leyendas",
    stats: { pac: 124, sho: 128, pas: 110, dri: 120, def: 60, phy: 118 },
    weakFoot: 5,
    skillMoves: 5,
    trait: "Remate acrobático",
    portrait: "striker",
    kitTint: "hue-rotate(-32deg) contrast(1.1)",
    marketPrice: 2550000,
    preferredFoot: "AMB",
  },
  {
    id: "omg_pele",
    name: "Pelé",
    shortName: "PELÉ 118",
    title: "O Rei Cósmico",
    tier: "OMEGA",
    position: "MCO",
    role: "MID",
    baseOvr: 118,
    nationCode: "BRA",
    nationName: "Brasil",
    flagColors: ["#16A34A", "#FACC15", "#1D4ED8"],
    league: "Leyendas",
    stats: { pac: 122, sho: 123, pas: 120, dri: 126, def: 72, phy: 106 },
    weakFoot: 5,
    skillMoves: 5,
    trait: "Elástico mágico",
    portrait: "playmaker",
    kitTint: "hue-rotate(15deg) saturate(1.25)",
    marketPrice: 2300000,
    preferredFoot: "AMB",
  },
  {
    id: "et_yashin",
    name: "Lev Yashin",
    shortName: "YASHIN",
    title: "Guardián Eterno",
    tier: "ETERNAL",
    position: "POR",
    role: "GK",
    baseOvr: 116,
    nationCode: "RUS",
    nationName: "Rusia",
    flagColors: ["#FFFFFF", "#1D4ED8", "#DC2626"],
    league: "Leyendas",
    stats: { pac: 98, sho: 64, pas: 110, dri: 104, def: 123, phy: 118 },
    weakFoot: 4,
    skillMoves: 2,
    trait: "Reflejos felinos",
    portrait: "keeper",
    kitTint: "hue-rotate(18deg) saturate(1.2)",
    marketPrice: 1450000,
    preferredFoot: "DER",
  },
  {
    id: "et_beckenbauer",
    name: "Franz Beckenbauer",
    shortName: "BECKENBAUER",
    title: "El Káiser Eterno",
    tier: "ETERNAL",
    position: "DFC",
    role: "DEF",
    baseOvr: 115,
    nationCode: "ALE",
    nationName: "Alemania",
    flagColors: ["#111827", "#DC2626", "#FACC15"],
    league: "Leyendas",
    stats: { pac: 112, sho: 92, pas: 116, dri: 108, def: 122, phy: 120 },
    weakFoot: 4,
    skillMoves: 3,
    trait: "Muro infranqueable",
    portrait: "defender",
    kitTint: "hue-rotate(42deg) contrast(1.12)",
    marketPrice: 1280000,
    preferredFoot: "DER",
  },
  {
    id: "tots_mbappe",
    name: "Kylian Mbappé",
    shortName: "MBAPPÉ",
    title: "Velocidad TOTS",
    tier: "TOTS",
    position: "DC",
    role: "ATT",
    baseOvr: 112,
    nationCode: "FRA",
    nationName: "Francia",
    flagColors: ["#1D4ED8", "#FFFFFF", "#DC2626"],
    league: "La Liga",
    stats: { pac: 122, sho: 115, pas: 104, dri: 116, def: 56, phy: 104 },
    weakFoot: 4,
    skillMoves: 5,
    trait: "Velocista",
    portrait: "striker",
    kitTint: "hue-rotate(190deg) saturate(1.15)",
    marketPrice: 740000,
    preferredFoot: "DER",
  },
  {
    id: "tots_bellingham",
    name: "Jude Bellingham",
    shortName: "BELLINGHAM",
    title: "MVP Temporada",
    tier: "TOTS",
    position: "MCO",
    role: "MID",
    baseOvr: 111,
    nationCode: "ING",
    nationName: "Inglaterra",
    flagColors: ["#FFFFFF", "#DC2626", "#FFFFFF"],
    league: "La Liga",
    stats: { pac: 109, sho: 110, pas: 112, dri: 114, def: 100, phy: 111 },
    weakFoot: 4,
    skillMoves: 4,
    trait: "Llegada letal",
    portrait: "playmaker",
    kitTint: "hue-rotate(0deg)",
    marketPrice: 690000,
    preferredFoot: "DER",
  },
  {
    id: "utoty_haaland",
    name: "Erling Haaland",
    shortName: "HAALAND",
    title: "UTOTY Del Área",
    tier: "UTOTY",
    position: "DC",
    role: "ATT",
    baseOvr: 108,
    nationCode: "NOR",
    nationName: "Noruega",
    flagColors: ["#DC2626", "#FFFFFF", "#1D4ED8"],
    league: "Premier",
    stats: { pac: 110, sho: 116, pas: 88, dri: 100, def: 62, phy: 118 },
    weakFoot: 4,
    skillMoves: 3,
    trait: "Potencia bruta",
    portrait: "striker",
    kitTint: "hue-rotate(165deg) contrast(1.06)",
    marketPrice: 460000,
    preferredFoot: "IZQ",
  },
  {
    id: "sup_zidane",
    name: "Zinedine Zidane",
    shortName: "ZIDANE",
    title: "Maestro Supremo",
    tier: "SUPREME",
    position: "MCO",
    role: "MID",
    baseOvr: 105,
    nationCode: "FRA",
    nationName: "Francia",
    flagColors: ["#1D4ED8", "#FFFFFF", "#DC2626"],
    league: "Leyendas",
    stats: { pac: 100, sho: 104, pas: 109, dri: 108, def: 82, phy: 98 },
    weakFoot: 5,
    skillMoves: 5,
    trait: "Ruleta maestra",
    portrait: "playmaker",
    kitTint: "hue-rotate(-10deg)",
    marketPrice: 360000,
    preferredFoot: "AMB",
  },
  {
    id: "cen_maldini",
    name: "Paolo Maldini",
    shortName: "MALDINI",
    title: "Centurión Real",
    tier: "CENTURION",
    position: "DFC",
    role: "DEF",
    baseOvr: 102,
    nationCode: "ITA",
    nationName: "Italia",
    flagColors: ["#16A34A", "#FFFFFF", "#DC2626"],
    league: "Leyendas",
    stats: { pac: 99, sho: 74, pas: 92, dri: 88, def: 108, phy: 103 },
    weakFoot: 4,
    skillMoves: 3,
    trait: "Entrada limpia",
    portrait: "defender",
    kitTint: "hue-rotate(-6deg)",
    marketPrice: 280000,
    preferredFoot: "AMB",
  },
  {
    id: "ico_xavi",
    name: "Xavi Hernández",
    shortName: "XAVI",
    title: "El Arquitecto",
    tier: "ICON",
    position: "MC",
    role: "MID",
    baseOvr: 99,
    nationCode: "ESP",
    nationName: "España",
    flagColors: ["#DC2626", "#FACC15", "#DC2626"],
    league: "La Liga",
    stats: { pac: 91, sho: 89, pas: 106, dri: 102, def: 82, phy: 84 },
    weakFoot: 4,
    skillMoves: 4,
    trait: "Pase quirúrgico",
    portrait: "playmaker",
    kitTint: "hue-rotate(28deg)",
    marketPrice: 220000,
    preferredFoot: "DER",
  },
  {
    id: "toty_vini",
    name: "Vinícius Jr.",
    shortName: "VINÍCIUS JR",
    title: "Magia Eléctrica",
    tier: "TOTY",
    position: "EI",
    role: "ATT",
    baseOvr: 96,
    nationCode: "BRA",
    nationName: "Brasil",
    flagColors: ["#16A34A", "#FACC15", "#1D4ED8"],
    league: "La Liga",
    stats: { pac: 105, sho: 94, pas: 90, dri: 102, def: 46, phy: 82 },
    weakFoot: 4,
    skillMoves: 5,
    trait: "Regate frenético",
    portrait: "playmaker",
    kitTint: "hue-rotate(25deg)",
    marketPrice: 175000,
    preferredFoot: "DER",
  },
  {
    id: "ch_yamal",
    name: "Lamine Yamal",
    shortName: "LAMINE YAMAL",
    title: "Genio de la Banda",
    tier: "CHAMPIONS",
    position: "ED",
    role: "ATT",
    baseOvr: 93,
    nationCode: "ESP",
    nationName: "España",
    flagColors: ["#DC2626", "#FACC15", "#DC2626"],
    league: "La Liga",
    stats: { pac: 98, sho: 90, pas: 93, dri: 99, def: 44, phy: 74 },
    weakFoot: 4,
    skillMoves: 5,
    trait: "Tiro con rosca",
    portrait: "playmaker",
    kitTint: "hue-rotate(48deg)",
    marketPrice: 120000,
    preferredFoot: "IZQ",
  },
  {
    id: "ch_pedri",
    name: "Pedri",
    shortName: "PEDRI",
    title: "Seda en los Pies",
    tier: "CHAMPIONS",
    position: "MC",
    role: "MID",
    baseOvr: 92,
    nationCode: "ESP",
    nationName: "España",
    flagColors: ["#DC2626", "#FACC15", "#DC2626"],
    league: "La Liga",
    stats: { pac: 89, sho: 84, pas: 96, dri: 97, def: 80, phy: 78 },
    weakFoot: 4,
    skillMoves: 4,
    trait: "Pase filtrado",
    portrait: "playmaker",
    kitTint: "hue-rotate(60deg)",
    marketPrice: 105000,
    preferredFoot: "DER",
  },
  {
    id: "hr_marquez",
    name: "Rafael Márquez",
    shortName: "MÁRQUEZ",
    title: "El Káiser",
    tier: "HERO",
    position: "DFC",
    role: "DEF",
    baseOvr: 90,
    nationCode: "MEX",
    nationName: "México",
    flagColors: ["#15803D", "#FFFFFF", "#DC2626"],
    league: "La Liga",
    stats: { pac: 85, sho: 74, pas: 90, dri: 82, def: 93, phy: 91 },
    weakFoot: 4,
    skillMoves: 3,
    trait: "Salida limpia",
    portrait: "defender",
    kitTint: "hue-rotate(110deg)",
    marketPrice: 78000,
    preferredFoot: "DER",
  },
  {
    id: "fu_joao",
    name: "João Neves",
    shortName: "JOÃO NEVES",
    title: "Reloj Suizo",
    tier: "FUTURE",
    position: "MC",
    role: "MID",
    baseOvr: 87,
    nationCode: "POR",
    nationName: "Portugal",
    flagColors: ["#15803D", "#DC2626", "#FACC15"],
    league: "Ligue 1",
    stats: { pac: 86, sho: 79, pas: 90, dri: 90, def: 84, phy: 82 },
    weakFoot: 4,
    skillMoves: 4,
    trait: "Presión incansable",
    portrait: "playmaker",
    kitTint: "hue-rotate(120deg)",
    marketPrice: 52000,
    preferredFoot: "DER",
  },
  // ── Balanced Real Gold Starter Squad Cards (82–85 GRL) ──
  {
    id: "g_martinez",
    name: "Emiliano Martínez",
    shortName: "DIBU MARTÍNEZ",
    title: "Especialista Penal",
    tier: "GOLD",
    position: "POR",
    role: "GK",
    baseOvr: 84,
    nationCode: "ARG",
    nationName: "Argentina",
    flagColors: ["#38BDF8", "#FFFFFF", "#38BDF8"],
    league: "Premier",
    stats: { pac: 66, sho: 42, pas: 80, dri: 72, def: 87, phy: 86 },
    weakFoot: 3,
    skillMoves: 1,
    trait: "Atajapenales",
    portrait: "keeper",
    kitTint: "hue-rotate(0deg)",
    marketPrice: 31000,
    preferredFoot: "DER",
  },
  {
    id: "g_araujo",
    name: "Ronald Araújo",
    shortName: "ARAÚJO",
    title: "Escudo Charrúa",
    tier: "GOLD",
    position: "DFC",
    role: "DEF",
    baseOvr: 83,
    nationCode: "URU",
    nationName: "Uruguay",
    flagColors: ["#38BDF8", "#FFFFFF", "#FACC15"],
    league: "La Liga",
    stats: { pac: 83, sho: 56, pas: 72, dri: 70, def: 87, phy: 89 },
    weakFoot: 3,
    skillMoves: 2,
    trait: "Cobertura rápida",
    portrait: "defender",
    kitTint: "hue-rotate(15deg)",
    marketPrice: 27000,
    preferredFoot: "DER",
  },
  {
    id: "g_militao",
    name: "Éder Militão",
    shortName: "MILITÃO",
    title: "Muralla Carioca",
    tier: "GOLD",
    position: "DFC",
    role: "DEF",
    baseOvr: 83,
    nationCode: "BRA",
    nationName: "Brasil",
    flagColors: ["#16A34A", "#FACC15", "#1D4ED8"],
    league: "La Liga",
    stats: { pac: 85, sho: 52, pas: 74, dri: 72, def: 85, phy: 84 },
    weakFoot: 3,
    skillMoves: 2,
    trait: "Anticipación",
    portrait: "defender",
    kitTint: "hue-rotate(-18deg)",
    marketPrice: 26000,
    preferredFoot: "DER",
  },
  {
    id: "g_rudiger",
    name: "Antonio Rüdiger",
    shortName: "RÜDIGER",
    title: "Titán Alemán",
    tier: "GOLD",
    position: "DFC",
    role: "DEF",
    baseOvr: 84,
    nationCode: "ALE",
    nationName: "Alemania",
    flagColors: ["#111827", "#DC2626", "#FACC15"],
    league: "La Liga",
    stats: { pac: 84, sho: 55, pas: 71, dri: 68, def: 86, phy: 89 },
    weakFoot: 3,
    skillMoves: 2,
    trait: "Muro aéreo",
    portrait: "defender",
    kitTint: "hue-rotate(30deg)",
    marketPrice: 29000,
    preferredFoot: "DER",
  },
  {
    id: "g_valverde",
    name: "Federico Valverde",
    shortName: "VALVERDE",
    title: "Motor Incansable",
    tier: "GOLD",
    position: "MC",
    role: "MID",
    baseOvr: 85,
    nationCode: "URU",
    nationName: "Uruguay",
    flagColors: ["#38BDF8", "#FFFFFF", "#FACC15"],
    league: "La Liga",
    stats: { pac: 88, sho: 82, pas: 84, dri: 83, def: 80, phy: 84 },
    weakFoot: 4,
    skillMoves: 3,
    trait: "Misil lejano",
    portrait: "playmaker",
    kitTint: "hue-rotate(-8deg)",
    marketPrice: 36000,
    preferredFoot: "DER",
  },
  {
    id: "g_camavinga",
    name: "Eduardo Camavinga",
    shortName: "CAMAVINGA",
    title: "Todoterreno Pro",
    tier: "GOLD",
    position: "MC",
    role: "MID",
    baseOvr: 83,
    nationCode: "FRA",
    nationName: "Francia",
    flagColors: ["#1D4ED8", "#FFFFFF", "#DC2626"],
    league: "La Liga",
    stats: { pac: 83, sho: 70, pas: 83, dri: 85, def: 80, phy: 81 },
    weakFoot: 3,
    skillMoves: 4,
    trait: "Presión alta",
    portrait: "playmaker",
    kitTint: "hue-rotate(140deg)",
    marketPrice: 27000,
    preferredFoot: "IZQ",
  },
  {
    id: "g_odegaard",
    name: "Martin Ødegaard",
    shortName: "ØDEGAARD",
    title: "Zurda de Seda",
    tier: "GOLD",
    position: "MCO",
    role: "MID",
    baseOvr: 85,
    nationCode: "NOR",
    nationName: "Noruega",
    flagColors: ["#DC2626", "#FFFFFF", "#1D4ED8"],
    league: "Premier",
    stats: { pac: 78, sho: 81, pas: 88, dri: 88, def: 65, phy: 68 },
    weakFoot: 3,
    skillMoves: 4,
    trait: "Pase quirúrgico",
    portrait: "playmaker",
    kitTint: "hue-rotate(24deg)",
    marketPrice: 35000,
    preferredFoot: "IZQ",
  },
  {
    id: "g_saka",
    name: "Bukayo Saka",
    shortName: "SAKA",
    title: "Estrella Gunner",
    tier: "GOLD",
    position: "ED",
    role: "ATT",
    baseOvr: 85,
    nationCode: "ING",
    nationName: "Inglaterra",
    flagColors: ["#FFFFFF", "#DC2626", "#FFFFFF"],
    league: "Premier",
    stats: { pac: 87, sho: 82, pas: 83, dri: 88, def: 60, phy: 72 },
    weakFoot: 4,
    skillMoves: 4,
    trait: "Tiro con rosca",
    portrait: "playmaker",
    kitTint: "hue-rotate(-26deg)",
    marketPrice: 36000,
    preferredFoot: "IZQ",
  },
  {
    id: "g_diaz",
    name: "Luis Díaz",
    shortName: "LUIS DÍAZ",
    title: "Flecha Cafetera",
    tier: "GOLD",
    position: "EI",
    role: "ATT",
    baseOvr: 84,
    nationCode: "COL",
    nationName: "Colombia",
    flagColors: ["#FACC15", "#1D4ED8", "#DC2626"],
    league: "Premier",
    stats: { pac: 92, sho: 82, pas: 80, dri: 88, def: 50, phy: 76 },
    weakFoot: 4,
    skillMoves: 4,
    trait: "Velocista",
    portrait: "playmaker",
    kitTint: "hue-rotate(-40deg)",
    marketPrice: 30000,
    preferredFoot: "DER",
  },
  {
    id: "g_alvarez",
    name: "Julián Álvarez",
    shortName: "J. ÁLVAREZ",
    title: "La Araña",
    tier: "GOLD",
    position: "DC",
    role: "ATT",
    baseOvr: 84,
    nationCode: "ARG",
    nationName: "Argentina",
    flagColors: ["#38BDF8", "#FFFFFF", "#38BDF8"],
    league: "La Liga",
    stats: { pac: 88, sho: 87, pas: 82, dri: 86, def: 60, phy: 80 },
    weakFoot: 4,
    skillMoves: 4,
    trait: "Presión alta",
    portrait: "striker",
    kitTint: "hue-rotate(10deg)",
    marketPrice: 32000,
    preferredFoot: "DER",
  },
  {
    id: "g_darwin",
    name: "Darwin Núñez",
    shortName: "DARWIN",
    title: "Fuerza Celeste",
    tier: "GOLD",
    position: "DC",
    role: "ATT",
    baseOvr: 82,
    nationCode: "URU",
    nationName: "Uruguay",
    flagColors: ["#38BDF8", "#FFFFFF", "#FACC15"],
    league: "Premier",
    stats: { pac: 90, sho: 81, pas: 70, dri: 79, def: 46, phy: 85 },
    weakFoot: 3,
    skillMoves: 3,
    trait: "Cazagoles",
    portrait: "striker",
    kitTint: "hue-rotate(-12deg)",
    marketPrice: 24000,
    preferredFoot: "DER",
  },
];

// Combine 20 featured legends + 15,000 deterministic cards = 15,020 total unique cards!
export const CARD_CATALOG: CardDefinition[] = [...FEATURED_CARDS, ...generateMassiveCatalog()];

export const CARD_MAP = new Map<string, CardDefinition>(CARD_CATALOG.map((c) => [c.id, c]));

// Bucket cards by tier once for ultra-fast O(1) pack rolling across 15,020 cards!
const CARDS_BY_TIER: Record<CardTier, CardDefinition[]> = {
  OMEGA: [],
  ETERNAL: [],
  TOTS: [],
  UTOTY: [],
  SUPREME: [],
  CENTURION: [],
  ICON: [],
  TOTY: [],
  CHAMPIONS: [],
  HERO: [],
  FUTURE: [],
  GOLD: [],
};
for (const c of CARD_CATALOG) {
  CARDS_BY_TIER[c.tier].push(c);
}

export const PACK_CATALOG: PackDefinition[] = [
  {
    id: "pack_starter",
    name: "Sobre Progreso",
    subtitle: "3 cartas · Oro Élite+ garantizado",
    currency: "coins",
    cost: 12000,
    cardCount: 3,
    guaranteedMinOvr: 84,
    accentColor: "#D9A441",
    secondaryColor: "#10B981",
    odds: {
      GOLD: 44, FUTURE: 24, HERO: 14, CHAMPIONS: 8, TOTY: 4, ICON: 2.5,
      CENTURION: 1.5, SUPREME: 0.9, UTOTY: 0.5, TOTS: 0.35, ETERNAL: 0.2, OMEGA: 0.05,
    },
  },
  {
    id: "pack_champions",
    name: "Sobre Champions",
    subtitle: "4 cartas · Champions+ garantizada",
    currency: "coins",
    cost: 35000,
    cardCount: 4,
    guaranteedMinOvr: 92,
    accentColor: "#A78BFA",
    secondaryColor: "#38BDF8",
    odds: {
      GOLD: 10, FUTURE: 16, HERO: 18, CHAMPIONS: 22, TOTY: 13, ICON: 8,
      CENTURION: 5, SUPREME: 3.5, UTOTY: 2, TOTS: 1.4, ETERNAL: 0.8, OMEGA: 0.3,
    },
  },
  {
    id: "pack_toty",
    name: "Sobre TOTS 110+",
    subtitle: "4 cartas · TOTS o superior asegurada",
    currency: "gems",
    cost: 220,
    cardCount: 4,
    guaranteedMinOvr: 109,
    accentColor: "#FACC15",
    secondaryColor: "#38BDF8",
    odds: {
      GOLD: 0, FUTURE: 0, HERO: 4, CHAMPIONS: 8, TOTY: 12, ICON: 14,
      CENTURION: 14, SUPREME: 12, UTOTY: 11, TOTS: 14, ETERNAL: 7, OMEGA: 4,
    },
  },
  {
    id: "pack_omega",
    name: "Cofre Omega 120",
    subtitle: "5 cartas · Eterno / Omega 115–120 asegurada",
    currency: "gems",
    cost: 480,
    cardCount: 5,
    guaranteedMinOvr: 115,
    accentColor: "#FDE047",
    secondaryColor: "#F43F5E",
    odds: {
      GOLD: 0, FUTURE: 0, HERO: 0, CHAMPIONS: 0, TOTY: 4, ICON: 6,
      CENTURION: 10, SUPREME: 12, UTOTY: 14, TOTS: 18, ETERNAL: 20, OMEGA: 16,
    },
  },
];

export function getCardById(cardId: string): CardDefinition {
  return CARD_MAP.get(cardId) ?? CARD_CATALOG[0];
}

export function getEffectiveOvr(owned: OwnedCard): number {
  const card = getCardById(owned.cardId);
  return Math.min(MAX_GRL, card.baseOvr + owned.rank * 1 + Math.floor(owned.level / 4));
}

export function getEffectiveStats(owned: OwnedCard): PlayerStats {
  const card = getCardById(owned.cardId);
  const boost = owned.rank * 2 + Math.floor(owned.level / 2);
  return {
    pac: Math.min(145, card.stats.pac + boost),
    sho: Math.min(145, card.stats.sho + boost),
    pas: Math.min(145, card.stats.pas + boost),
    dri: Math.min(145, card.stats.dri + boost),
    def: Math.min(145, card.stats.def + boost),
    phy: Math.min(145, card.stats.phy + boost),
  };
}

export function getTrainingCost(owned: OwnedCard): { coins: number; tp: number } {
  const next = owned.level + 1;
  return {
    coins: 2500 + next * 1400,
    tp: 20 + next * 12,
  };
}

export function getRankUpCost(owned: OwnedCard): { coins: number; tp: number } {
  const next = owned.rank + 1;
  return {
    coins: 15000 + next * 18000,
    tp: 80 + next * 65,
  };
}

export function computeTeamChemistry(starters: OwnedCard[]): number {
  if (starters.length === 0) return 0;
  let links = 0;
  for (let i = 0; i < starters.length; i++) {
    for (let j = i + 1; j < starters.length; j++) {
      const a = getCardById(starters[i].cardId);
      const b = getCardById(starters[j].cardId);
      if (a.nationCode === b.nationCode) links += 6;
      if (a.league === b.league) links += 5;
      if (a.tier === b.tier) links += 3;
    }
  }
  return Math.min(100, Math.round(42 + links * 1.15));
}

export function computeTeamOvr(starters: OwnedCard[]): number {
  if (starters.length === 0) return 0;
  const total = starters.reduce((sum, s) => sum + getEffectiveOvr(s), 0);
  return Math.min(MAX_GRL, Math.round(total / starters.length));
}

export function rollPack(pack: PackDefinition): CardDefinition[] {
  const tiers = Object.keys(pack.odds) as CardTier[];
  const pickByTier = (tier: CardTier): CardDefinition => {
    const pool = CARDS_BY_TIER[tier];
    return pool[Math.floor(Math.random() * pool.length)] ?? CARD_CATALOG[0];
  };

  const results: CardDefinition[] = [];
  const totalWeight = tiers.reduce((s, t) => s + pack.odds[t], 0);

  for (let i = 0; i < pack.cardCount; i++) {
    let r = Math.random() * totalWeight;
    let chosen: CardTier = "GOLD";
    for (const tier of tiers) {
      r -= pack.odds[tier];
      if (r <= 0) {
        chosen = tier;
        break;
      }
    }
    results.push(pickByTier(chosen));
  }

  // Guarantee minimum OVR on last card (dramatic walkout card!)
  const highestOvr = Math.max(...results.map((c) => c.baseOvr));
  if (highestOvr < pack.guaranteedMinOvr) {
    const eligibleTiers = TIER_ORDER_LIST.filter((t) => {
      const sample = CARDS_BY_TIER[t][0];
      return sample && CARDS_BY_TIER[t].some((c) => c.baseOvr >= pack.guaranteedMinOvr);
    });
    const pickTier = eligibleTiers[Math.floor(Math.random() * eligibleTiers.length)] ?? "OMEGA";
    const eligibleCards = CARDS_BY_TIER[pickTier].filter((c) => c.baseOvr >= pack.guaranteedMinOvr);
    if (eligibleCards.length > 0) {
      results[results.length - 1] = eligibleCards[Math.floor(Math.random() * eligibleCards.length)];
    }
  }

  results.sort((a, b) => a.baseOvr - b.baseOvr);
  return results;
}

export function getTierOrder(tier: CardTier): number {
  const idx = TIER_ORDER_LIST.indexOf(tier);
  return idx === -1 ? 0 : TIER_ORDER_LIST.length - idx;
}

export const OPPONENT_CLUBS = [
  { name: "Atlético Boreal", code: "ATB", primary: "#DC2626", secondary: "#FFFFFF", baseOvr: 88 },
  { name: "Deportivo Celta Norte", code: "DCN", primary: "#2563EB", secondary: "#FACC15", baseOvr: 93 },
  { name: "Real Corona", code: "RCR", primary: "#E5E7EB", secondary: "#1E293B", baseOvr: 98 },
  { name: "Inter Meridian", code: "IMD", primary: "#0284C7", secondary: "#0F172A", baseOvr: 104 },
  { name: "FC Invictos", code: "INV", primary: "#7C3AED", secondary: "#F5C542", baseOvr: 110 },
  { name: "Galácticos XI", code: "GLX", primary: "#111827", secondary: "#F5C542", baseOvr: 117 },
];

export const NATIONAL_TEAMS = [
  { name: "Selección España", code: "ESP", primary: "#DC2626", secondary: "#FACC15", baseOvr: 102 },
  { name: "Selección Brasil", code: "BRA", primary: "#FACC15", secondary: "#16A34A", baseOvr: 107 },
  { name: "Selección Francia", code: "FRA", primary: "#1D4ED8", secondary: "#FFFFFF", baseOvr: 112 },
  { name: "Selección Argentina", code: "ARG", primary: "#38BDF8", secondary: "#FFFFFF", baseOvr: 117 },
];
