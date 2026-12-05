import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/worker/gameRoomDO', () => ({
  GameRoomDO: class {},
}));

import worker, { type Env } from '../src/worker/index';

function createMockEnv(allowedOrigins = 'https://monopoly-party.vercel.app'): Env {
  const stub = {
    fetch: async () => Response.json({ ok: true }),
  } as unknown as DurableObjectStub;

  return {
    ALLOWED_ORIGINS: allowedOrigins,
    GAME_ROOM: {
      idFromName: (name: string) => name as unknown as DurableObjectId,
      get: () => stub,
    } as unknown as DurableObjectNamespace,
  };
}

describe('worker CORS and origin checks', () => {
  it('allows CORS preflight from configured Vercel origin', async () => {
    const req = new Request('https://monopoly-party.example.workers.dev/api/rooms', {
      method: 'OPTIONS',
      headers: { Origin: 'https://monopoly-party.vercel.app' },
    });
    const res = await worker.fetch(req, createMockEnv());
    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://monopoly-party.vercel.app');
  });

  it('rejects CORS preflight from untrusted origin', async () => {
    const req = new Request('https://monopoly-party.example.workers.dev/api/rooms', {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example.com' },
    });
    const res = await worker.fetch(req, createMockEnv());
    expect(res.status).toBe(403);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('attaches CORS headers on GET /api/rooms/:code for allowed origin', async () => {
    const req = new Request('https://monopoly-party.example.workers.dev/api/rooms/ABC123', {
      method: 'GET',
      headers: { Origin: 'https://monopoly-party.vercel.app' },
    });
    const res = await worker.fetch(req, createMockEnv());
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://monopoly-party.vercel.app');
  });

  it('blocks WebSocket upgrade from untrusted origin', async () => {
    const req = new Request('https://monopoly-party.example.workers.dev/ws/ABC123', {
      headers: {
        Origin: 'https://evil.example.com',
        Upgrade: 'websocket',
      },
    });
    const res = await worker.fetch(req, createMockEnv());
    expect(res.status).toBe(403);
  });
});
