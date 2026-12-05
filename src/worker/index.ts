import { CreateRoomBodySchema } from '../shared/protocol/schemas';

export interface Env {
  GAME_ROOM: DurableObjectNamespace;
  ALLOWED_ORIGINS?: string;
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

export function isOriginAllowed(origin: string | null, selfOrigin: string, allowedOrigins?: string): boolean {
  if (!origin || origin === selfOrigin) return true;
  const allowed = (allowedOrigins ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  return allowed.includes('*') || allowed.includes(origin);
}

function buildCorsHeaders(origin: string | null, allowed: boolean): Record<string, string> {
  if (!origin) return {};
  if (!allowed) return { Vary: 'Origin' };
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

// Durable Object stub responses have immutable headers, so clone before attaching CORS.
function withCors(response: Response, corsHeaders: Record<string, string>): Response {
  if (Object.keys(corsHeaders).length === 0) return response;
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export { GameRoomDO } from './gameRoomDO';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');
    const originAllowed = isOriginAllowed(origin, url.origin, env.ALLOWED_ORIGINS);
    const corsHeaders = buildCorsHeaders(origin, originAllowed);

    if (request.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
      return new Response(null, { status: originAllowed ? 204 : 403, headers: corsHeaders });
    }

    // POST /api/rooms -> Create a new online Monopoly Party room
    if (request.method === 'POST' && url.pathname === '/api/rooms') {
      const body = await request.json().catch(() => ({}));
      const parsed = CreateRoomBodySchema.safeParse(body);
      if (!parsed.success) {
        return withCors(Response.json({ error: 'Data room tidak valid.' }, { status: 400 }), corsHeaders);
      }

      const roomCode = generateRoomCode();
      const id = env.GAME_ROOM.idFromName(roomCode);
      const stub = env.GAME_ROOM.get(id);

      const res = await stub.fetch('https://room.internal/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomCode, ...parsed.data }),
      });
      return withCors(res, corsHeaders);
    }

    // GET /api/rooms/:code -> Check room status
    const roomMatch = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]{4,8})$/i);
    if (request.method === 'GET' && roomMatch) {
      const code = roomMatch[1].toUpperCase();
      const id = env.GAME_ROOM.idFromName(code);
      const stub = env.GAME_ROOM.get(id);
      const res = await stub.fetch('https://room.internal/status');
      return withCors(res, corsHeaders);
    }

    // GET /ws/:code -> Upgrade to Durable Object WebSocket
    const wsMatch = url.pathname.match(/^\/ws\/([A-Z0-9]{4,8})$/i);
    if (wsMatch) {
      if (!originAllowed) {
        return new Response('Forbidden origin', { status: 403 });
      }
      if (request.headers.get('Upgrade') !== 'websocket') {
        return new Response('Expected WebSocket upgrade', { status: 426 });
      }
      const code = wsMatch[1].toUpperCase();
      const id = env.GAME_ROOM.idFromName(code);
      const stub = env.GAME_ROOM.get(id);
      return stub.fetch(request);
    }

    return new Response('Not found', { status: 404 });
  },
};
