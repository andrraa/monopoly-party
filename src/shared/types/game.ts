export type ColorGroup =
  | 'brown'
  | 'lightBlue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'darkBlue';

export type TileType =
  | 'go'
  | 'property'
  | 'transport'
  | 'utility'
  | 'chance'
  | 'community'
  | 'tax'
  | 'jail'
  | 'freeParking'
  | 'goToJail';

export type PawnId =
  | 'komodo'
  | 'ondel'
  | 'bakso'
  | 'becak'
  | 'garuda'
  | 'orangutan';

export type BotDifficulty = 'santai' | 'pintar' | 'taipan';

export type GamePhase =
  | 'LOBBY'
  | 'PRE_ROLL'
  | 'TILE_ACTION'
  | 'AUCTION'
  | 'DEBT_RESOLUTION'
  | 'TRADE_OFFER'
  | 'GAME_OVER';

export interface TileDef {
  index: number;
  name: string;
  shortName: string;
  type: TileType;
  group?: ColorGroup;
  price?: number;
  houseCost?: number;
  rent?: [number, number, number, number, number, number]; // [base, 1H, 2H, 3H, 4H, Hotel]
  taxAmount?: number;
  subtitle?: string;
}

export interface PropertyState {
  ownerId: string | null;
  houses: number; // 0..4 = houses, 5 = hotel
  mortgaged: boolean;
}

export interface PlayerState {
  id: string;
  name: string;
  pawn: PawnId;
  color: string;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  cash: number;
  position: number;
  laps: number;
  inJail: boolean;
  jailTurns: number;
  jailFreeCards: number;
  bankrupt: boolean;
  connected: boolean;
}

export interface AuctionState {
  tileIndex: number;
  currentBid: number;
  highestBidderId: string | null;
  activeBidderId: string;
  passedPlayerIds: string[];
  bidOrder: string[];
}

export interface TradeOffer {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  offerCash: number;
  requestCash: number;
  offerTiles: number[];
  requestTiles: number[];
  offerJailCards: number;
  requestJailCards: number;
  returnPhase?: 'PRE_ROLL' | 'TILE_ACTION';
}

export interface PendingDebt {
  debtorId: string;
  creditorId: string | 'BANK';
  amount: number;
  reason: string;
  afterPayMoveDice?: [number, number] | null;
}

export interface PendingTileAction {
  playerId: string;
  tileIndex: number;
  kind: 'BUY_OR_AUCTION' | 'UPGRADE_PROPERTY' | 'TAKEOVER_PROPERTY';
}

export interface MoveAnimationStep {
  tile: number;
  kind: 'hop' | 'warp';
  pauseBefore?: number;
  passedGo?: boolean;
}

export interface MoveTrace {
  id: number;
  playerId: string;
  fromTile: number;
  steps: MoveAnimationStep[];
}

export interface DrawnCardSnapshot {
  deck: 'chance' | 'community';
  id: string;
  title: string;
  description: string;
}

export type CardEffect =
  | { kind: 'ADD_CASH'; amount: number }
  | { kind: 'PAY_CASH'; amount: number }
  | { kind: 'MOVE_TO'; tileIndex: number; collectGo: boolean }
  | { kind: 'MOVE_BACK'; steps: number }
  | { kind: 'MOVE_NEAREST'; targetType: 'transport' | 'utility'; multiplier?: number }
  | { kind: 'GO_TO_JAIL' }
  | { kind: 'JAIL_FREE' }
  | { kind: 'REPAIRS'; perHouse: number; perHotel: number }
  | { kind: 'COLLECT_FROM_PLAYERS'; amount: number }
  | { kind: 'PAY_EACH_PLAYER'; amount: number };

export interface CardDef {
  id: string;
  deck: 'chance' | 'community';
  title: string;
  description: string;
  effect: CardEffect;
}

export interface GameLogEntry {
  id: number;
  round: number;
  message: string;
  playerId?: string;
  kind: 'info' | 'money' | 'property' | 'card' | 'jail' | 'alert';
}

export interface GameSettings {
  fastMode: boolean;
  maxRounds: number; // used when fastMode === true (e.g. 25)
  turnTimerSec: number; // 0 = unlimited, >0 = timer in seconds
}

export interface PaymentNotice {
  id: number;
  fromPlayerId: string;
  toPlayerId: string | 'ALL_OTHERS';
  amount: number;
  reason: string;
  tileIndex?: number;
  buildingSummary?: string;
}

export interface GameState {
  phase: GamePhase;
  settings: GameSettings;
  seed: number;
  rngState: number;
  players: PlayerState[];
  currentPlayerIndex: number;
  properties: Record<number, PropertyState>;
  housesRemaining: number;
  hotelsRemaining: number;
  chanceDeck: string[];
  communityDeck: string[];
  doublesCount: number;
  rolledDoublesThisTurn: boolean;
  lastDice: [number, number] | null;
  lastMoveFrom: number | null;
  lastMoveTrace?: MoveTrace | null;
  lastCard: DrawnCardSnapshot | null;
  lastPayment?: PaymentNotice | null;
  pendingTileAction: PendingTileAction | null;
  auction: AuctionState | null;
  pendingAuctionQueue: number[];
  pendingDebt: PendingDebt | null;
  pendingTrade: TradeOffer | null;
  rentMultiplierOverride: number | null; // e.g., 2 for nearest transport card
  utilityRollOverride: number | null; // e.g., 10x new dice roll for nearest utility card
  round: number;
  turnCount: number;
  winnerId: string | null;
  logs: GameLogEntry[];
  nextLogId: number;
}

export type PlayerIntent =
  | { type: 'START_GAME' }
  | { type: 'ROLL_DICE' }
  | { type: 'PAY_JAIL_FINE' }
  | { type: 'USE_JAIL_CARD' }
  | { type: 'BUY_PROPERTY'; houses?: number }
  | { type: 'DECLINE_PROPERTY' }
  | { type: 'SKIP_UPGRADE' }
  | { type: 'TAKEOVER_PROPERTY' }
  | { type: 'SKIP_TAKEOVER' }
  | { type: 'PLACE_BID'; amount: number }
  | { type: 'PASS_AUCTION' }
  | { type: 'BUILD_HOUSE'; tileIndex: number; targetHouses?: number }
  | { type: 'SELL_HOUSE'; tileIndex: number }
  | { type: 'MORTGAGE_PROPERTY'; tileIndex: number }
  | { type: 'UNMORTGAGE_PROPERTY'; tileIndex: number }
  | { type: 'PROPOSE_TRADE'; offer: Omit<TradeOffer, 'id' | 'fromPlayerId'> }
  | { type: 'ACCEPT_TRADE' }
  | { type: 'REJECT_TRADE' }
  | { type: 'PAY_DEBT' }
  | { type: 'DECLARE_BANKRUPTCY' }
  | { type: 'DISMISS_CARD' }
  | { type: 'END_TURN' };

export interface LobbySeatConfig {
  id: string;
  name: string;
  pawn: PawnId;
  color: string;
  isBot: boolean;
  botDifficulty: BotDifficulty;
  connected: boolean;
}
