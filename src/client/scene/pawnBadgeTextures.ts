import * as THREE from 'three';
import type { PawnId } from '@shared/types/game';

const badgeCache = new Map<string, THREE.CanvasTexture>();

function drawCharacterIcon(ctx: CanvasRenderingContext2D, pawnId: PawnId) {
  ctx.save();
  // Coordinates centered at (0, 0) in a roughly -34..+34 box
  switch (pawnId) {
    case 'komodo': {
      // Green Komodo face/body profile
      ctx.fillStyle = '#4c8a3f';
      ctx.beginPath();
      ctx.ellipse(-6, 8, 22, 14, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5da34c';
      ctx.beginPath();
      ctx.ellipse(10, -2, 18, 12, 0.12, 0, Math.PI * 2);
      ctx.fill();
      // Dorsal spikes
      ctx.fillStyle = '#2d5c24';
      for (const [sx, sy] of [[-16, -2], [-6, -7], [4, -9]]) {
        ctx.beginPath();
        ctx.moveTo(sx - 4, sy + 6);
        ctx.lineTo(sx, sy - 4);
        ctx.lineTo(sx + 4, sy + 6);
        ctx.closePath();
        ctx.fill();
      }
      // Eye
      ctx.fillStyle = '#fff8e6';
      ctx.beginPath();
      ctx.arc(13, -6, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1b140d';
      ctx.beginPath();
      ctx.arc(14, -6, 2.7, 0, Math.PI * 2);
      ctx.fill();
      // Forked red tongue
      ctx.strokeStyle = '#d94f4f';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(25, 2);
      ctx.lineTo(34, 4);
      ctx.moveTo(31, 3);
      ctx.lineTo(36, 0);
      ctx.stroke();
      break;
    }
    case 'ondel': {
      // Kembang kelapa vibrant starburst crown
      const cols = ['#facc15', '#ec4899', '#14b8a6', '#fb923c', '#38bdf8', '#a3e635', '#f43f5e'];
      for (let i = 0; i < cols.length; i++) {
        const a = -Math.PI + 0.35 + (i / (cols.length - 1)) * (Math.PI - 0.7);
        const fx = Math.cos(a) * 26;
        const fy = Math.sin(a) * 24 - 2;
        ctx.strokeStyle = '#7a4a20';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(fx, fy);
        ctx.stroke();
        ctx.fillStyle = cols[i];
        ctx.beginPath();
        ctx.arc(fx, fy, 6.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Red traditional dress base
      ctx.fillStyle = '#c94c3a';
      ctx.beginPath();
      ctx.moveTo(-18, 28);
      ctx.lineTo(-10, 8);
      ctx.lineTo(10, 8);
      ctx.lineTo(18, 28);
      ctx.closePath();
      ctx.fill();
      // White face
      ctx.fillStyle = '#fff9ee';
      ctx.strokeStyle = '#c94c3a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 1, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Eyes & smile
      ctx.fillStyle = '#1b140d';
      ctx.beginPath();
      ctx.arc(-4.5, -1, 2.3, 0, Math.PI * 2);
      ctx.arc(4.5, -1, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c94c3a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 3, 5.2, 0.2, Math.PI - 0.2);
      ctx.stroke();
      break;
    }
    case 'bakso': {
      // Steam wisps
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (const sx of [-10, 0, 10]) {
        ctx.beginPath();
        ctx.moveTo(sx, -14);
        ctx.quadraticCurveTo(sx + 4, -22, sx - 2, -29);
        ctx.stroke();
      }
      // Diagonal chopsticks
      ctx.strokeStyle = '#5f3c1a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-6, -4);
      ctx.lineTo(28, -24);
      ctx.moveTo(0, -1);
      ctx.lineTo(31, -15);
      ctx.stroke();
      // Meatballs peeking out
      ctx.fillStyle = '#6b3e1e';
      for (const [bx, by] of [[-10, -4], [0, -7], [10, -4]]) {
        ctx.beginPath();
        ctx.arc(bx, by, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      // White/cream porcelain bowl + red stripe (no blue!)
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#d6362a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, -2, 23, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d6362a';
      ctx.fillRect(-19, 3, 38, 5);
      // Warm orange base bar
      ctx.fillStyle = '#f07d2b';
      ctx.fillRect(-12, 20, 24, 6);
      break;
    }
    case 'becak': {
      // Teal canopy roof
      ctx.fillStyle = '#12907f';
      ctx.beginPath();
      ctx.moveTo(-24, -4);
      ctx.lineTo(-14, -22);
      ctx.lineTo(14, -22);
      ctx.lineTo(24, -4);
      ctx.closePath();
      ctx.fill();
      // Gold top ridge
      ctx.fillStyle = '#f2b705';
      ctx.fillRect(-16, -24, 32, 5);
      // Teal body + yellow seat
      ctx.fillStyle = '#17a892';
      ctx.fillRect(-20, -4, 40, 18);
      ctx.fillStyle = '#f2b705';
      ctx.fillRect(-14, 0, 28, 7);
      // Two dark wheels
      ctx.strokeStyle = '#1b140d';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(-14, 18, 9, 0, Math.PI * 2);
      ctx.arc(14, 18, 9, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'garuda': {
      // Wide dark-chocolate spread wings
      ctx.fillStyle = '#4a2810';
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(-34, -14);
      ctx.lineTo(-28, 8);
      ctx.lineTo(-8, 12);
      ctx.lineTo(8, 12);
      ctx.lineTo(28, 8);
      ctx.lineTo(34, -14);
      ctx.closePath();
      ctx.fill();
      // Gold wing shoulders
      ctx.strokeStyle = '#f2b705';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-31, -12);
      ctx.lineTo(-10, -2);
      ctx.moveTo(31, -12);
      ctx.lineTo(10, -2);
      ctx.stroke();
      // White head & chest
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#4a2810';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -1, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Gold crown
      ctx.fillStyle = '#f2b705';
      ctx.beginPath();
      ctx.moveTo(-11, -12);
      ctx.lineTo(-8, -25);
      ctx.lineTo(0, -17);
      ctx.lineTo(0, -28);
      ctx.lineTo(5, -17);
      ctx.lineTo(11, -24);
      ctx.lineTo(11, -12);
      ctx.closePath();
      ctx.fill();
      // Eyes & orange beak
      ctx.fillStyle = '#1b140d';
      ctx.beginPath();
      ctx.arc(-4.5, -2, 2.5, 0, Math.PI * 2);
      ctx.arc(4.5, -2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f07d2b';
      ctx.beginPath();
      ctx.moveTo(-4, 3);
      ctx.lineTo(4, 3);
      ctx.lineTo(0, 11);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'orangutan': {
      // Fluffy orange hair tufts
      ctx.fillStyle = '#d96f26';
      for (const [tx, ty, r] of [
        [-16, -10, 11],
        [16, -10, 11],
        [-18, 6, 11],
        [18, 6, 11],
        [0, -16, 13],
        [0, 10, 14],
      ]) {
        ctx.beginPath();
        ctx.arc(tx, ty, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Cream face
      ctx.fillStyle = '#f7ddba';
      ctx.beginPath();
      ctx.ellipse(0, 1, 15, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      // Eyes & friendly smile
      ctx.fillStyle = '#1b140d';
      ctx.beginPath();
      ctx.arc(-5.5, -4, 2.8, 0, Math.PI * 2);
      ctx.arc(5.5, -4, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7a4a20';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 5, 6.5, 0.2, Math.PI - 0.2);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

/**
 * Generates a crisp circular medallion texture for Dari Atas (Top-Down) mode:
 * thick player-colored outer ring + bright cream center + unmistakable character face.
 */
export function getTopDownPawnBadgeTexture(
  pawnId: PawnId,
  playerColor: string
): THREE.CanvasTexture {
  const key = `${pawnId}|${playerColor}`;
  const cached = badgeCache.get(key);
  if (cached) return cached;

  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;

    // Dark drop border for contrast against light cream tiles
    ctx.fillStyle = '#16110d';
    ctx.beginPath();
    ctx.arc(cx, cy, 78, 0, Math.PI * 2);
    ctx.fill();

    // Thick saturated player-color ring
    ctx.fillStyle = playerColor;
    ctx.beginPath();
    ctx.arc(cx, cy, 73, 0, Math.PI * 2);
    ctx.fill();

    // Crisp white inner separator
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, 55, 0, Math.PI * 2);
    ctx.fill();

    // Warm cream medallion background
    ctx.fillStyle = '#fff9ee';
    ctx.beginPath();
    ctx.arc(cx, cy, 51, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1.18, 1.18);
    drawCharacterIcon(ctx, pawnId);
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  badgeCache.set(key, texture);
  return texture;
}
