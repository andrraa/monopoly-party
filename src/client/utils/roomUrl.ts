export function parseRoomCodeFromUrl(
  pathname: string = typeof window !== 'undefined' ? window.location.pathname : '/',
  search: string = typeof window !== 'undefined' ? window.location.search : ''
): string | null {
  const pathMatch = pathname.match(/^\/room\/([A-Z0-9]{4,8})\/?$/i);
  if (pathMatch) {
    return pathMatch[1].toUpperCase();
  }
  const params = new URLSearchParams(search);
  const queryCode = params.get('room')?.trim();
  if (queryCode && /^[A-Z0-9]{4,8}$/i.test(queryCode)) {
    return queryCode.toUpperCase();
  }
  return null;
}

export function buildRoomShareUrl(
  roomCode: string,
  origin: string = typeof window !== 'undefined' ? window.location.origin : ''
): string {
  const cleanCode = roomCode.trim().toUpperCase();
  return `${origin.replace(/\/+$/, '')}/room/${cleanCode}`;
}

export function syncRoomUrl(roomCode: string | null): void {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  const target = roomCode ? `/room/${roomCode.trim().toUpperCase()}` : '/';
  if (window.location.pathname !== target || window.location.search) {
    window.history.replaceState(null, '', target);
  }
}

export async function shareRoomLink(roomCode: string): Promise<'shared' | 'copied' | 'failed'> {
  const cleanCode = roomCode.trim().toUpperCase();
  const url = buildRoomShareUrl(cleanCode);
  const text = `Yuk main Monopoly Party bareng! Gabung ke room #${cleanCode}:`;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: `Monopoly Party — Room #${cleanCode}`,
        text,
        url,
      });
      return 'shared';
    } catch (err) {
      // User cancelled native share sheet; do not show an error
      if (err instanceof Error && err.name === 'AbortError') {
        return 'failed';
      }
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(url);
      return 'copied';
    } catch {
      return 'failed';
    }
  }
  return 'failed';
}
