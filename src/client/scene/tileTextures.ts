import * as THREE from 'three';
import { GROUP_COLORS, formatRupiah } from '@shared/data/boardIndonesia';
import type { ColorGroup, TileDef } from '@shared/types/game';

const textureCache = new Map<number, THREE.CanvasTexture>();
const redrawCallbacks: Array<() => void> = [];
let fontsHooked = false;

function ensureFontsRedraw() {
  if (fontsHooked || typeof document === 'undefined' || !('fonts' in document)) return;
  fontsHooked = true;
  void document.fonts.ready.then(() => {
    for (const fn of redrawCallbacks) fn();
  });
}

function getPatternForGroup(group?: ColorGroup | 'transport' | 'utility'): 'stripes' | 'zigzag' | 'dots' {
  if (!group) return 'dots';
  if (group === 'brown' || group === 'red' || group === 'darkBlue' || group === 'transport') {
    return 'stripes';
  }
  if (group === 'pink' || group === 'yellow') return 'zigzag';
  return 'dots';
}

function drawTileCanvas(
  ctx: CanvasRenderingContext2D,
  tile: TileDef,
  W: number,
  H: number
) {
  const isCorner =
    tile.type === 'go' ||
    tile.type === 'jail' ||
    tile.type === 'freeParking' ||
    tile.type === 'goToJail';

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2);

  // Warm cream cardboard base
  ctx.fillStyle = isCorner ? '#ffedb8' : '#fff8e6';
  ctx.fillRect(-W / 2, -H / 2, W, H);

  ctx.strokeStyle = '#d9c49a';
  ctx.lineWidth = 4;
  ctx.strokeRect(-W / 2 + 2, -H / 2 + 2, W - 4, H - 4);

  const stripColor =
    tile.group
      ? GROUP_COLORS[tile.group]
      : tile.type === 'transport'
      ? '#33415e'
      : tile.type === 'utility'
      ? '#12907f'
      : null;

  const stripH = H * 0.2;

  if (stripColor) {
    ctx.fillStyle = stripColor;
    ctx.fillRect(-W / 2, -H / 2, W, stripH);

    // Distinct non-color pattern overlay for accessibility
    ctx.save();
    ctx.beginPath();
    ctx.rect(-W / 2, -H / 2, W, stripH);
    ctx.clip();
    const pat = getPatternForGroup(
      tile.group ?? (tile.type === 'transport' ? 'transport' : 'utility')
    );

    if (pat === 'dots') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      for (let x = -W / 2 + 14; x < W / 2; x += 30) {
        for (let y = -H / 2 + 14; y < -H / 2 + stripH; y += 26) {
          ctx.beginPath();
          ctx.arc(x, y, 4.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 6;
      for (let x = -W; x < W; x += 30) {
        ctx.beginPath();
        if (pat === 'stripes') {
          ctx.moveTo(x, -H / 2 + stripH);
          ctx.lineTo(x + 26, -H / 2);
        } else {
          ctx.moveTo(x, -H / 2 + stripH);
          ctx.lineTo(x + 15, -H / 2 + 5);
          ctx.lineTo(x + 30, -H / 2 + stripH);
        }
        ctx.stroke();
      }
    }
    ctx.restore();

    ctx.fillStyle = 'rgba(42, 28, 16, 0.25)';
    ctx.fillRect(-W / 2, -H / 2 + stripH - 3, W, 3);
  }

  // Top row tiles (20..29) are rotated 180° on the board; flip only the text/icon body
  // inside the cream area so city names & prices read right-side up from Diorama & Dari Atas
  // while keeping the color strip & Joglo houses on the inner edge.
  const flipContentUpright = tile.index >= 20 && tile.index <= 29;
  const isSideOrTop = tile.index >= 11 && tile.index <= 39;

  ctx.save();
  if (flipContentUpright) {
    const contentMidY = stripColor ? stripH / 2 : 0;
    ctx.translate(0, contentMidY);
    ctx.rotate(Math.PI);
    ctx.translate(0, -contentMidY);
  }

  // Tile name — crisp high-contrast lettering readable on all 4 edges
  const label = tile.shortName;
  ctx.fillStyle = isCorner ? '#8f2517' : '#100702';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const words = label.split(' ');
  let lines = [label];
  if (label.length > 8 && words.length > 1) {
    let best: { score: number; lines: string[] } | null = null;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(' ');
      const b = words.slice(i).join(' ');
      const score = Math.max(a.length, b.length);
      if (!best || score < best.score) best = { score, lines: [a, b] };
    }
    if (best) lines = best.lines;
  }

  let size = isCorner ? 60 : isSideOrTop ? 58 : 54;
  const minFont = isSideOrTop ? 34 : 30;
  const setFont = (s: number) => {
    ctx.font = `800 ${s}px "Baloo 2", "Plus Jakarta Sans", sans-serif`;
  };
  setFont(size);
  while (size > minFont && Math.max(...lines.map((l) => ctx.measureText(l).width)) > W - 14) {
    size -= 2;
    setFont(size);
  }
  const contentTop = stripColor ? -H / 2 + stripH : -H / 2;
  const nameY = contentTop + (stripColor ? size * 0.72 : size * 0.88);
  lines.forEach((line, idx) => {
    ctx.fillText(line, 0, nameY + idx * (size * 1.0));
  });

  // Vector canvas icons for special tiles (zero raw emoji)
  const iconY = isCorner ? H * 0.08 : stripColor ? H * 0.14 : H * 0.08;
  ctx.save();
  ctx.translate(0, iconY);

  if (tile.type === 'chance') {
    ctx.rotate(-0.1);
    ctx.fillStyle = '#c94c3a';
    drawRoundedRect(ctx, -34, -46, 68, 92, 10);
    ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.font = '800 62px "Baloo 2", sans-serif';
    ctx.fillText('?', 0, 5);
  } else if (tile.type === 'community') {
    ctx.fillStyle = '#2e9e6b';
    drawRoundedRect(ctx, -46, -30, 92, 60, 10);
    ctx.fill();
    ctx.fillStyle = '#1f7049';
    ctx.fillRect(-46, -14, 92, 9);
    ctx.fillStyle = '#f2b705';
    ctx.beginPath();
    ctx.arc(0, 10, 14, 0, Math.PI * 2);
    ctx.fill();
  } else if (tile.type === 'tax') {
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.moveTo(0, -46);
    ctx.lineTo(38, -28);
    ctx.lineTo(38, 2);
    ctx.quadraticCurveTo(38, 34, 0, 50);
    ctx.quadraticCurveTo(-38, 34, -38, 2);
    ctx.lineTo(-38, -28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff3d6';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-17, 2);
    ctx.lineTo(-5, 15);
    ctx.lineTo(19, -14);
    ctx.stroke();
  } else if (tile.type === 'transport') {
    ctx.fillStyle = '#c94c3a';
    ctx.beginPath();
    ctx.moveTo(-50, 22);
    ctx.quadraticCurveTo(6, 12, 38, -18);
    ctx.lineTo(50, -36);
    ctx.quadraticCurveTo(54, -2, 34, 20);
    ctx.quadraticCurveTo(0, 38, -50, 34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff3d6';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-34, 20);
    ctx.quadraticCurveTo(8, 10, 34, -14);
    ctx.stroke();
    ctx.fillStyle = '#33415e';
    ctx.beginPath();
    ctx.arc(-26, 44, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(22, 44, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (tile.type === 'utility') {
    ctx.fillStyle = '#f2b705';
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(14, -50);
    ctx.lineTo(-30, 14);
    ctx.lineTo(-2, 14);
    ctx.lineTo(-14, 50);
    ctx.lineTo(34, -14);
    ctx.lineTo(4, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (tile.type === 'go') {
    ctx.strokeStyle = '#5f3c1a';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-28, 48);
    ctx.lineTo(-28, -48);
    ctx.stroke();
    ctx.fillStyle = '#c94c3a';
    ctx.beginPath();
    ctx.moveTo(-28, -48);
    ctx.quadraticCurveTo(10, -60, 42, -46);
    ctx.quadraticCurveTo(10, -34, -28, -38);
    ctx.closePath();
    ctx.fill();
  } else if (tile.type === 'jail') {
    ctx.strokeStyle = '#33415e';
    ctx.lineWidth = 8;
    ctx.strokeRect(-38, -42, 76, 84);
    ctx.beginPath();
    for (const x of [-18, 0, 18]) {
      ctx.moveTo(x, -42);
      ctx.lineTo(x, 42);
    }
    ctx.stroke();
  } else if (tile.type === 'freeParking') {
    ctx.strokeStyle = '#2e9e6b';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 22, 44, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#f2b705';
    ctx.beginPath();
    ctx.arc(0, -8, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-48, 44);
    ctx.lineTo(48, 44);
    ctx.stroke();
  } else if (tile.type === 'goToJail') {
    ctx.fillStyle = '#33415e';
    ctx.beginPath();
    ctx.arc(0, -22, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-42, 48);
    ctx.quadraticCurveTo(-32, 6, 0, 6);
    ctx.quadraticCurveTo(32, 6, 42, 48);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f2b705';
    drawRoundedRect(ctx, -18, -30, 36, 12, 5);
    ctx.fill();
  }
  ctx.restore();

  // Bottom price or corner note — bolder and higher contrast for oblique side/top edges
  ctx.fillStyle = '#281405';
  if (tile.price) {
    ctx.font = `800 ${isSideOrTop ? 45 : 42}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(formatRupiah(tile.price), 0, H / 2 - 34);
  } else if (tile.taxAmount) {
    ctx.font = '800 36px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Bayar ${formatRupiah(tile.taxAmount)}`, 0, H / 2 - 34);
  } else if (tile.type === 'go' && tile.subtitle) {
    ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Lewat ${tile.subtitle}`, 0, H / 2 - 32);
  } else if (tile.type === 'jail') {
    ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Cuma mampir', 0, H / 2 - 32);
  } else if (tile.type === 'freeParking') {
    ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Istirahat aman', 0, H / 2 - 32);
  } else if (tile.type === 'goToJail') {
    ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Langsung ke sel', 0, H / 2 - 32);
  }

  ctx.restore();
  ctx.restore();
}

export function getTileTexture(tile: TileDef): THREE.CanvasTexture {
  const cached = textureCache.get(tile.index);
  if (cached) return cached;

  ensureFontsRedraw();

  const isCorner =
    tile.type === 'go' ||
    tile.type === 'jail' ||
    tile.type === 'freeParking' ||
    tile.type === 'goToJail';

  const canvas = document.createElement('canvas');
  canvas.width = isCorner ? 340 : 280;
  canvas.height = isCorner ? 340 : 410;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const redraw = () => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawTileCanvas(ctx, tile, canvas.width, canvas.height);
    texture.needsUpdate = true;
  };
  redraw();
  redrawCallbacks.push(redraw);

  textureCache.set(tile.index, texture);
  return texture;
}

export interface BoardTileAtlas {
  texture: THREE.CanvasTexture;
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
  atlasW: number;
  atlasH: number;
}

let cachedAtlas: BoardTileAtlas | null = null;

/**
 * Packs all 40 board tiles into a single 2048x1920 CanvasTexture atlas so the
 * entire 40-tile board renders in 1 draw call instead of 40.
 */
export function getBoardTileAtlas(tiles: readonly TileDef[]): BoardTileAtlas {
  if (cachedAtlas) return cachedAtlas;
  ensureFontsRedraw();

  const cols = 8;
  const rows = 5;
  const cellW = 256;
  const cellH = 384;
  const atlasW = cols * cellW;
  const atlasH = rows * cellH;

  const canvas = document.createElement('canvas');
  canvas.width = atlasW;
  canvas.height = atlasH;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const redraw = () => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, atlasW, atlasH);
    for (let i = 0; i < tiles.length; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      ctx.save();
      ctx.translate(col * cellW, row * cellH);
      ctx.beginPath();
      ctx.rect(0, 0, cellW, cellH);
      ctx.clip();
      drawTileCanvas(ctx, tiles[i], cellW, cellH);
      ctx.restore();
    }
    texture.needsUpdate = true;
  };

  redraw();
  redrawCallbacks.push(redraw);

  cachedAtlas = { texture, cols, rows, cellW, cellH, atlasW, atlasH };
  return cachedAtlas;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
