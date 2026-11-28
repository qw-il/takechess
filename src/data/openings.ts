import { COURSES } from './openingCourses';

export interface Opening {
  id: string;
  name: string;
  eco: string;
  moves: string[]; // SAN
  side: 'w' | 'b'; // the side that typically "owns" this opening
  idea: string;
}

export const OPENINGS: Opening[] = [
  { id: 'italian', name: 'Italian Game', eco: 'C50', side: 'w', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3'], idea: 'Quick development, aim the bishop at f7, then build slowly with c3 and d3 before d4.' },
  { id: 'ruy-lopez', name: 'Ruy Lopez', eco: 'C84', side: 'w', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7'], idea: 'Pressure the e5 pawn indirectly by attacking its defender; long-term central squeeze.' },
  { id: 'sicilian-najdorf', name: 'Sicilian Defense: Najdorf', eco: 'B90', side: 'b', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'], idea: 'Asymmetry and counterplay: Black uses the half-open c-file and a flexible ...e5 or ...e6 setup.' },
  { id: 'sicilian-dragon', name: 'Sicilian Defense: Dragon', eco: 'B70', side: 'b', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6'], idea: 'The fianchettoed bishop breathes fire down the long diagonal; races of opposite-side attacks.' },
  { id: 'french', name: 'French Defense', eco: 'C11', side: 'b', moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Nf6'], idea: 'Solid pawn chain; Black strikes back with ...c5 and ...f6 against White’s center.' },
  { id: 'caro-kann', name: 'Caro-Kann Defense', eco: 'B18', side: 'b', moves: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5'], idea: 'Rock-solid structure; the light-squared bishop gets out before ...e6.' },
  { id: 'scandinavian', name: 'Scandinavian Defense', eco: 'B01', side: 'b', moves: ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5'], idea: 'Immediately challenge e4; accept a slight tempo loss for a clear, simple position.' },
  { id: 'qgd', name: "Queen's Gambit Declined", eco: 'D37', side: 'w', moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Nf3', 'Be7', 'Bf4'], idea: 'Pressure d5, minority attack on the queenside, long strategic battles.' },
  { id: 'london', name: 'London System', eco: 'D02', side: 'w', moves: ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'e6', 'Nf3', 'c5', 'c3'], idea: 'A sturdy setup: bishop outside the chain, pyramid of pawns, play on the kingside later.' },
  { id: 'kings-indian', name: "King's Indian Defense", eco: 'E92', side: 'b', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O', 'Be2', 'e5'], idea: 'Let White build a big center, then attack it with ...e5 and a kingside pawn storm.' },
  { id: 'english', name: 'English Opening', eco: 'A29', side: 'w', moves: ['c4', 'e5', 'Nc3', 'Nf6', 'Nf3', 'Nc6', 'g3'], idea: 'A reversed Sicilian: flank control of d5, fianchetto, flexible plans.' },
  { id: 'nimzo', name: 'Nimzo-Indian Defense', eco: 'E32', side: 'b', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4', 'Qc2', 'O-O'], idea: 'Pin the knight to fight for e4; trade bishop for knight to damage White’s pawns.' },
];

/** All opening move prefixes, joined, for quick "book move" lookups. */
const BOOK = new Set<string>();
for (const o of OPENINGS) for (let i = 1; i <= o.moves.length; i++) BOOK.add(o.moves.slice(0, i).join(' '));
// Common first moves that are book in any case.
['e4', 'd4', 'c4', 'Nf3', 'e4 e5', 'e4 c5', 'e4 e6', 'e4 c6', 'd4 d5', 'd4 Nf6', 'e4 e5 Nf3', 'e4 e5 Nf3 Nc6', 'd4 d5 c4', 'd4 Nf6 c4', 'Nf3 d5', 'Nf3 Nf6', 'c4 e5', 'c4 Nf6'].forEach((s) => BOOK.add(s));

for (const c of COURSES) for (const l of c.lines) for (let i = 1; i <= l.moves.length; i++) BOOK.add(l.moves.slice(0, i).map((x) => x.san).join(' '));

export function isBookLine(sanHistory: string[]): boolean {
  return sanHistory.length <= 24 && BOOK.has(sanHistory.join(' '));
}

export function detectOpening(sanHistory: string[]): Opening | null {
  let best: Opening | null = null;
  let bestLen = 0;
  for (const o of OPENINGS) {
    let n = 0;
    while (n < o.moves.length && n < sanHistory.length && o.moves[n] === sanHistory[n]) n++;
    if (n >= 3 && n > bestLen) {
      best = o;
      bestLen = n;
    }
  }
  return best;
}
