export type CardTier =
  | "OMEGA"
  | "ETERNAL"
  | "TOTS"
  | "UTOTY"
  | "SUPREME"
  | "CENTURION"
  | "ICON"
  | "TOTY"
  | "CHAMPIONS"
  | "HERO"
  | "FUTURE"
  | "GOLD";

export type PositionCode = "POR" | "DFC" | "LI" | "LD" | "MC" | "MCO" | "EI" | "ED" | "DC";

export type RoleGroup = "GK" | "DEF" | "MID" | "ATT";

export type DifficultyLevel = "AMATEUR" | "PRO" | "LEGEND" | "WORLD_CLASS";

export type MatchMode =
  | "QUICK_90"
  | "FULL_MATCH"
  | "H2H_1V1"
  | "VSA"
  | "PENALTIES"
  | "CHAMPIONS_CUP"
  | "WORLD_CUP"
  | "TOURNAMENT"
  | "PRACTICE";

export type SkillMoveKind = "ROULETTE" | "STEP_OVER" | "ELASTICO";

export type FormationId = "4-3-3" | "4-2-3-1" | "3-4-3";

export interface PlayerStats {
  pac: number; // Ritmo
  sho: number; // Tiro
  pas: number; // Pase
  dri: number; // Regate
  def: number; // Defensa
  phy: number; // Físico
}

export interface CardDefinition {
  id: string;
  name: string;
  shortName: string;
  title: string;
  tier: CardTier;
  position: PositionCode;
  role: RoleGroup;
  baseOvr: number;
  nationCode: string;
  nationName: string;
  flagColors: [string, string, string];
  league: string;
  stats: PlayerStats;
  weakFoot: number; // 1-5
  skillMoves: number; // 1-5
  trait: string;
  portrait: "striker" | "playmaker" | "defender" | "keeper";
  kitTint: string;
  marketPrice: number;
  preferredFoot: "IZQ" | "DER" | "AMB";
}

export interface OwnedCard {
  uid: string;
  cardId: string;
  level: number; // 0..20
  rank: number; // 0..5
  acquiredAt: number;
}

export interface CrestLayer {
  id: string;
  kind: "shield" | "pattern" | "motif" | "crown" | "stars" | "banner";
  label: string;
  visible: boolean;
  color: string;
  secondaryColor?: string;
  variant: string;
}

export interface CustomCrest {
  teamName: string;
  shortCode: string; // 3 chars
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  layers: CrestLayer[];
}

export interface MatchStats {
  homeGoals: number;
  awayGoals: number;
  homeShots: number;
  awayShots: number;
  homeOnTarget: number;
  awayOnTarget: number;
  homePasses: number;
  awayPasses: number;
  homePossessionPct: number;
  tacklesWon: number;
  saves: number;
  timedShotsGreen: number;
  mvpName: string;
  coinsEarned: number;
  gemsEarned: number;
  xpEarned: number;
  opponentName: string;
  opponentCode: string;
  opponentOvr: number;
  won: boolean;
  draw: boolean;
  mode: MatchMode;
  tournamentRound?: number;
  cupsDelta?: number;
}

export interface TournamentState {
  active: boolean;
  round: number; // 0..3
  difficulty: DifficultyLevel;
  cupType?: "CHAMPIONS_CUP" | "WORLD_CUP";
  championsTrophies?: number;
  worldCupsWon?: number;
}

export interface ClubSaveState {
  coins: number;
  gems: number;
  trainingPoints: number;
  division: number;
  cups?: number;
  wins: number;
  draws: number;
  losses: number;
  goalsScored: number;
  packsOpened: number;
  ownedCards: OwnedCard[];
  lineup: (string | null)[]; // 7 starter uids matching formation slots
  formation: FormationId;
  difficulty: DifficultyLevel;
  muted: boolean;
  crest: CustomCrest;
  tournament: TournamentState;
}

export interface PackDefinition {
  id: string;
  name: string;
  subtitle: string;
  currency: "coins" | "gems";
  cost: number;
  cardCount: number;
  guaranteedMinOvr: number;
  accentColor: string;
  secondaryColor: string;
  odds: Record<CardTier, number>; // weights
}

export interface FormationSlot {
  label: PositionCode;
  role: RoleGroup;
  x: number; // 0..1 relative to home half/pitch width
  y: number; // 0..1 relative to pitch height
}

export interface MatchConfig {
  mode: MatchMode;
  difficulty: DifficultyLevel;
  opponentName: string;
  opponentCode: string;
  opponentOvr: number;
  opponentPrimary: string;
  opponentSecondary: string;
  durationSeconds: number; // real seconds per full match
  tournamentRound?: number;
}

export interface ActiveMatchPlayer {
  id: string;
  card: CardDefinition;
  effectiveOvr: number;
  effectiveStats: PlayerStats;
  role: RoleGroup;
  position: PositionCode;
  slotX: number;
  slotY: number;
}

export interface MatchHudSnapshot {
  phase: "PLAYING" | "PAUSED" | "HALF_TIME" | "GOAL" | "KICKOFF" | "FULL_TIME";
  clockMinutes: number;
  addedTime: number;
  half: 1 | 2;
  homeGoals: number;
  awayGoals: number;
  activePlayerName: string;
  activePlayerOvr: number;
  activePlayerPos: PositionCode;
  activeStamina: number; // 0..1
  powerCharge: number; // 0..1
  isChargingShot: boolean;
  lastCallout: string;
  lastCalloutColor: string;
  hasBall: boolean;
  pressing: boolean;
  timedWindowFlash: "NONE" | "GREEN" | "YELLOW" | "RED";
  possessionHomePct: number;
  opponentName: string;
  opponentCode: string;
  homeCode: string;
  goalScorer?: string;
  goalSide?: "HOME" | "AWAY";
}
