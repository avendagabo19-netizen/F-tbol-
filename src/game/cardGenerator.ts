import { CardDefinition, CardTier, PositionCode, RoleGroup } from "./types";

// Deterministic Mulberry32 PRNG so all 15,000 generated cards stay identical across reloads
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface RealPlayerTemplate {
  name: string;
  shortName: string;
  pos: PositionCode;
  role: RoleGroup;
  portrait: CardDefinition["portrait"];
  nationCode: string;
  nationName: string;
  flagColors: [string, string, string];
  league: string;
  foot: "IZQ" | "DER" | "AMB";
  legend?: boolean;
}

const F: Record<string, [string, string, string]> = {
  ARG: ["#38BDF8", "#FFFFFF", "#38BDF8"],
  BRA: ["#16A34A", "#FACC15", "#1D4ED8"],
  ESP: ["#DC2626", "#FACC15", "#DC2626"],
  FRA: ["#1D4ED8", "#FFFFFF", "#DC2626"],
  POR: ["#15803D", "#DC2626", "#FACC15"],
  ING: ["#FFFFFF", "#DC2626", "#FFFFFF"],
  ALE: ["#111827", "#DC2626", "#FACC15"],
  ITA: ["#16A34A", "#FFFFFF", "#DC2626"],
  PBA: ["#EA580C", "#FFFFFF", "#1D4ED8"],
  URU: ["#38BDF8", "#FFFFFF", "#FACC15"],
  COL: ["#FACC15", "#1D4ED8", "#DC2626"],
  MEX: ["#15803D", "#FFFFFF", "#DC2626"],
  BEL: ["#111827", "#FACC15", "#DC2626"],
  NOR: ["#DC2626", "#FFFFFF", "#1D4ED8"],
  CRO: ["#DC2626", "#FFFFFF", "#1D4ED8"],
  POL: ["#FFFFFF", "#DC2626", "#FFFFFF"],
  EGI: ["#DC2626", "#FFFFFF", "#111827"],
  MAR: ["#DC2626", "#15803D", "#DC2626"],
  COR: ["#FFFFFF", "#DC2626", "#1D4ED8"],
  GEO: ["#FFFFFF", "#DC2626", "#FFFFFF"],
  NIG: ["#15803D", "#FFFFFF", "#15803D"],
  SEN: ["#15803D", "#FACC15", "#DC2626"],
  SUE: ["#2563EB", "#FACC15", "#2563EB"],
  RUS: ["#FFFFFF", "#1D4ED8", "#DC2626"],
  HUN: ["#DC2626", "#FFFFFF", "#15803D"],
  CHE: ["#DC2626", "#FFFFFF", "#DC2626"],
  ESC: ["#1D4ED8", "#FFFFFF", "#1D4ED8"],
  SVN: ["#FFFFFF", "#1D4ED8", "#DC2626"],
  CAM: ["#15803D", "#DC2626", "#FACC15"],
  CHI: ["#DC2626", "#FFFFFF", "#1D4ED8"],
  CAN: ["#DC2626", "#FFFFFF", "#DC2626"],
  EEU: ["#1D4ED8", "#FFFFFF", "#DC2626"],
  JPN: ["#FFFFFF", "#DC2626", "#FFFFFF"],
  DIN: ["#DC2626", "#FFFFFF", "#DC2626"],
  AUT: ["#DC2626", "#FFFFFF", "#DC2626"],
  TUR: ["#DC2626", "#FFFFFF", "#DC2626"],
};

const REAL_PLAYERS: RealPlayerTemplate[] = [
  // ── Leyendas Eternas ──
  { name: "Lionel Messi", shortName: "MESSI", pos: "ED", role: "ATT", portrait: "striker", nationCode: "ARG", nationName: "Argentina", flagColors: F.ARG, league: "Leyendas", foot: "IZQ", legend: true },
  { name: "Cristiano Ronaldo", shortName: "C. RONALDO", pos: "DC", role: "ATT", portrait: "striker", nationCode: "POR", nationName: "Portugal", flagColors: F.POR, league: "Leyendas", foot: "AMB", legend: true },
  { name: "Pelé", shortName: "PELÉ", pos: "MCO", role: "ATT", portrait: "striker", nationCode: "BRA", nationName: "Brasil", flagColors: F.BRA, league: "Leyendas", foot: "AMB", legend: true },
  { name: "Diego Maradona", shortName: "MARADONA", pos: "MCO", role: "MID", portrait: "playmaker", nationCode: "ARG", nationName: "Argentina", flagColors: F.ARG, league: "Leyendas", foot: "IZQ", legend: true },
  { name: "Ronaldinho", shortName: "RONALDINHO", pos: "EI", role: "ATT", portrait: "playmaker", nationCode: "BRA", nationName: "Brasil", flagColors: F.BRA, league: "Leyendas", foot: "DER", legend: true },
  { name: "Ronaldo Nazário", shortName: "RONALDO R9", pos: "DC", role: "ATT", portrait: "striker", nationCode: "BRA", nationName: "Brasil", flagColors: F.BRA, league: "Leyendas", foot: "AMB", legend: true },
  { name: "Zinedine Zidane", shortName: "ZIDANE", pos: "MCO", role: "MID", portrait: "playmaker", nationCode: "FRA", nationName: "Francia", flagColors: F.FRA, league: "Leyendas", foot: "AMB", legend: true },
  { name: "Johan Cruyff", shortName: "CRUYFF", pos: "DC", role: "ATT", portrait: "playmaker", nationCode: "PBA", nationName: "Países Bajos", flagColors: F.PBA, league: "Leyendas", foot: "AMB", legend: true },
  { name: "Franz Beckenbauer", shortName: "BECKENBAUER", pos: "DFC", role: "DEF", portrait: "defender", nationCode: "ALE", nationName: "Alemania", flagColors: F.ALE, league: "Leyendas", foot: "DER", legend: true },
  { name: "Paolo Maldini", shortName: "MALDINI", pos: "DFC", role: "DEF", portrait: "defender", nationCode: "ITA", nationName: "Italia", flagColors: F.ITA, league: "Leyendas", foot: "AMB", legend: true },
  { name: "Lev Yashin", shortName: "YASHIN", pos: "POR", role: "GK", portrait: "keeper", nationCode: "RUS", nationName: "Rusia", flagColors: F.RUS, league: "Leyendas", foot: "DER", legend: true },
  { name: "Xavi Hernández", shortName: "XAVI", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "ESP", nationName: "España", flagColors: F.ESP, league: "Leyendas", foot: "DER", legend: true },
  { name: "Andrés Iniesta", shortName: "INIESTA", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "ESP", nationName: "España", flagColors: F.ESP, league: "Leyendas", foot: "DER", legend: true },
  { name: "Thierry Henry", shortName: "HENRY", pos: "DC", role: "ATT", portrait: "striker", nationCode: "FRA", nationName: "Francia", flagColors: F.FRA, league: "Leyendas", foot: "DER", legend: true },
  { name: "Marco van Basten", shortName: "VAN BASTEN", pos: "DC", role: "ATT", portrait: "striker", nationCode: "PBA", nationName: "Países Bajos", flagColors: F.PBA, league: "Leyendas", foot: "DER", legend: true },
  { name: "Roberto Carlos", shortName: "R. CARLOS", pos: "LI", role: "DEF", portrait: "defender", nationCode: "BRA", nationName: "Brasil", flagColors: F.BRA, league: "Leyendas", foot: "IZQ", legend: true },
  { name: "Cafú", shortName: "CAFÚ", pos: "LD", role: "DEF", portrait: "defender", nationCode: "BRA", nationName: "Brasil", flagColors: F.BRA, league: "Leyendas", foot: "DER", legend: true },
  { name: "Kaká", shortName: "KAKÁ", pos: "MCO", role: "MID", portrait: "playmaker", nationCode: "BRA", nationName: "Brasil", flagColors: F.BRA, league: "Leyendas", foot: "DER", legend: true },
  { name: "Gianluigi Buffon", shortName: "BUFFON", pos: "POR", role: "GK", portrait: "keeper", nationCode: "ITA", nationName: "Italia", flagColors: F.ITA, league: "Leyendas", foot: "DER", legend: true },
  { name: "Iker Casillas", shortName: "CASILLAS", pos: "POR", role: "GK", portrait: "keeper", nationCode: "ESP", nationName: "España", flagColors: F.ESP, league: "Leyendas", foot: "IZQ", legend: true },
  { name: "Andrea Pirlo", shortName: "PIRLO", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "ITA", nationName: "Italia", flagColors: F.ITA, league: "Leyendas", foot: "DER", legend: true },
  { name: "Alessandro Del Piero", shortName: "DEL PIERO", pos: "DC", role: "ATT", portrait: "striker", nationCode: "ITA", nationName: "Italia", flagColors: F.ITA, league: "Leyendas", foot: "DER", legend: true },
  { name: "Roberto Baggio", shortName: "BAGGIO", pos: "MCO", role: "ATT", portrait: "playmaker", nationCode: "ITA", nationName: "Italia", flagColors: F.ITA, league: "Leyendas", foot: "DER", legend: true },
  { name: "Franco Baresi", shortName: "BARESI", pos: "DFC", role: "DEF", portrait: "defender", nationCode: "ITA", nationName: "Italia", flagColors: F.ITA, league: "Leyendas", foot: "DER", legend: true },
  { name: "Alessandro Nesta", shortName: "NESTA", pos: "DFC", role: "DEF", portrait: "defender", nationCode: "ITA", nationName: "Italia", flagColors: F.ITA, league: "Leyendas", foot: "DER", legend: true },
  { name: "Carles Puyol", shortName: "PUYOL", pos: "DFC", role: "DEF", portrait: "defender", nationCode: "ESP", nationName: "España", flagColors: F.ESP, league: "Leyendas", foot: "DER", legend: true },
  { name: "Sergio Ramos", shortName: "RAMOS", pos: "DFC", role: "DEF", portrait: "defender", nationCode: "ESP", nationName: "España", flagColors: F.ESP, league: "Leyendas", foot: "DER", legend: true },
  { name: "Raúl González", shortName: "RAÚL", pos: "DC", role: "ATT", portrait: "striker", nationCode: "ESP", nationName: "España", flagColors: F.ESP, league: "Leyendas", foot: "IZQ", legend: true },
  { name: "David Villa", shortName: "VILLA", pos: "DC", role: "ATT", portrait: "striker", nationCode: "ESP", nationName: "España", flagColors: F.ESP, league: "Leyendas", foot: "AMB", legend: true },
  { name: "Ferenc Puskás", shortName: "PUSKÁS", pos: "DC", role: "ATT", portrait: "striker", nationCode: "HUN", nationName: "Hungría", flagColors: F.HUN, league: "Leyendas", foot: "IZQ", legend: true },
  { name: "Lothar Matthäus", shortName: "MATTHÄUS", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "ALE", nationName: "Alemania", flagColors: F.ALE, league: "Leyendas", foot: "DER", legend: true },
  { name: "Gerd Müller", shortName: "G. MÜLLER", pos: "DC", role: "ATT", portrait: "striker", nationCode: "ALE", nationName: "Alemania", flagColors: F.ALE, league: "Leyendas", foot: "DER", legend: true },
  { name: "Eusébio", shortName: "EUSÉBIO", pos: "DC", role: "ATT", portrait: "striker", nationCode: "POR", nationName: "Portugal", flagColors: F.POR, league: "Leyendas", foot: "DER", legend: true },
  { name: "Luís Figo", shortName: "FIGO", pos: "ED", role: "ATT", portrait: "playmaker", nationCode: "POR", nationName: "Portugal", flagColors: F.POR, league: "Leyendas", foot: "DER", legend: true },
  { name: "Ruud Gullit", shortName: "GULLIT", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "PBA", nationName: "Países Bajos", flagColors: F.PBA, league: "Leyendas", foot: "AMB", legend: true },
  { name: "Dennis Bergkamp", shortName: "BERGKAMP", pos: "MCO", role: "ATT", portrait: "playmaker", nationCode: "PBA", nationName: "Países Bajos", flagColors: F.PBA, league: "Leyendas", foot: "DER", legend: true },
  { name: "Wayne Rooney", shortName: "ROONEY", pos: "DC", role: "ATT", portrait: "striker", nationCode: "ING", nationName: "Inglaterra", flagColors: F.ING, league: "Leyendas", foot: "DER", legend: true },
  { name: "Steven Gerrard", shortName: "GERRARD", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "ING", nationName: "Inglaterra", flagColors: F.ING, league: "Leyendas", foot: "DER", legend: true },
  { name: "Frank Lampard", shortName: "LAMPARD", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "ING", nationName: "Inglaterra", flagColors: F.ING, league: "Leyendas", foot: "DER", legend: true },
  { name: "David Beckham", shortName: "BECKHAM", pos: "ED", role: "MID", portrait: "playmaker", nationCode: "ING", nationName: "Inglaterra", flagColors: F.ING, league: "Leyendas", foot: "DER", legend: true },
  { name: "Didier Drogba", shortName: "DROGBA", pos: "DC", role: "ATT", portrait: "striker", nationCode: "FRA", nationName: "Costa de Marfil", flagColors: ["#EA580C", "#FFFFFF", "#16A34A"], league: "Leyendas", foot: "DER", legend: true },
  { name: "Samuel Eto'o", shortName: "ETO'O", pos: "DC", role: "ATT", portrait: "striker", nationCode: "CAM", nationName: "Camerún", flagColors: F.CAM, league: "Leyendas", foot: "DER", legend: true },
  { name: "Zlatan Ibrahimović", shortName: "IBRAHIMOVIĆ", pos: "DC", role: "ATT", portrait: "striker", nationCode: "SUE", nationName: "Suecia", flagColors: F.SUE, league: "Leyendas", foot: "AMB", legend: true },
  { name: "Gabriel Batistuta", shortName: "BATISTUTA", pos: "DC", role: "ATT", portrait: "striker", nationCode: "ARG", nationName: "Argentina", flagColors: F.ARG, league: "Leyendas", foot: "DER", legend: true },
  { name: "Javier Zanetti", shortName: "ZANETTI", pos: "LD", role: "DEF", portrait: "defender", nationCode: "ARG", nationName: "Argentina", flagColors: F.ARG, league: "Leyendas", foot: "DER", legend: true },
  { name: "Juan Román Riquelme", shortName: "RIQUELME", pos: "MCO", role: "MID", portrait: "playmaker", nationCode: "ARG", nationName: "Argentina", flagColors: F.ARG, league: "Leyendas", foot: "DER", legend: true },
  { name: "Rivaldo", shortName: "RIVALDO", pos: "MCO", role: "ATT", portrait: "playmaker", nationCode: "BRA", nationName: "Brasil", flagColors: F.BRA, league: "Leyendas", foot: "IZQ", legend: true },
  { name: "Romário", shortName: "ROMÁRIO", pos: "DC", role: "ATT", portrait: "striker", nationCode: "BRA", nationName: "Brasil", flagColors: F.BRA, league: "Leyendas", foot: "DER", legend: true },
  { name: "Rafael Márquez", shortName: "MÁRQUEZ", pos: "DFC", role: "DEF", portrait: "defender", nationCode: "MEX", nationName: "México", flagColors: F.MEX, league: "Leyendas", foot: "DER", legend: true },
  { name: "Hugo Sánchez", shortName: "H. SÁNCHEZ", pos: "DC", role: "ATT", portrait: "striker", nationCode: "MEX", nationName: "México", flagColors: F.MEX, league: "Leyendas", foot: "IZQ", legend: true },
  { name: "Carlos Valderrama", shortName: "VALDERRAMA", pos: "MCO", role: "MID", portrait: "playmaker", nationCode: "COL", nationName: "Colombia", flagColors: F.COL, league: "Leyendas", foot: "DER", legend: true },
  { name: "Diego Forlán", shortName: "FORLÁN", pos: "DC", role: "ATT", portrait: "striker", nationCode: "URU", nationName: "Uruguay", flagColors: F.URU, league: "Leyendas", foot: "AMB", legend: true },
  { name: "Luis Suárez", shortName: "SUÁREZ", pos: "DC", role: "ATT", portrait: "striker", nationCode: "URU", nationName: "Uruguay", flagColors: F.URU, league: "Leyendas", foot: "DER", legend: true },
  { name: "Toni Kroos", shortName: "KROOS", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "ALE", nationName: "Alemania", flagColors: F.ALE, league: "La Liga", foot: "DER", legend: true },
  { name: "Gareth Bale", shortName: "BALE", pos: "ED", role: "ATT", portrait: "striker", nationCode: "ING", nationName: "Gales", flagColors: ["#DC2626", "#FFFFFF", "#15803D"], league: "Leyendas", foot: "IZQ", legend: true },
  { name: "Karim Benzema", shortName: "BENZEMA", pos: "DC", role: "ATT", portrait: "striker", nationCode: "FRA", nationName: "Francia", flagColors: F.FRA, league: "Leyendas", foot: "DER", legend: true },
  { name: "Sergio Agüero", shortName: "AGÜERO", pos: "DC", role: "ATT", portrait: "striker", nationCode: "ARG", nationName: "Argentina", flagColors: F.ARG, league: "Premier", foot: "DER", legend: true },
  { name: "Marcelo", shortName: "MARCELO", pos: "LI", role: "DEF", portrait: "defender", nationCode: "BRA", nationName: "Brasil", flagColors: F.BRA, league: "La Liga", foot: "IZQ", legend: true },
  { name: "Neymar Jr.", shortName: "NEYMAR JR", pos: "EI", role: "ATT", portrait: "playmaker", nationCode: "BRA", nationName: "Brasil", flagColors: F.BRA, league: "Ligue 1", foot: "DER", legend: true },
  { name: "Oliver Kahn", shortName: "KAHN", pos: "POR", role: "GK", portrait: "keeper", nationCode: "ALE", nationName: "Alemania", flagColors: F.ALE, league: "Bundesliga", foot: "DER", legend: true },
  { name: "Edwin van der Sar", shortName: "VAN DER SAR", pos: "POR", role: "GK", portrait: "keeper", nationCode: "PBA", nationName: "Países Bajos", flagColors: F.PBA, league: "Premier", foot: "DER", legend: true },
  { name: "Peter Schmeichel", shortName: "SCHMEICHEL", pos: "POR", role: "GK", portrait: "keeper", nationCode: "DIN", nationName: "Dinamarca", flagColors: F.DIN, league: "Premier", foot: "DER", legend: true },

  // ── Estrellas Actuales ──
  { name: "Kylian Mbappé", shortName: "MBAPPÉ", pos: "DC", role: "ATT", portrait: "striker", nationCode: "FRA", nationName: "Francia", flagColors: F.FRA, league: "La Liga", foot: "DER" },
  { name: "Erling Haaland", shortName: "HAALAND", pos: "DC", role: "ATT", portrait: "striker", nationCode: "NOR", nationName: "Noruega", flagColors: F.NOR, league: "Premier", foot: "IZQ" },
  { name: "Vinícius Jr.", shortName: "VINÍCIUS JR", pos: "EI", role: "ATT", portrait: "playmaker", nationCode: "BRA", nationName: "Brasil", flagColors: F.BRA, league: "La Liga", foot: "DER" },
  { name: "Jude Bellingham", shortName: "BELLINGHAM", pos: "MCO", role: "MID", portrait: "playmaker", nationCode: "ING", nationName: "Inglaterra", flagColors: F.ING, league: "La Liga", foot: "DER" },
  { name: "Lamine Yamal", shortName: "LAMINE YAMAL", pos: "ED", role: "ATT", portrait: "playmaker", nationCode: "ESP", nationName: "España", flagColors: F.ESP, league: "La Liga", foot: "IZQ" },
  { name: "Rodri", shortName: "RODRI", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "ESP", nationName: "España", flagColors: F.ESP, league: "Premier", foot: "DER" },
  { name: "Pedri", shortName: "PEDRI", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "ESP", nationName: "España", flagColors: F.ESP, league: "La Liga", foot: "DER" },
  { name: "Gavi", shortName: "GAVI", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "ESP", nationName: "España", flagColors: F.ESP, league: "La Liga", foot: "DER" },
  { name: "Dani Olmo", shortName: "DANI OLMO", pos: "MCO", role: "MID", portrait: "playmaker", nationCode: "ESP", nationName: "España", flagColors: F.ESP, league: "La Liga", foot: "DER" },
  { name: "Nico Williams", shortName: "N. WILLIAMS", pos: "EI", role: "ATT", portrait: "striker", nationCode: "ESP", nationName: "España", flagColors: F.ESP, league: "La Liga", foot: "DER" },
  { name: "Dani Carvajal", shortName: "CARVAJAL", pos: "LD", role: "DEF", portrait: "defender", nationCode: "ESP", nationName: "España", flagColors: F.ESP, league: "La Liga", foot: "DER" },
  { name: "Harry Kane", shortName: "KANE", pos: "DC", role: "ATT", portrait: "striker", nationCode: "ING", nationName: "Inglaterra", flagColors: F.ING, league: "Bundesliga", foot: "DER" },
  { name: "Kevin De Bruyne", shortName: "DE BRUYNE", pos: "MCO", role: "MID", portrait: "playmaker", nationCode: "BEL", nationName: "Bélgica", flagColors: F.BEL, league: "Premier", foot: "AMB" },
  { name: "Mohamed Salah", shortName: "SALAH", pos: "ED", role: "ATT", portrait: "striker", nationCode: "EGI", nationName: "Egipto", flagColors: F.EGI, league: "Premier", foot: "IZQ" },
  { name: "Virgil van Dijk", shortName: "VAN DIJK", pos: "DFC", role: "DEF", portrait: "defender", nationCode: "PBA", nationName: "Países Bajos", flagColors: F.PBA, league: "Premier", foot: "DER" },
  { name: "Bukayo Saka", shortName: "SAKA", pos: "ED", role: "ATT", portrait: "playmaker", nationCode: "ING", nationName: "Inglaterra", flagColors: F.ING, league: "Premier", foot: "IZQ" },
  { name: "Phil Foden", shortName: "FODEN", pos: "MCO", role: "MID", portrait: "playmaker", nationCode: "ING", nationName: "Inglaterra", flagColors: F.ING, league: "Premier", foot: "IZQ" },
  { name: "Cole Palmer", shortName: "PALMER", pos: "MCO", role: "MID", portrait: "playmaker", nationCode: "ING", nationName: "Inglaterra", flagColors: F.ING, league: "Premier", foot: "IZQ" },
  { name: "Declan Rice", shortName: "RICE", pos: "MC", role: "MID", portrait: "defender", nationCode: "ING", nationName: "Inglaterra", flagColors: F.ING, league: "Premier", foot: "DER" },
  { name: "Trent Alexander-Arnold", shortName: "ALEXANDER-ARNOLD", pos: "LD", role: "DEF", portrait: "playmaker", nationCode: "ING", nationName: "Inglaterra", flagColors: F.ING, league: "Premier", foot: "DER" },
  { name: "Martin Ødegaard", shortName: "ØDEGAARD", pos: "MCO", role: "MID", portrait: "playmaker", nationCode: "NOR", nationName: "Noruega", flagColors: F.NOR, league: "Premier", foot: "IZQ" },
  { name: "Robert Lewandowski", shortName: "LEWANDOWSKI", pos: "DC", role: "ATT", portrait: "striker", nationCode: "POL", nationName: "Polonia", flagColors: F.POL, league: "La Liga", foot: "DER" },
  { name: "Luka Modrić", shortName: "MODRIĆ", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "CRO", nationName: "Croacia", flagColors: F.CRO, league: "La Liga", foot: "DER" },
  { name: "Federico Valverde", shortName: "VALVERDE", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "URU", nationName: "Uruguay", flagColors: F.URU, league: "La Liga", foot: "DER" },
  { name: "Rodrygo", shortName: "RODRYGO", pos: "ED", role: "ATT", portrait: "striker", nationCode: "BRA", nationName: "Brasil", flagColors: F.BRA, league: "La Liga", foot: "DER" },
  { name: "Raphinha", shortName: "RAPHINHA", pos: "ED", role: "ATT", portrait: "playmaker", nationCode: "BRA", nationName: "Brasil", flagColors: F.BRA, league: "La Liga", foot: "IZQ" },
  { name: "Thibaut Courtois", shortName: "COURTOIS", pos: "POR", role: "GK", portrait: "keeper", nationCode: "BEL", nationName: "Bélgica", flagColors: F.BEL, league: "La Liga", foot: "IZQ" },
  { name: "Marc-André ter Stegen", shortName: "TER STEGEN", pos: "POR", role: "GK", portrait: "keeper", nationCode: "ALE", nationName: "Alemania", flagColors: F.ALE, league: "La Liga", foot: "DER" },
  { name: "Jan Oblak", shortName: "OBLAK", pos: "POR", role: "GK", portrait: "keeper", nationCode: "SVN", nationName: "Eslovenia", flagColors: F.SVN, league: "La Liga", foot: "DER" },
  { name: "Alisson Becker", shortName: "ALISSON", pos: "POR", role: "GK", portrait: "keeper", nationCode: "BRA", nationName: "Brasil", flagColors: F.BRA, league: "Premier", foot: "DER" },
  { name: "Ederson", shortName: "EDERSON", pos: "POR", role: "GK", portrait: "keeper", nationCode: "BRA", nationName: "Brasil", flagColors: F.BRA, league: "Premier", foot: "IZQ" },
  { name: "Emiliano Martínez", shortName: "DIBU MARTÍNEZ", pos: "POR", role: "GK", portrait: "keeper", nationCode: "ARG", nationName: "Argentina", flagColors: F.ARG, league: "Premier", foot: "DER" },
  { name: "Gianluigi Donnarumma", shortName: "DONNARUMMA", pos: "POR", role: "GK", portrait: "keeper", nationCode: "ITA", nationName: "Italia", flagColors: F.ITA, league: "Ligue 1", foot: "DER" },
  { name: "Mike Maignan", shortName: "MAIGNAN", pos: "POR", role: "GK", portrait: "keeper", nationCode: "FRA", nationName: "Francia", flagColors: F.FRA, league: "Serie A", foot: "DER" },
  { name: "Lautaro Martínez", shortName: "LAUTARO", pos: "DC", role: "ATT", portrait: "striker", nationCode: "ARG", nationName: "Argentina", flagColors: F.ARG, league: "Serie A", foot: "DER" },
  { name: "Julián Álvarez", shortName: "J. ÁLVAREZ", pos: "DC", role: "ATT", portrait: "striker", nationCode: "ARG", nationName: "Argentina", flagColors: F.ARG, league: "La Liga", foot: "DER" },
  { name: "Alexis Mac Allister", shortName: "MAC ALLISTER", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "ARG", nationName: "Argentina", flagColors: F.ARG, league: "Premier", foot: "DER" },
  { name: "Enzo Fernández", shortName: "ENZO F.", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "ARG", nationName: "Argentina", flagColors: F.ARG, league: "Premier", foot: "DER" },
  { name: "Ángel Di María", shortName: "DI MARÍA", pos: "ED", role: "ATT", portrait: "playmaker", nationCode: "ARG", nationName: "Argentina", flagColors: F.ARG, league: "Liga Portugal", foot: "IZQ" },
  { name: "Jamal Musiala", shortName: "MUSIALA", pos: "MCO", role: "MID", portrait: "playmaker", nationCode: "ALE", nationName: "Alemania", flagColors: F.ALE, league: "Bundesliga", foot: "DER" },
  { name: "Florian Wirtz", shortName: "WIRTZ", pos: "MCO", role: "MID", portrait: "playmaker", nationCode: "ALE", nationName: "Alemania", flagColors: F.ALE, league: "Bundesliga", foot: "DER" },
  { name: "Antonio Rüdiger", shortName: "RÜDIGER", pos: "DFC", role: "DEF", portrait: "defender", nationCode: "ALE", nationName: "Alemania", flagColors: F.ALE, league: "La Liga", foot: "DER" },
  { name: "Joshua Kimmich", shortName: "KIMMICH", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "ALE", nationName: "Alemania", flagColors: F.ALE, league: "Bundesliga", foot: "DER" },
  { name: "Manuel Neuer", shortName: "NEUER", pos: "POR", role: "GK", portrait: "keeper", nationCode: "ALE", nationName: "Alemania", flagColors: F.ALE, league: "Bundesliga", foot: "DER" },
  { name: "William Saliba", shortName: "SALIBA", pos: "DFC", role: "DEF", portrait: "defender", nationCode: "FRA", nationName: "Francia", flagColors: F.FRA, league: "Premier", foot: "DER" },
  { name: "Antoine Griezmann", shortName: "GRIEZMANN", pos: "MCO", role: "ATT", portrait: "playmaker", nationCode: "FRA", nationName: "Francia", flagColors: F.FRA, league: "La Liga", foot: "IZQ" },
  { name: "Ousmane Dembélé", shortName: "DEMBÉLÉ", pos: "ED", role: "ATT", portrait: "playmaker", nationCode: "FRA", nationName: "Francia", flagColors: F.FRA, league: "Ligue 1", foot: "AMB" },
  { name: "Eduardo Camavinga", shortName: "CAMAVINGA", pos: "MC", role: "MID", portrait: "defender", nationCode: "FRA", nationName: "Francia", flagColors: F.FRA, league: "La Liga", foot: "IZQ" },
  { name: "Aurélien Tchouaméni", shortName: "TCHOUAMÉNI", pos: "MC", role: "MID", portrait: "defender", nationCode: "FRA", nationName: "Francia", flagColors: F.FRA, league: "La Liga", foot: "DER" },
  { name: "Jules Koundé", shortName: "KOUNDÉ", pos: "DFC", role: "DEF", portrait: "defender", nationCode: "FRA", nationName: "Francia", flagColors: F.FRA, league: "La Liga", foot: "DER" },
  { name: "Theo Hernández", shortName: "THEO H.", pos: "LI", role: "DEF", portrait: "defender", nationCode: "FRA", nationName: "Francia", flagColors: F.FRA, league: "Serie A", foot: "IZQ" },
  { name: "Rúben Dias", shortName: "RÚBEN DIAS", pos: "DFC", role: "DEF", portrait: "defender", nationCode: "POR", nationName: "Portugal", flagColors: F.POR, league: "Premier", foot: "DER" },
  { name: "Bernardo Silva", shortName: "B. SILVA", pos: "MCO", role: "MID", portrait: "playmaker", nationCode: "POR", nationName: "Portugal", flagColors: F.POR, league: "Premier", foot: "IZQ" },
  { name: "Bruno Fernandes", shortName: "B. FERNANDES", pos: "MCO", role: "MID", portrait: "playmaker", nationCode: "POR", nationName: "Portugal", flagColors: F.POR, league: "Premier", foot: "DER" },
  { name: "Rafael Leão", shortName: "RAFAEL LEÃO", pos: "EI", role: "ATT", portrait: "striker", nationCode: "POR", nationName: "Portugal", flagColors: F.POR, league: "Serie A", foot: "DER" },
  { name: "Vitinha", shortName: "VITINHA", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "POR", nationName: "Portugal", flagColors: F.POR, league: "Ligue 1", foot: "DER" },
  { name: "João Neves", shortName: "JOÃO NEVES", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "POR", nationName: "Portugal", flagColors: F.POR, league: "Ligue 1", foot: "DER" },
  { name: "Achraf Hakimi", shortName: "HAKIMI", pos: "LD", role: "DEF", portrait: "defender", nationCode: "MAR", nationName: "Marruecos", flagColors: F.MAR, league: "Ligue 1", foot: "DER" },
  { name: "Ronald Araújo", shortName: "ARAÚJO", pos: "DFC", role: "DEF", portrait: "defender", nationCode: "URU", nationName: "Uruguay", flagColors: F.URU, league: "La Liga", foot: "DER" },
  { name: "Darwin Núñez", shortName: "DARWIN", pos: "DC", role: "ATT", portrait: "striker", nationCode: "URU", nationName: "Uruguay", flagColors: F.URU, league: "Premier", foot: "DER" },
  { name: "Luis Díaz", shortName: "LUIS DÍAZ", pos: "EI", role: "ATT", portrait: "striker", nationCode: "COL", nationName: "Colombia", flagColors: F.COL, league: "Premier", foot: "DER" },
  { name: "James Rodríguez", shortName: "JAMES R.", pos: "MCO", role: "MID", portrait: "playmaker", nationCode: "COL", nationName: "Colombia", flagColors: F.COL, league: "La Liga", foot: "IZQ" },
  { name: "Éder Militão", shortName: "MILITÃO", pos: "DFC", role: "DEF", portrait: "defender", nationCode: "BRA", nationName: "Brasil", flagColors: F.BRA, league: "La Liga", foot: "DER" },
  { name: "Marquinhos", shortName: "MARQUINHOS", pos: "DFC", role: "DEF", portrait: "defender", nationCode: "BRA", nationName: "Brasil", flagColors: F.BRA, league: "Ligue 1", foot: "DER" },
  { name: "Heung-min Son", shortName: "SON", pos: "EI", role: "ATT", portrait: "striker", nationCode: "COR", nationName: "Corea del Sur", flagColors: F.COR, league: "Premier", foot: "AMB" },
  { name: "Khvicha Kvaratskhelia", shortName: "KVARATSKHELIA", pos: "EI", role: "ATT", portrait: "playmaker", nationCode: "GEO", nationName: "Georgia", flagColors: F.GEO, league: "Ligue 1", foot: "AMB" },
  { name: "Victor Osimhen", shortName: "OSIMHEN", pos: "DC", role: "ATT", portrait: "striker", nationCode: "NIG", nationName: "Nigeria", flagColors: F.NIG, league: "Serie A", foot: "DER" },
  { name: "Sadio Mané", shortName: "MANÉ", pos: "EI", role: "ATT", portrait: "striker", nationCode: "SEN", nationName: "Senegal", flagColors: F.SEN, league: "Premier", foot: "DER" },
  { name: "Nicolò Barella", shortName: "BARELLA", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "ITA", nationName: "Italia", flagColors: F.ITA, league: "Serie A", foot: "DER" },
  { name: "Alessandro Bastoni", shortName: "BASTONI", pos: "DFC", role: "DEF", portrait: "defender", nationCode: "ITA", nationName: "Italia", flagColors: F.ITA, league: "Serie A", foot: "IZQ" },
  { name: "Frenkie de Jong", shortName: "DE JONG", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "PBA", nationName: "Países Bajos", flagColors: F.PBA, league: "La Liga", foot: "DER" },
  { name: "Alphonso Davies", shortName: "DAVIES", pos: "LI", role: "DEF", portrait: "defender", nationCode: "CAN", nationName: "Canadá", flagColors: F.CAN, league: "Bundesliga", foot: "IZQ" },
  { name: "Christian Pulisic", shortName: "PULISIC", pos: "ED", role: "ATT", portrait: "playmaker", nationCode: "EEU", nationName: "EE.UU.", flagColors: F.EEU, league: "Serie A", foot: "DER" },
  { name: "Takefusa Kubo", shortName: "KUBO", pos: "ED", role: "ATT", portrait: "playmaker", nationCode: "JPN", nationName: "Japón", flagColors: F.JPN, league: "La Liga", foot: "IZQ" },
  { name: "Arda Güler", shortName: "ARDA GÜLER", pos: "MCO", role: "MID", portrait: "playmaker", nationCode: "TUR", nationName: "Turquía", flagColors: F.TUR, league: "La Liga", foot: "IZQ" },
  { name: "Endrick", shortName: "ENDRICK", pos: "DC", role: "ATT", portrait: "striker", nationCode: "BRA", nationName: "Brasil", flagColors: F.BRA, league: "La Liga", foot: "IZQ" },
  { name: "Pau Cubarsí", shortName: "CUBARSÍ", pos: "DFC", role: "DEF", portrait: "defender", nationCode: "ESP", nationName: "España", flagColors: F.ESP, league: "La Liga", foot: "DER" },
  { name: "Joško Gvardiol", shortName: "GVARDIOL", pos: "DFC", role: "DEF", portrait: "defender", nationCode: "CRO", nationName: "Croacia", flagColors: F.CRO, league: "Premier", foot: "IZQ" },
  { name: "Alexander Isak", shortName: "ISAK", pos: "DC", role: "ATT", portrait: "striker", nationCode: "SUE", nationName: "Suecia", flagColors: F.SUE, league: "Premier", foot: "DER" },
  { name: "Santiago Giménez", shortName: "S. GIMÉNEZ", pos: "DC", role: "ATT", portrait: "striker", nationCode: "MEX", nationName: "México", flagColors: F.MEX, league: "Serie A", foot: "IZQ" },
  { name: "Edson Álvarez", shortName: "E. ÁLVAREZ", pos: "MC", role: "MID", portrait: "defender", nationCode: "MEX", nationName: "México", flagColors: F.MEX, league: "Premier", foot: "DER" },
  { name: "David Alaba", shortName: "ALABA", pos: "DFC", role: "DEF", portrait: "defender", nationCode: "AUT", nationName: "Austria", flagColors: F.AUT, league: "La Liga", foot: "IZQ" },
  { name: "Andrew Robertson", shortName: "ROBERTSON", pos: "LI", role: "DEF", portrait: "defender", nationCode: "ESC", nationName: "Escocia", flagColors: F.ESC, league: "Premier", foot: "IZQ" },
  { name: "Arturo Vidal", shortName: "VIDAL", pos: "MC", role: "MID", portrait: "defender", nationCode: "CHI", nationName: "Chile", flagColors: F.CHI, league: "Copa América", foot: "DER" },
  { name: "Alexis Sánchez", shortName: "A. SÁNCHEZ", pos: "DC", role: "ATT", portrait: "striker", nationCode: "CHI", nationName: "Chile", flagColors: F.CHI, league: "Serie A", foot: "DER" },
  { name: "Yann Sommer", shortName: "SOMMER", pos: "POR", role: "GK", portrait: "keeper", nationCode: "CHE", nationName: "Suiza", flagColors: F.CHE, league: "Serie A", foot: "DER" },
  { name: "Bruno Guimarães", shortName: "GUIMARÃES", pos: "MC", role: "MID", portrait: "playmaker", nationCode: "BRA", nationName: "Brasil", flagColors: F.BRA, league: "Premier", foot: "DER" },
  { name: "Gabriel Magalhães", shortName: "GABRIEL", pos: "DFC", role: "DEF", portrait: "defender", nationCode: "BRA", nationName: "Brasil", flagColors: F.BRA, league: "Premier", foot: "IZQ" },
  { name: "Paulo Dybala", shortName: "DYBALA", pos: "MCO", role: "ATT", portrait: "playmaker", nationCode: "ARG", nationName: "Argentina", flagColors: F.ARG, league: "Serie A", foot: "IZQ" },
  { name: "Alejandro Garnacho", shortName: "GARNACHO", pos: "EI", role: "ATT", portrait: "striker", nationCode: "ARG", nationName: "Argentina", flagColors: F.ARG, league: "Premier", foot: "DER" },
];

const TRAITS = [
  "Tiro con rosca",
  "Velocista",
  "Pase quirúrgico",
  "Elástico mágico",
  "Ruleta maestra",
  "Cañonazo curvo",
  "Definición letal",
  "Muro aéreo",
  "Anticipación",
  "Reflejos felinos",
  "Misil lejano",
  "Regate frenético",
  "Pase filtrado",
  "Balón parado",
  "Cazagoles",
  "Salida líbero",
  "Presión alta",
  "Control total",
];

const EDITIONS = ["'26", "'25", "Prime", "Clásico", "Élite", "Flashback", "Aniversario", "Copa", "Estelar", "Pro"];

const TIER_DISTRIBUTION: { tier: CardTier; minOvr: number; maxOvr: number; weight: number; titles: string[] }[] = [
  { tier: "OMEGA", minOvr: 117, maxOvr: 120, weight: 80, titles: ["Dios del Fútbol", "Leyenda Omega", "Cima Absoluta"] },
  { tier: "ETERNAL", minOvr: 113, maxOvr: 116, weight: 190, titles: ["Eterno Cósmico", "Estrella Inmortal", "Épica"] },
  { tier: "TOTS", minOvr: 109, maxOvr: 112, weight: 420, titles: ["Mejor de Temporada", "TOTS Oficial", "MVP de Liga"] },
  { tier: "UTOTY", minOvr: 106, maxOvr: 108, weight: 580, titles: ["TOTY Definitivo", "Élite Mundial", "Balón de Oro"] },
  { tier: "SUPREME", minOvr: 103, maxOvr: 105, weight: 820, titles: ["Leyenda Suprema", "Soberano", "Rey del Campo"] },
  { tier: "CENTURION", minOvr: 100, maxOvr: 102, weight: 1100, titles: ["Centurión", "Capitán Histórico", "Club 100+"] },
  { tier: "ICON", minOvr: 97, maxOvr: 99, weight: 1350, titles: ["Icono Eterno", "Maestro Clásico", "Gloria Viva"] },
  { tier: "TOTY", minOvr: 94, maxOvr: 96, weight: 1650, titles: ["Equipo del Año", "Top Mundial", "Estrella TOTY"] },
  { tier: "CHAMPIONS", minOvr: 91, maxOvr: 93, weight: 2000, titles: ["Noche Champions", "Figura Europea", "As de Copas"] },
  { tier: "HERO", minOvr: 88, maxOvr: 90, weight: 2200, titles: ["Héroe de Culto", "Favorito de Afición", "Ídolo Local"] },
  { tier: "FUTURE", minOvr: 85, maxOvr: 87, weight: 2300, titles: ["Estrella Futura", "Promesa Pro", "Temporada"] },
  { tier: "GOLD", minOvr: 78, maxOvr: 84, weight: 2310, titles: ["Oro Élite", "Titular Pro", "Edición Base"] },
];

export const GENERATED_CARD_COUNT = 15000;

export function generateMassiveCatalog(): CardDefinition[] {
  const rng = mulberry32(20270415);
  const cards: CardDefinition[] = new Array(GENERATED_CARD_COUNT);

  const legendPool = REAL_PLAYERS.filter((p) => p.legend);
  const modernPool = REAL_PLAYERS.filter((p) => !p.legend);

  let tierCursor = 0;
  let remainingInTier = TIER_DISTRIBUTION[0].weight;

  for (let i = 0; i < GENERATED_CARD_COUNT; i++) {
    if (remainingInTier <= 0 && tierCursor < TIER_DISTRIBUTION.length - 1) {
      tierCursor++;
      remainingInTier = TIER_DISTRIBUTION[tierCursor].weight;
    }
    remainingInTier--;

    const spec = TIER_DISTRIBUTION[tierCursor];
    const preferLegend =
      spec.tier === "OMEGA" || spec.tier === "ETERNAL" || spec.tier === "SUPREME" || spec.tier === "ICON";
    const pool = preferLegend ? (rng() < 0.7 ? legendPool : REAL_PLAYERS) : rng() < 0.75 ? modernPool : REAL_PLAYERS;
    const base = pool[Math.floor(rng() * pool.length)];

    const ovr = spec.minOvr + Math.floor(rng() * (spec.maxOvr - spec.minOvr + 1));
    const edition = EDITIONS[Math.floor(rng() * EDITIONS.length)];
    const trait = TRAITS[Math.floor(rng() * TRAITS.length)];
    const title = `${spec.titles[Math.floor(rng() * spec.titles.length)]} ${edition}`;

    const jitter = () => Math.floor((rng() - 0.45) * 14);
    const clamp = (v: number) => Math.max(42, Math.min(132, v));

    const stats =
      base.role === "GK"
        ? {
            pac: clamp(ovr - 18 + jitter()),
            sho: clamp(ovr - 40 + jitter()),
            pas: clamp(ovr - 8 + jitter()),
            dri: clamp(ovr - 12 + jitter()),
            def: clamp(ovr + 5 + jitter()),
            phy: clamp(ovr + 1 + jitter()),
          }
        : base.role === "DEF"
        ? {
            pac: clamp(ovr - 4 + jitter()),
            sho: clamp(ovr - 24 + jitter()),
            pas: clamp(ovr - 8 + jitter()),
            dri: clamp(ovr - 11 + jitter()),
            def: clamp(ovr + 5 + jitter()),
            phy: clamp(ovr + 3 + jitter()),
          }
        : base.role === "MID"
        ? {
            pac: clamp(ovr - 2 + jitter()),
            sho: clamp(ovr - 3 + jitter()),
            pas: clamp(ovr + 5 + jitter()),
            dri: clamp(ovr + 3 + jitter()),
            def: clamp(ovr - 12 + jitter()),
            phy: clamp(ovr - 5 + jitter()),
          }
        : {
            pac: clamp(ovr + 4 + jitter()),
            sho: clamp(ovr + 5 + jitter()),
            pas: clamp(ovr - 6 + jitter()),
            dri: clamp(ovr + 4 + jitter()),
            def: clamp(ovr - 36 + jitter()),
            phy: clamp(ovr - 4 + jitter()),
          };

    const hue = Math.floor(rng() * 360) - 180;
    const sat = (0.9 + rng() * 0.35).toFixed(2);

    const priceBase =
      ovr >= 117
        ? 1800000
        : ovr >= 113
        ? 950000
        : ovr >= 109
        ? 520000
        : ovr >= 105
        ? 290000
        : ovr >= 100
        ? 160000
        : ovr >= 94
        ? 85000
        : 22000;

    cards[i] = {
      id: `gen_${i}`,
      name: base.name,
      shortName: base.shortName,
      title,
      tier: spec.tier,
      position: base.pos,
      role: base.role,
      baseOvr: ovr,
      nationCode: base.nationCode,
      nationName: base.nationName,
      flagColors: base.flagColors,
      league: base.league,
      stats,
      weakFoot: ovr >= 110 ? 4 + (rng() < 0.65 ? 1 : 0) : 3 + Math.floor(rng() * 3),
      skillMoves:
        base.role === "GK"
          ? 1 + (rng() < 0.2 ? 1 : 0)
          : ovr >= 108
          ? 4 + (rng() < 0.65 ? 1 : 0)
          : 2 + Math.floor(rng() * 4),
      trait,
      portrait: base.portrait,
      kitTint: `hue-rotate(${hue}deg) saturate(${sat})`,
      marketPrice: Math.round((priceBase + rng() * priceBase * 0.35) / 100) * 100,
      preferredFoot: base.foot,
    };
  }

  return cards;
}
