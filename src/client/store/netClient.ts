import type { ClientWsMessage } from '@shared/protocol/schemas';
import type { GameState } from '@shared/types/game';

export interface OnlineSession {
  roomCode: string;
  playerId: string;
  sessionToken: string;
}

export type NetCallbacks = {
  onSession: (session: OnlineSession) => void;
  onState: (state: GameState, hostPlayerId: string) => void;
  onError: (message: string) => void;
  onStatus: (status: 'connecting' | 'connected' | 'disconnected') => void;
};

const STORAGE_KEY = 'monopoly_party_online_session';
const PROFILE_NAME_KEY = 'monopoly_party_player_name';
const PROFILE_PAWN_KEY = 'monopoly_party_player_pawn';

const RANDOM_NAME_PREFIXES = [
  'Sultan',
  'Juragan',
  'Taipan',
  'Garuda',
  'Komodo',
  'Nusantara',
  'Raja',
  'Jawara',
];

export function generateRandomPlayerName(): string {
  const prefix = RANDOM_NAME_PREFIXES[Math.floor(Math.random() * RANDOM_NAME_PREFIXES.length)];
  const num = Math.floor(10 + Math.random() * 90);
  return `${prefix}${num}`;
}

export function loadSavedPlayerName(): string {
  try {
    const saved = localStorage.getItem(PROFILE_NAME_KEY)?.trim();
    if (saved) return saved.slice(0, 16);
    const generated = generateRandomPlayerName();
    localStorage.setItem(PROFILE_NAME_KEY, generated);
    return generated;
  } catch {
    return generateRandomPlayerName();
  }
}

export function savePlayerName(name: string) {
  const clean = name.trim().slice(0, 16);
  if (!clean) return;
  try {
    localStorage.setItem(PROFILE_NAME_KEY, clean);
  } catch {
    // ignore storage errors
  }
}

export function loadSavedPlayerPawn(): string {
  try {
    return localStorage.getItem(PROFILE_PAWN_KEY) || 'komodo';
  } catch {
    return 'komodo';
  }
}

export function savePlayerPawn(pawn: string) {
  try {
    localStorage.setItem(PROFILE_PAWN_KEY, pawn);
  } catch {
    // ignore storage errors
  }
}

export function loadSavedSession(): OnlineSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as OnlineSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(session: OnlineSession | null) {
  try {
    if (session) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function normalizeBaseUrl(base?: string): string {
  return (base ?? '').trim().replace(/\/+$/, '');
}

export function apiUrl(path: string, base: string | undefined = import.meta.env.VITE_API_BASE_URL): string {
  const normalized = normalizeBaseUrl(base);
  return normalized ? `${normalized}${path}` : path;
}

export function wsUrl(path: string, base: string | undefined = import.meta.env.VITE_API_BASE_URL): string {
  const normalized = normalizeBaseUrl(base);
  if (normalized) {
    const url = new URL(`${normalized}${path}`);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    return url.toString();
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${path}`;
}

export class OnlineRoomClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private closedManually = false;
  private session: OnlineSession | null = null;
  private joinPayload: { playerName: string; pawn: string } | null = null;
  private callbacks: NetCallbacks;

  constructor(callbacks: NetCallbacks) {
    this.callbacks = callbacks;
  }

  connect(session: OnlineSession, playerName: string, pawn: string) {
    this.closedManually = false;
    this.session = session;
    this.joinPayload = { playerName, pawn };
    saveSession(session);
    this.openSocket();
  }

  private openSocket() {
    if (!this.session || !this.joinPayload) return;
    this.cleanupTimers();
    this.callbacks.onStatus('connecting');

    const url = wsUrl(`/ws/${this.session.roomCode}`);
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.callbacks.onStatus('connected');
      this.send({
        type: 'JOIN_ROOM',
        playerName: this.joinPayload!.playerName,
        pawn: this.joinPayload!.pawn as ClientWsMessage extends { pawn: infer P } ? P : never,
        sessionToken: this.session!.sessionToken,
      } as ClientWsMessage);

      this.pingTimer = window.setInterval(() => {
        this.send({ type: 'PING' });
      }, 25000);
    };

    ws.onmessage = (event) => {
      if (this.ws !== ws) return;
      try {
        const msg = JSON.parse(event.data as string);
        if (msg.type === 'SESSION' && msg.sessionToken && msg.playerId && this.session) {
          this.session = {
            roomCode: this.session.roomCode,
            playerId: msg.playerId,
            sessionToken: msg.sessionToken,
          };
          saveSession(this.session);
          this.callbacks.onSession(this.session);
        } else if (msg.type === 'STATE' && msg.state) {
          this.callbacks.onState(msg.state as GameState, msg.hostPlayerId as string);
        } else if (msg.type === 'ERROR' && msg.message) {
          this.callbacks.onError(msg.message as string);
        }
      } catch {
        // ignore malformed packets
      }
    };

    ws.onclose = (event) => {
      if (this.ws !== ws) return;
      this.cleanupTimers();
      this.callbacks.onStatus('disconnected');
      const terminalClose =
        event.code === 1000 &&
        (event.reason === 'Removed by host' ||
          event.reason === 'Room closed' ||
          event.reason === 'Left room');
      if (terminalClose) {
        this.closedManually = true;
        this.session = null;
        saveSession(null);
        return;
      }
      if (!this.closedManually && this.session) {
        this.reconnectTimer = window.setTimeout(() => this.openSocket(), 1800);
      }
    };

    ws.onerror = () => {
      if (this.ws !== ws) return;
      ws.close();
    };
  }

  send(msg: ClientWsMessage) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  leaveAndDisconnect() {
    this.closedManually = true;
    this.cleanupTimers();
    const sock = this.ws;
    this.ws = null;
    this.session = null;
    saveSession(null);
    if (sock) {
      if (sock.readyState === WebSocket.OPEN) {
        sock.send(JSON.stringify({ type: 'LEAVE_ROOM' }));
        window.setTimeout(() => {
          if (sock.readyState === WebSocket.OPEN || sock.readyState === WebSocket.CONNECTING) {
            sock.close(1000, 'Left room');
          }
        }, 150);
      } else {
        sock.close();
      }
    }
  }

  disconnect() {
    this.closedManually = true;
    this.cleanupTimers();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.session = null;
    saveSession(null);
  }

  private cleanupTimers() {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer !== null) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }
}
