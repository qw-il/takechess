import { Chess } from 'chess.js';
import { botLimited, botSearch } from '../engine/engine';
import { uciToMove } from './coach';

export interface Bot {
  id: string;
  name: string;
  elo: number;
  tier: string;
  style: 'aggressive' | 'solid' | 'tricky' | 'positional' | 'calibration';
  blurb: string;
  avatar: { skin: string; hair: string; bg: string; robot?: boolean; glasses?: boolean; hairStyle: number };
}

const NAMES: [string, Bot['style'], string][] = [
  ['Leo', 'aggressive', 'Just learned how the knight moves and loves using it.'],
  ['Mia', 'tricky', 'Plays fast and sets cheeky traps.'],
  ['Pip', 'solid', 'Careful, but sometimes forgets about back ranks.'],
  ['Nora', 'aggressive', 'Brings the queen out early. Every. Single. Game.'],
  ['Omar', 'solid', 'Likes symmetrical pawns and quiet positions.'],
  ['Zoe', 'tricky', 'Club newcomer with a knack for forks.'],
  ['Theo', 'positional', 'Develops everything before attacking.'],
  ['Arthur', 'calibration', 'The calibration bot. Measures how you think.'],
  ['Ines', 'aggressive', 'Gambits first, questions later.'],
  ['Raj', 'positional', 'A patient grinder who loves endgames.'],
  ['Sofia', 'tricky', 'Club champion with sharp tactical vision.'],
  ['Kenji', 'solid', 'Rarely blunders, rarely takes risks.'],
  ['Elena', 'positional', 'Squeezes small advantages until they crack.'],
  ['Viktor', 'aggressive', 'Kingside attacks are his favourite food.'],
  ['Amara', 'positional', 'Expert-level prophylaxis and pawn play.'],
  ['Lucas', 'tricky', 'Candidate master who calculates deep.'],
  ['Hana', 'solid', 'National master with a rock-solid repertoire.'],
  ['Dmitri', 'aggressive', 'FIDE master. Sacrifices with confidence.'],
  ['Grace', 'positional', 'International master with flawless technique.'],
  ['Sven', 'solid', 'Grandmaster-strength defender.'],
  ['Magnus Bot', 'positional', 'Plays at elite super-GM level.'],
  ['Titan', 'aggressive', 'Engine-strength. Good luck.'],
];

const SKINS = ['#f2c9a0', '#d9a57b', '#a8714a', '#7a4c2c', '#f5d5b8', '#c68b5e'];
const HAIRS = ['#2b2118', '#6b4226', '#c58b3c', '#1a1a1a', '#8e8e8e', '#b5523b', '#e6c36a'];
const BGS = ['#f59e0b', '#ec4899', '#22d3ee', '#a78bfa', '#4ade80', '#60a5fa', '#f87171', '#2dd4bf'];

export function tierFor(elo: number): string {
  if (elo < 800) return 'Beginner';
  if (elo < 1400) return 'Intermediate';
  if (elo < 2000) return 'Advanced';
  return 'Pro';
}

export function tierLabel(elo: number): string {
  if (elo < 600) return 'Novice';
  if (elo < 800) return 'Casual';
  if (elo < 1200) return 'Club';
  if (elo < 1600) return 'Strong Club';
  if (elo < 2000) return 'Expert';
  if (elo < 2300) return 'Master';
  return 'Pro';
}

export const BOTS: Bot[] = NAMES.map(([name, style, blurb], i) => {
  const elo = 400 + i * 100;
  return {
    id: name.toLowerCase().replace(/\s+/g, '-'),
    name,
    elo,
    tier: tierLabel(elo),
    style,
    blurb,
    avatar: {
      skin: SKINS[(i * 7) % SKINS.length],
      hair: HAIRS[(i * 3) % HAIRS.length],
      bg: BGS[i % BGS.length],
      robot: style === 'calibration' || name === 'Titan' || name === 'Magnus Bot',
      glasses: i % 4 === 2,
      hairStyle: i % 3,
    },
  };
});

export const CALIBRATION_BOT = BOTS.find((b) => b.style === 'calibration')!;

export function botForElo(elo: number): Bot {
  let best = BOTS[0];
  for (const b of BOTS) if (Math.abs(b.elo - elo) < Math.abs(best.elo - elo)) best = b;
  return best;
}

/** Parameters controlling the human-like sampler at a given rating. */
function samplerParams(elo: number) {
  const t = Math.max(0, Math.min(1, (elo - 400) / 1400)); // 0 at 400, 1 at 1800
  return {
    depth: Math.round(3 + t * 9), // 3..12 plies: shallow search = realistic horizon mistakes
    multipv: 6,
    temperature: 200 * Math.pow(1 - t, 1.6) + 18, // cp scale for softmax over losses
    slipChance: 0.14 * Math.pow(1 - t, 2), // chance to pick among "natural-looking" moves ignoring eval
    maxLoss: 900 - t * 700, // never pick moves losing more than this vs best (keeps it human)
  };
}

function scoreOf(cp: number | null, mate: number | null): number {
  if (mate !== null) return mate > 0 ? 10000 - mate * 50 : -10000 - mate * 50;
  return cp ?? 0;
}

/** Choose a bot move. Lower ratings sample from engine candidates with a rating-dependent temperature. */
export async function chooseBotMove(fen: string, elo: number, style: Bot['style'] = 'solid'): Promise<string | null> {
  const chess = new Chess(fen);
  const legal = chess.moves({ verbose: true });
  if (!legal.length) return null;
  if (legal.length === 1) return legal[0].lan;

  if (elo >= 1800) {
    const movetime = Math.round(150 + Math.min(1, (elo - 1800) / 900) * 650);
    const r = await botLimited(fen, elo, movetime);
    return r.bestmove ?? legal[0].lan;
  }

  const p = samplerParams(elo);
  const r = await botSearch(fen, p.depth, p.multipv, 1200);
  if (!r.lines.length) return r.bestmove ?? legal[Math.floor(Math.random() * legal.length)].lan;
  const best = scoreOf(r.lines[0].cp, r.lines[0].mate);

  // Mate-in-one: stronger beginners spot it, true novices sometimes don't.
  if (r.lines[0].mate === 1 && Math.random() < 0.5 + elo / 2000) return r.lines[0].move;

  const cands = r.lines.map((l) => {
    const s = scoreOf(l.cp, l.mate);
    const m = chess.moves({ verbose: true }).find((x) => x.lan === l.move);
    let bias = 0;
    if (m) {
      if (style === 'aggressive' && (m.captured || m.san.includes('+'))) bias += 25;
      if (style === 'solid' && !m.captured && m.piece !== 'q') bias += 10;
      if (style === 'tricky' && m.san.includes('+')) bias += 20;
      if (style === 'positional' && (m.piece === 'p' || m.piece === 'n' || m.piece === 'b')) bias += 10;
      // Human players love captures and checks.
      if (m.captured) bias += 15 * (1 - elo / 2000);
    }
    return { move: l.move, loss: Math.max(0, best - s) - bias };
  });

  if (Math.random() < p.slipChance) {
    // A "slip": a natural-looking move chosen without full calculation,
    // still drawn from plausible candidates rather than a random legal move.
    const plausible = cands.filter((c) => c.loss < p.maxLoss);
    const pick = plausible[Math.floor(Math.random() * plausible.length)];
    if (pick) return pick.move;
  }

  const weights = cands.map((c) => (c.loss > p.maxLoss ? 0 : Math.exp(-Math.max(0, c.loss) / p.temperature)));
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return cands[0].move;
  let x = Math.random() * total;
  for (let i = 0; i < cands.length; i++) {
    x -= weights[i];
    if (x <= 0) return cands[i].move;
  }
  return cands[0].move;
}

export function isLegalUci(fen: string, uci: string): boolean {
  try {
    new Chess(fen).move(uciToMove(uci));
    return true;
  } catch {
    return false;
  }
}
