import { describe, expect, it, vi } from 'vitest';
import { OnlineRoomClient, apiUrl, generateRandomPlayerName, wsUrl } from '../src/client/store/netClient';
import { buildRoomShareUrl, parseRoomCodeFromUrl } from '../src/client/utils/roomUrl';

describe('netClient URL & profile helpers', () => {
  it('uses relative API path when base URL is empty', () => {
    expect(apiUrl('/api/rooms', '')).toBe('/api/rooms');
    expect(apiUrl('/api/rooms/ABC123', undefined)).toBe('/api/rooms/ABC123');
  });

  it('joins API and WebSocket URLs with trailing slash normalization', () => {
    expect(apiUrl('/api/rooms', 'https://monopoly-party.example.workers.dev/')).toBe(
      'https://monopoly-party.example.workers.dev/api/rooms'
    );
    expect(wsUrl('/ws/ABC123', 'https://monopoly-party.example.workers.dev/')).toBe(
      'wss://monopoly-party.example.workers.dev/ws/ABC123'
    );
    expect(wsUrl('/ws/ABC123', 'http://127.0.0.1:8787')).toBe('ws://127.0.0.1:8787/ws/ABC123');
  });

  it('generates non-hardcoded random Nusantara player names', () => {
    const names = Array.from({ length: 10 }, () => generateRandomPlayerName());
    for (const name of names) {
      expect(name).not.toBe('Andra');
      expect(name.length).toBeGreaterThanOrEqual(4);
      expect(name.length).toBeLessThanOrEqual(16);
    }
  });

  it('parses room codes from /room/:code and ?room=:code URLs and builds share URLs', () => {
    expect(parseRoomCodeFromUrl('/room/ab12cd', '')).toBe('AB12CD');
    expect(parseRoomCodeFromUrl('/room/XY98ZW/', '')).toBe('XY98ZW');
    expect(parseRoomCodeFromUrl('/', '?room=mn45op')).toBe('MN45OP');
    expect(parseRoomCodeFromUrl('/', '?room=bad!code')).toBeNull();
    expect(parseRoomCodeFromUrl('/other/path', '')).toBeNull();
    expect(buildRoomShareUrl('ab12cd', 'https://monopoly-party.vercel.app/')).toBe(
      'https://monopoly-party.vercel.app/room/AB12CD'
    );
  });

  it('notifies onSession on SESSION packet and sends LEAVE_ROOM on leaveAndDisconnect', () => {
    const sent: string[] = [];
    let activeSocket: {
      readyState: number;
      send: (d: string) => void;
      close: () => void;
      onopen: (() => void) | null;
      onmessage: ((e: { data: string }) => void) | null;
      onclose: ((e: { code: number; reason: string }) => void) | null;
      onerror: (() => void) | null;
    } | null = null;

    class MockWebSocket {
      static OPEN = 1;
      static CONNECTING = 0;
      readyState = 1;
      onopen: (() => void) | null = null;
      onmessage: ((e: { data: string }) => void) | null = null;
      onclose: ((e: { code: number; reason: string }) => void) | null = null;
      onerror: (() => void) | null = null;
      constructor() {
        activeSocket = this;
      }
      send(data: string) {
        sent.push(data);
      }
      close() {
        this.readyState = 3;
      }
    }

    const origWs = globalThis.WebSocket;
    const origWin = globalThis.window;
    (globalThis as unknown as { WebSocket: unknown }).WebSocket = MockWebSocket;
    (globalThis as unknown as { window: unknown }).window = {
      location: { protocol: 'https:', host: 'monopoly-party.vercel.app' },
      setInterval: globalThis.setInterval.bind(globalThis),
      setTimeout: globalThis.setTimeout.bind(globalThis),
    };

    try {
      const onSession = vi.fn();
      const client = new OnlineRoomClient({
        onSession,
        onState: vi.fn(),
        onError: vi.fn(),
        onStatus: vi.fn(),
      });

      client.connect({ roomCode: 'ROOM99', playerId: '', sessionToken: 'tok-guest' }, 'Sultan42', 'komodo');
      expect(activeSocket).not.toBeNull();
      activeSocket!.onopen?.();
      activeSocket!.onmessage?.({
        data: JSON.stringify({ type: 'SESSION', playerId: 'p99991', sessionToken: 'tok-guest' }),
      });

      expect(onSession).toHaveBeenCalledWith({
        roomCode: 'ROOM99',
        playerId: 'p99991',
        sessionToken: 'tok-guest',
      });

      client.leaveAndDisconnect();
      expect(sent.some((raw) => JSON.parse(raw).type === 'LEAVE_ROOM')).toBe(true);
    } finally {
      (globalThis as unknown as { WebSocket: unknown }).WebSocket = origWs;
      (globalThis as unknown as { window: unknown }).window = origWin;
    }
  });
});
