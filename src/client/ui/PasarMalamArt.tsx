import { useEffect, useRef, useState } from 'react';
import type { PawnId } from '@shared/types/game';

export function CharacterAvatar({
  pawnId,
  className = 'w-full h-full',
}: {
  pawnId: PawnId;
  className?: string;
}) {
  switch (pawnId) {
    case 'komodo':
      return (
        <svg viewBox="0 0 100 100" role="img" aria-label="Komo Komodo" className={className}>
          <path
            d="M14 78 Q2 70 8 58 Q13 48 24 52"
            fill="none"
            stroke="#4c8a3f"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <ellipse cx="48" cy="66" rx="30" ry="15" fill="#5da34c" />
          <path d="M66 58 L92 62 Q97 63 95 68 Q93 73 86 72 L64 72 Z" fill="#6cb45a" />
          <circle cx="72" cy="57" r="4.5" fill="#fff" />
          <circle cx="73" cy="57" r="2.2" fill="#22301c" />
          <path d="M28 54 l6 -9 6 8 M42 51 l6 -9 6 8 M56 51 l6 -8 5 8" fill="#3d7a33" />
          <path
            d="M30 78 l-4 10 M44 80 l-2 10 M62 79 l3 9"
            stroke="#4c8a3f"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <ellipse cx="50" cy="70" rx="20" ry="8" fill="#8fce7d" opacity=".65" />
        </svg>
      );
    case 'ondel':
      return (
        <svg viewBox="0 0 100 100" role="img" aria-label="Oni Ondel-Ondel" className={className}>
          <circle cx="50" cy="14" r="8" fill="#f2b705" />
          <circle cx="34" cy="19" r="7.5" fill="#c94c3a" />
          <circle cx="66" cy="19" r="7.5" fill="#12907f" />
          <circle cx="24" cy="30" r="6.5" fill="#f07d2b" />
          <circle cx="76" cy="30" r="6.5" fill="#2b6cb0" />
          <circle cx="42" cy="10" r="6" fill="#e56aa0" />
          <circle cx="58" cy="10" r="6" fill="#7ac74f" />
          <ellipse cx="50" cy="38" rx="15" ry="17" fill="#fff3d6" />
          <circle cx="44" cy="35" r="2.6" fill="#2a1c10" />
          <circle cx="56" cy="35" r="2.6" fill="#2a1c10" />
          <path
            d="M42 46 Q50 52 58 46"
            fill="none"
            stroke="#c94c3a"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="39" cy="42" r="3.4" fill="#f2a49a" />
          <circle cx="61" cy="42" r="3.4" fill="#f2a49a" />
          <path d="M36 52 L64 52 L76 94 L24 94 Z" fill="#c94c3a" />
          <path d="M30 72 Q40 62 50 72 Q60 62 70 72" fill="none" stroke="#f2b705" strokeWidth="4" />
          <path d="M27 84 Q38 74 50 84 Q62 74 73 84" fill="none" stroke="#7fd1c0" strokeWidth="4" />
          <path
            d="M36 58 L20 72 M64 58 L80 72"
            stroke="#a83a2b"
            strokeWidth="7"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'bakso':
      return (
        <svg viewBox="0 0 100 100" role="img" aria-label="Gerobak Bakso" className={className}>
          <path
            d="M38 12 q4 -6 0 -10 M52 12 q4 -6 0 -10"
            stroke="#b9c6de"
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M58 8 L84 2 M62 14 L88 10"
            stroke="#8a5a2b"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          <path d="M22 22 h44 a4 4 0 0 1 -4 12 h-36 a4 4 0 0 1 -4 -12z" fill="#2b6cb0" />
          <circle cx="36" cy="20" r="6" fill="#e8dcc4" />
          <circle cx="50" cy="19" r="6.5" fill="#d9c8a8" />
          <circle cx="44" cy="15" r="5" fill="#efe3c8" />
          <path d="M14 44 L74 44 L68 34 L20 34 Z" fill="#12907f" />
          <rect x="18" y="44" width="52" height="30" rx="4" fill="#f07d2b" />
          <rect x="24" y="50" width="18" height="14" rx="2" fill="#ffe9b0" />
          <circle cx="58" cy="57" r="7" fill="#fff3d6" />
          <circle cx="58" cy="57" r="3.4" fill="#c94c3a" />
          <circle cx="34" cy="82" r="11" fill="#2a1c10" />
          <circle cx="34" cy="82" r="4.5" fill="#f2b705" />
          <path d="M62 74 l8 14" stroke="#5f3c1a" strokeWidth="4" strokeLinecap="round" />
          <circle cx="86" cy="42" r="8" fill="#f0c297" />
          <path d="M78 38 a8 8 0 0 1 16 0z" fill="#c94c3a" />
          <path
            d="M84 50 L80 72 M80 56 L70 50"
            stroke="#2e9e6b"
            strokeWidth="7"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M80 72 l-3 16 M80 72 l8 14"
            stroke="#33415e"
            strokeWidth="6"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'becak':
      return (
        <svg viewBox="0 0 100 100" role="img" aria-label="Becak Ceria" className={className}>
          <path d="M14 44 L46 16 L62 44 Z" fill="#12907f" />
          <path d="M20 44 h40 l-4 16 h-32z" fill="#17a892" />
          <rect x="26" y="48" width="26" height="9" rx="3" fill="#f2b705" />
          <circle cx="26" cy="78" r="11" fill="none" stroke="#2a1c10" strokeWidth="4" />
          <circle cx="58" cy="82" r="8" fill="none" stroke="#2a1c10" strokeWidth="4" />
          <path
            d="M58 82 L72 58 M72 58 h8"
            stroke="#5f3c1a"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
          <circle cx="82" cy="52" r="4" fill="#f2b705" />
          <circle cx="74" cy="34" r="8" fill="#f0c297" />
          <path d="M66 32 a8 8 0 0 1 16 0z" fill="#f2b705" />
          <path
            d="M74 42 L70 60 M72 48 L82 54"
            stroke="#c94c3a"
            strokeWidth="7"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M70 60 l-8 12 M70 60 l6 14"
            stroke="#33415e"
            strokeWidth="6"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'garuda':
      return (
        <svg viewBox="0 0 100 100" role="img" aria-label="Gara Garuda" className={className}>
          <path d="M46 44 Q16 18 4 26 Q14 40 10 48 Q24 48 26 58 Q38 54 46 60Z" fill="#8a5a2b" />
          <path d="M54 44 Q84 18 96 26 Q86 40 90 48 Q76 48 74 58 Q62 54 54 60Z" fill="#8a5a2b" />
          <ellipse cx="50" cy="62" rx="14" ry="20" fill="#a06a33" />
          <ellipse cx="50" cy="64" rx="9" ry="15" fill="#fffaf0" />
          <path d="M42 80 l8 12 8 -12 l-3 12 h-10z" fill="#7a4a20" />
          <circle cx="50" cy="36" r="12" fill="#fffaf0" />
          <path d="M40 28 l4 -10 6 7 6 -7 4 10 q-10 -5 -20 0z" fill="#f2b705" />
          <circle cx="45.5" cy="35" r="2.2" fill="#2a1c10" />
          <circle cx="54.5" cy="35" r="2.2" fill="#2a1c10" />
          <path d="M44 41 Q50 38 56 41 L50 50Z" fill="#f07d2b" />
        </svg>
      );
    case 'orangutan':
    default:
      return (
        <svg viewBox="0 0 100 100" role="img" aria-label="Uta Orangutan" className={className}>
          <path
            d="M28 44 Q10 62 12 88"
            fill="none"
            stroke="#c25e1e"
            strokeWidth="11"
            strokeLinecap="round"
          />
          <path
            d="M72 44 Q90 62 88 88"
            fill="none"
            stroke="#c25e1e"
            strokeWidth="11"
            strokeLinecap="round"
          />
          <ellipse cx="50" cy="66" rx="19" ry="24" fill="#d96f26" />
          <ellipse cx="50" cy="72" rx="12" ry="15" fill="#f0a35e" />
          <circle cx="50" cy="34" r="21" fill="#e07b2e" />
          <circle cx="33" cy="26" r="9" fill="#e07b2e" />
          <circle cx="67" cy="26" r="9" fill="#e07b2e" />
          <circle cx="50" cy="18" r="10" fill="#e07b2e" />
          <ellipse cx="50" cy="38" rx="13" ry="12" fill="#f7ddba" />
          <circle cx="45" cy="35" r="2.3" fill="#2a1c10" />
          <circle cx="55" cy="35" r="2.3" fill="#2a1c10" />
          <ellipse cx="50" cy="43" rx="5.5" ry="3.6" fill="#eecfa5" />
          <path d="M78 84 q12 -2 14 -14 q-12 2 -16 10z" fill="#f2b705" />
          <path
            d="M40 88 l-3 8 M60 88 l3 8"
            stroke="#c25e1e"
            strokeWidth="8"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

const LIGHT_COLORS = ['#f2b705', '#f07d2b', '#e56aa0', '#7fd1c0', '#f6e27a', '#ff8a70'];

export function FestivalLights() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1100);

  useEffect(() => {
    const update = () => {
      if (ref.current) {
        setWidth(Math.max(320, ref.current.clientWidth));
      }
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const count = Math.max(10, Math.round(width / 64));
  const bulbs = Array.from({ length: count + 1 }, (_, k) => {
    const t = k / count;
    const x = t * width;
    const y = 6 + Math.sin(t * Math.PI) * 26;
    const color = LIGHT_COLORS[k % LIGHT_COLORS.length];
    return { k, x, y, color };
  });

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="relative h-[50px] -mx-4 sm:-mx-5 pointer-events-none select-none overflow-visible"
    >
      <svg
        viewBox={`0 0 ${width} 54`}
        preserveAspectRatio="none"
        className="w-full h-full block overflow-visible"
      >
        <path
          d={`M0 6 Q ${width / 2} 56 ${width} 6`}
          fill="none"
          stroke="#0a1830"
          strokeWidth="2.4"
        />
        {bulbs.map((b) => (
          <g key={b.k}>
            <line x1={b.x} y1={b.y} x2={b.x} y2={b.y + 7} stroke="#0a1830" strokeWidth="2" />
            <circle cx={b.x} cy={b.y + 12} r="9" fill={b.color} opacity="0.22" />
            <circle cx={b.x} cy={b.y + 12} r="5" fill={b.color} />
          </g>
        ))}
      </svg>
    </div>
  );
}

export function CitySkylineSVG({ color }: { color: string }) {
  return (
    <svg
      viewBox="0 0 400 128"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="w-full h-full block"
    >
      <rect width="400" height="128" fill="#10294e" />
      <circle cx="338" cy="30" r="15" fill="#f6e27a" />
      <circle cx="52" cy="24" r="2.6" fill="#fff3d6" />
      <circle cx="120" cy="14" r="2" fill="#fff3d6" />
      <circle cx="210" cy="26" r="2.4" fill="#fff3d6" />
      <circle cx="286" cy="12" r="2" fill="#fff3d6" />
      <path
        d="M0 128 V84 h34 V62 h26 v22 h22 V48 h30 v36 h26 V70 h24 v14 h30 V40 h28 v44 h26 V64 h24 v20 h28 V54 h30 v30 h26 V74 h20 v54z"
        fill={color}
      />
      <g fill="#ffe9b0">
        <rect x="44" y="72" width="7" height="9" />
        <rect x="94" y="60" width="7" height="9" />
        <rect x="104" y="78" width="7" height="9" />
        <rect x="202" y="54" width="7" height="9" />
        <rect x="212" y="72" width="7" height="9" />
        <rect x="262" y="76" width="7" height="9" />
        <rect x="308" y="66" width="7" height="9" />
        <rect x="150" y="82" width="7" height="9" />
      </g>
      <path d="M0 128 h400" stroke="#0b1e3a" strokeWidth="4" />
    </svg>
  );
}

export function RefereeCatSVG({
  deck = 'chance',
  className = 'w-20 h-20',
}: {
  deck?: 'chance' | 'community';
  className?: string;
}) {
  const cardBg = deck === 'chance' ? '#c94c3a' : '#2e9e6b';
  const cardMark = deck === 'chance' ? '?' : 'Rp';
  return (
    <svg viewBox="0 0 110 100" role="img" aria-label="Kucing Wasit" className={className}>
      {/* Tail */}
      <path
        d="M24 72 Q10 66 12 48 Q14 38 22 40"
        fill="none"
        stroke="#e07b2e"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <circle cx="22" cy="40" r="4.5" fill="#ffe3c2" />
      {/* Body */}
      <ellipse cx="44" cy="70" rx="22" ry="22" fill="#f08c2e" />
      <ellipse cx="44" cy="74" rx="13" ry="15" fill="#ffe3c2" />
      {/* Head + Ears */}
      <polygon points="28,36 24,14 40,26" fill="#f08c2e" />
      <polygon points="29,33 27,20 37,27" fill="#f2a49a" />
      <polygon points="60,36 64,14 48,26" fill="#f08c2e" />
      <polygon points="59,33 61,20 51,27" fill="#f2a49a" />
      <circle cx="44" cy="40" r="19" fill="#f08c2e" />
      {/* Forehead stripes */}
      <path d="M39 24 v6 M44 22 v7 M49 24 v6" stroke="#c25e1e" strokeWidth="2.5" strokeLinecap="round" />
      {/* Face */}
      <circle cx="37" cy="40" r="2.8" fill="#2a1c10" />
      <circle cx="51" cy="40" r="2.8" fill="#2a1c10" />
      <ellipse cx="44" cy="46" rx="3.2" ry="2.2" fill="#d94f6a" />
      {/* Whistle */}
      <rect x="40" y="55" width="9" height="6" rx="2" fill="#33415e" />
      {/* Card held in right paw */}
      <g transform="translate(66 26) rotate(10)">
        <rect x="0" y="0" width="32" height="44" rx="5" fill={cardBg} stroke="#fff3d6" strokeWidth="2" />
        <text
          x="16"
          y="29"
          textAnchor="middle"
          fill="#fff3d6"
          fontSize={deck === 'chance' ? '26' : '15'}
          fontWeight="800"
          fontFamily="Baloo 2, sans-serif"
        >
          {cardMark}
        </text>
      </g>
    </svg>
  );
}

export type WebGLTier = 'none' | 'software' | 'hardware';

let cachedWebGLTier: WebGLTier | null = null;

export function detectWebGLTier(): WebGLTier {
  if (cachedWebGLTier !== null) return cachedWebGLTier;
  if (typeof window === 'undefined') return 'hardware';
  try {
    const canvas = document.createElement('canvas');
    const opts = { failIfMajorPerformanceCaveat: false };
    const gl = (canvas.getContext('webgl2', opts) ||
      canvas.getContext('webgl', opts) ||
      canvas.getContext('experimental-webgl', opts)) as WebGLRenderingContext | null;
    if (!gl) {
      cachedWebGLTier = 'none';
      return cachedWebGLTier;
    }
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = String(
      dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) ?? ''
    );
    cachedWebGLTier = /swiftshader|llvmpipe|softpipe|software|basic render driver|mesa offscreen/i.test(
      renderer
    )
      ? 'software'
      : 'hardware';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return cachedWebGLTier;
  } catch {
    cachedWebGLTier = 'none';
    return 'none';
  }
}

export function detectWebGLSupport(): boolean {
  return detectWebGLTier() !== 'none';
}

export function WebGLFallback({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <div className="absolute inset-0 grid place-items-center text-center p-7 text-[color:var(--muted)] leading-relaxed">
      <div className="max-w-sm">
        <b className="block font-display text-[length:var(--text-heading)] text-[color:var(--cream)] mb-1.5">
          {title}
        </b>
        <p className="text-[length:var(--text-body)]">{message}</p>
      </div>
    </div>
  );
}
