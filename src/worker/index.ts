import { CreateRoomBodySchema } from '../shared/protocol/schemas';

export interface Env {
  ASSETS: Fetcher;
  GAME_ROOM: DurableObjectNamespace;
}

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  let code = '';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < 6; i++) {
    code += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
  }
  return code;
}

export { GameRoomDO } from './gameRoomDO';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // POST /api/rooms -> Create a new online Monopoly Party room
    if (request.method === 'POST' && url.pathname === '/api/rooms') {
      const body = await request.json().catch(() => ({}));
      const parsed = CreateRoomBodySchema.safeParse(body);
      if (!parsed.success) {
        return Response.json({ error: 'Data room tidak valid.' }, { status: 400 });
      }

      const roomCode = generateRoomCode();
      const id = env.GAME_ROOM.idFromName(roomCode);
      const stub = env.GAME_ROOM.get(id);

      return stub.fetch('https://room.internal/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomCode, ...parsed.data }),
      });
    }

    // GET /api/rooms/:code -> Check room status
    const roomMatch = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]{4,8})$/i);
    if (request.method === 'GET' && roomMatch) {
      const code = roomMatch[1].toUpperCase();
      const id = env.GAME_ROOM.idFromName(code);
      const stub = env.GAME_ROOM.get(id);
      return stub.fetch('https://room.internal/status');
    }

    // GET /ws/:code -> Upgrade to Durable Object WebSocket
    const wsMatch = url.pathname.match(/^\/ws\/([A-Z0-9]{4,8})$/i);
    if (wsMatch) {
      if (request.headers.get('Upgrade') !== 'websocket') {
        return new Response('Expected WebSocket upgrade', { status: 426 });
      }
      const code = wsMatch[1].toUpperCase();
      const id = env.GAME_ROOM.idFromName(code);
      const stub = env.GAME_ROOM.get(id);
      return stub.fetch(request);
    }

    // Fallback to Cloudflare Workers Static Assets (free & unlimited)
    return env.ASSETS.fetch(request);
  },
};
