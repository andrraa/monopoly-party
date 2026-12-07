import { z } from 'zod';

export const PawnIdSchema = z.enum([
  'komodo',
  'ondel',
  'bakso',
  'becak',
  'garuda',
  'orangutan',
]);

export const BotDifficultySchema = z.enum(['santai', 'pintar', 'taipan']);

export const CreateRoomBodySchema = z.object({
  playerName: z.string().trim().min(1).max(16).default('Pemain 1'),
  pawn: PawnIdSchema.default('komodo'),
  fastMode: z.boolean().default(false),
});

export const LobbySettingsSchema = z.object({
  fastMode: z.boolean(),
  maxRounds: z.number().int().min(10).max(50).default(25),
  turnTimerSec: z.number().int().min(0).max(120).default(30),
});

export const TradeOfferInputSchema = z.object({
  toPlayerId: z.string().min(1).max(32),
  offerCash: z.number().int().min(0).max(100000),
  requestCash: z.number().int().min(0).max(100000),
  offerTiles: z.array(z.number().int().min(0).max(39)).max(40),
  requestTiles: z.array(z.number().int().min(0).max(39)).max(40),
  offerJailCards: z.number().int().min(0).max(4),
  requestJailCards: z.number().int().min(0).max(4),
});

export const PlayerIntentSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('START_GAME') }),
  z.object({ type: z.literal('ROLL_DICE') }),
  z.object({ type: z.literal('PAY_JAIL_FINE') }),
  z.object({ type: z.literal('USE_JAIL_CARD') }),
  z.object({ type: z.literal('BUY_PROPERTY'), houses: z.number().int().min(0).max(3).optional() }),
  z.object({ type: z.literal('DECLINE_PROPERTY') }),
  z.object({ type: z.literal('SKIP_UPGRADE') }),
  z.object({ type: z.literal('TAKEOVER_PROPERTY') }),
  z.object({ type: z.literal('SKIP_TAKEOVER') }),
  z.object({ type: z.literal('PLACE_BID'), amount: z.number().int().min(1).max(100000) }),
  z.object({ type: z.literal('PASS_AUCTION') }),
  z.object({
    type: z.literal('BUILD_HOUSE'),
    tileIndex: z.number().int().min(0).max(39),
    targetHouses: z.number().int().min(1).max(5).optional(),
  }),
  z.object({ type: z.literal('SELL_HOUSE'), tileIndex: z.number().int().min(0).max(39) }),
  z.object({ type: z.literal('MORTGAGE_PROPERTY'), tileIndex: z.number().int().min(0).max(39) }),
  z.object({ type: z.literal('UNMORTGAGE_PROPERTY'), tileIndex: z.number().int().min(0).max(39) }),
  z.object({ type: z.literal('PROPOSE_TRADE'), offer: TradeOfferInputSchema }),
  z.object({ type: z.literal('ACCEPT_TRADE') }),
  z.object({ type: z.literal('REJECT_TRADE') }),
  z.object({ type: z.literal('PAY_DEBT') }),
  z.object({ type: z.literal('DECLARE_BANKRUPTCY') }),
  z.object({ type: z.literal('DISMISS_CARD') }),
  z.object({ type: z.literal('END_TURN') }),
]);

export const ClientWsMessageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('JOIN_ROOM'),
    playerName: z.string().trim().min(1).max(16),
    pawn: PawnIdSchema,
    sessionToken: z.string().max(128).optional(),
  }),
  z.object({
    type: z.literal('ADD_BOT'),
    difficulty: BotDifficultySchema.default('pintar'),
  }),
  z.object({
    type: z.literal('REMOVE_SEAT'),
    playerId: z.string().min(1).max(32),
  }),
  z.object({
    type: z.literal('UPDATE_SETTINGS'),
    settings: LobbySettingsSchema,
  }),
  z.object({
    type: z.literal('UPDATE_PAWN'),
    pawn: PawnIdSchema,
  }),
  z.object({
    type: z.literal('INTENT'),
    intent: PlayerIntentSchema,
  }),
  z.object({
    type: z.literal('LEAVE_ROOM'),
  }),
  z.object({
    type: z.literal('PING'),
  }),
]);

export type ClientWsMessage = z.infer<typeof ClientWsMessageSchema>;
