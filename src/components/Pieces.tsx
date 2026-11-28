/**
 * Custom "chunky 2.5D" piece set. Every piece is a single clockwise-wound
 * path (union of rounded primitives) so it can double as its own clip-path
 * for the cel-shaded side shade and highlight.
 */
import type { PieceSymbol, Color } from 'chess.js';

const c = (cx: number, cy: number, r: number) => `M${cx - r},${cy} a${r},${r} 0 1,1 ${2 * r},0 a${r},${r} 0 1,1 ${-2 * r},0 Z`;
const rr = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r},${y} H${x + w - r} A${r},${r} 0 0 1 ${x + w},${y + r} V${y + h - r} A${r},${r} 0 0 1 ${x + w - r},${y + h} H${x + r} A${r},${r} 0 0 1 ${x},${y + h - r} V${y + r} A${r},${r} 0 0 1 ${x + r},${y} Z`;

const BASE = rr(20, 74, 60, 15, 7);

export const PIECE_PATHS: Record<PieceSymbol, string> = {
  p: [rr(24, 74, 52, 15, 7), 'M33,77 C33,63 39,57 43,52 L57,52 C61,57 67,63 67,77 Z', rr(35, 47, 30, 9, 4.5), c(50, 35, 14.5)].join(' '),
  r: [BASE, 'M29,77 L32,44 L68,44 L71,77 Z', rr(25, 29, 50, 18, 5), rr(25, 17, 13, 16, 3.5), rr(43.5, 17, 13, 16, 3.5), rr(62, 17, 13, 16, 3.5)].join(' '),
  n: [
    rr(21, 74, 58, 15, 7),
    'M31,77 C29,63 35,54 43,47 C37,45 30,47 24,52 C18,48 18,41 22,35 C28,26 37,18 49,15 L52,6 L59,15 C73,19 81,35 79,55 C78,65 75,72 73,77 Z',
  ].join(' '),
  b: [rr(23, 74, 54, 15, 7), 'M33,77 C31,65 37,59 41,56 L59,56 C63,59 69,65 67,77 Z', rr(33, 49, 34, 9, 4.5), 'M50,15 C65,25 67,37 63,45 C61,49 57,51 50,51 C43,51 39,49 37,45 C33,37 35,25 50,15 Z', c(50, 12, 6.5)].join(' '),
  q: [BASE, 'M30,77 C30,63 36,53 38,48 L62,48 C64,53 70,63 70,77 Z', rr(31, 43, 38, 9, 4.5), 'M31,47 L23,22 L38,35 L50,16 L62,35 L77,22 L69,47 Z', c(23, 20, 5.5), c(50, 13, 5.5), c(77, 20, 5.5)].join(' '),
  k: [BASE, 'M30,77 C30,63 34,52 36,47 L64,47 C66,52 70,63 70,77 Z', rr(31, 42, 38, 9, 4.5), 'M33,46 C25,35 33,24 44,29 C46,25 54,25 56,29 C67,24 75,35 67,46 Z', rr(45.5, 5, 9, 24, 3.5), rr(38.5, 10, 23, 8.5, 3.5)].join(' '),
};

/** Extra detail strokes per piece (drawn in the shade colour). */
const DETAILS: Record<PieceSymbol, string> = {
  p: '',
  r: 'M33,47 H67',
  n: 'M26,44 L30,42 M60,24 C67,32 70,43 68,58',
  b: 'M55,25 L46,38',
  q: 'M36,62 H64',
  k: 'M36,62 H64',
};

export const PIECE_THEME = {
  w: { base: '#e2e8f0', shade: '#b3c2d4', hi: '#ffffff', rim: '#7b8ca3', detail: '#93a4ba' },
  b: { base: '#3d4c59', shade: '#2c3843', hi: '#6b7f92', rim: '#7d8ea3', detail: '#1f2a33' },
};

const TYPES: PieceSymbol[] = ['p', 'n', 'b', 'r', 'q', 'k'];

/** Render once at the app root: clip paths + one symbol per piece. */
export function PieceSprite() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
      <defs>
        {TYPES.map((t) => (
          <clipPath id={`clip-${t}`} key={t}>
            <path d={PIECE_PATHS[t]} />
          </clipPath>
        ))}
        {(['w', 'b'] as Color[]).flatMap((col) =>
          TYPES.map((t) => {
            const th = PIECE_THEME[col];
            return (
              <symbol id={`pc-${col}${t}`} viewBox="0 0 100 100" key={col + t}>
                <ellipse cx="50" cy="90" rx="31" ry="5" fill="#000" opacity="0.32" />
                <path d={PIECE_PATHS[t]} fill={th.rim} stroke={th.rim} strokeWidth={col === 'b' ? 7.5 : 6} strokeLinejoin="round" />
                <path d={PIECE_PATHS[t]} fill={th.base} />
                <g clipPath={`url(#clip-${t})`}>
                  {/* cel shade: right side + base band */}
                  <path d="M56,0 C62,30 60,60 66,100 L100,100 L100,0 Z" fill={th.shade} />
                  <rect x="0" y="82" width="100" height="18" fill={th.shade} opacity="0.7" />
                  {/* highlight stripe on the left */}
                  <path d="M30,8 C26,30 28,58 33,86 L39,86 C35,58 34,30 38,8 Z" fill={th.hi} opacity={col === 'w' ? 0.75 : 0.45} />
                </g>
                {DETAILS[t] && <path d={DETAILS[t]} fill="none" stroke={th.detail} strokeWidth="3.2" strokeLinecap="round" />}
                {t === 'n' && <circle cx="47" cy="30" r="3.8" fill={col === 'w' ? '#334155' : '#a8b8c8'} />}
              </symbol>
            );
          }),
        )}
      </defs>
    </svg>
  );
}

export function PieceIcon({ type, color, size, className, style }: { type: PieceSymbol; color: Color; size?: number | string; className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} style={style} aria-label={`${color === 'w' ? 'white' : 'black'} ${type}`}>
      <use href={`#pc-${color}${type}`} />
    </svg>
  );
}
