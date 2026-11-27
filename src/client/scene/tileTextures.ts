import * as THREE from 'three';
import { GROUP_COLORS } from '@shared/data/boardIndonesia';
import type { TileDef } from '@shared/types/game';

const textureCache = new Map<number, THREE.CanvasTexture>();

const SPECIAL_EMOJI: Record<string, string> = {
  go: 'GO!',
  chance: '?',
  community: '★',
  tax: 'Rp',
  jail: 'SEL',
  freeParking: 'P',
  goToJail: '!',
  transport: '🚆',
  utility: '⚡',
};

export function getTileTexture(tile: TileDef): THREE.CanvasTexture {
  const cached = textureCache.get(tile.index);
  if (cached) return cached;

  const isCorner =
    tile.type === 'go' ||
    tile.type === 'jail' ||
    tile.type === 'freeParking' ||
    tile.type === 'goToJail';

  const w = isCorner ? 256 : 192;
  const h = isCorner ? 256 : 300;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm ivory clay surface
  ctx.fillStyle = '#FFF9EE';
  ctx.fillRect(0, 0, w, h);

  // Subtle rounded inner border
  ctx.strokeStyle = '#E5D3B3';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  if (tile.type === 'property' && tile.group) {
    // Top color banner
    const bannerH = 68;
    ctx.fillStyle = GROUP_COLORS[tile.group];
    ctx.fillRect(6, 6, w - 12, bannerH);

    // Gloss highlight on color strip
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(6, 6, w - 12, 16);

    // City name
    ctx.fillStyle = '#1E293B';
    ctx.font = '700 24px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    wrapCenterText(ctx, tile.shortName, w / 2, 138, w - 24, 28);

    // Price pill
    if (tile.price) {
      ctx.fillStyle = '#FEF3C7';
      roundRect(ctx, 28, h - 64, w - 56, 40, 14);
      ctx.fill();
      ctx.fillStyle = '#92400E';
      ctx.font = '800 22px Nunito, sans-serif';
      ctx.fillText(`Rp ${tile.price}K`, w / 2, h - 43);
    }
  } else if (isCorner) {
    const bgMap: Record<string, string> = {
      go: '#DCFCE7',
      jail: '#F1F5F9',
      freeParking: '#FEF9C3',
      goToJail: '#FEE2E2',
    };
    const fgMap: Record<string, string> = {
      go: '#15803D',
      jail: '#334155',
      freeParking: '#A16207',
      goToJail: '#B91C1C',
    };
    ctx.fillStyle = bgMap[tile.type] ?? '#FFF9EE';
    ctx.fillRect(6, 6, w - 12, h - 12);

    ctx.fillStyle = fgMap[tile.type] ?? '#1E293B';
    ctx.font = '700 44px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(SPECIAL_EMOJI[tile.type] ?? '', w / 2, h * 0.4);

    ctx.font = '700 24px Fredoka, sans-serif';
    wrapCenterText(ctx, tile.shortName, w / 2, h * 0.68, w - 28, 26);

    if (tile.subtitle) {
      ctx.font = '800 20px Nunito, sans-serif';
      ctx.fillText(tile.subtitle, w / 2, h * 0.85);
    }
  } else {
    const badgeColor: Record<string, string> = {
      chance: '#FB923C',
      community: '#38BDF8',
      tax: '#F43F5E',
      transport: '#475569',
      utility: '#FACC15',
    };

    ctx.fillStyle = badgeColor[tile.type] ?? '#94A3B8';
    ctx.beginPath();
    ctx.arc(w / 2, 74, 38, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = tile.type === 'utility' ? '#1E293B' : '#FFFFFF';
    ctx.font = '700 34px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(SPECIAL_EMOJI[tile.type] ?? '•', w / 2, 75);

    ctx.fillStyle = '#1E293B';
    ctx.font = '700 23px Fredoka, Nunito, sans-serif';
    wrapCenterText(ctx, tile.shortName, w / 2, 165, w - 24, 26);

    const sub = tile.price ? `Rp ${tile.price}K` : tile.subtitle ?? '';
    if (sub) {
      ctx.fillStyle = '#475569';
      ctx.font = '800 21px Nunito, sans-serif';
      ctx.fillText(sub, w / 2, h - 42);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  textureCache.set(tile.index, texture);
  return texture;
}

function wrapCenterText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const startY = y - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, idx) => {
    ctx.fillText(line, x, startY + idx * lineHeight);
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
