import { describe, expect, it } from 'vitest';
import { apiUrl, wsUrl } from '../src/client/store/netClient';

describe('netClient URL helpers', () => {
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
});
