export type TierId = 'beginner' | 'intermediate' | 'advanced' | 'pro';

export interface Drill {
  id: string;
  prompt: string;
  /** Start position as FEN, or as a SAN move list from the initial position. */
  fen?: string;
  moves?: string[];
  /**
   * find: the user must find the engine-approved move(s), `solveMoves` times in a row
   *       (the engine answers in between).
   * play: play the position out against the engine until `goal` is reached.
   */
  kind: 'find' | 'play';
  solveMoves?: number;
  goal?: 'mate' | 'win' | 'draw';
  /** Opponent strength for play drills (defaults to full strength). */
  botElo?: number;
  hint?: string;
  /** SAN moves always accepted as correct for the first move (themed answers). */
  accept?: string[];
}

export interface Lesson {
  id: string;
  tier: TierId;
  title: string;
  summary: string;
  body: string[];
  drills: Drill[];
}

export const TIERS: { id: TierId; name: string; range: string; min: number; max: number; color: string }[] = [
  { id: 'beginner', name: 'Beginner', range: '400–800', min: 0, max: 800, color: '#818cf8' },
  { id: 'intermediate', name: 'Intermediate', range: '800–1400', min: 800, max: 1400, color: '#38bdf8' },
  { id: 'advanced', name: 'Advanced', range: '1400–2000', min: 1400, max: 2000, color: '#4ade80' },
  { id: 'pro', name: 'Pro / Master', range: '2000+', min: 2000, max: 4000, color: '#fbbf24' },
];

export function tierIdFor(elo: number): TierId {
  return TIERS.find((t) => elo >= t.min && elo < t.max)?.id ?? 'pro';
}

export const LESSONS: Lesson[] = [
  // ───────────── Beginner ─────────────
  {
    id: 'piece-safety',
    tier: 'beginner',
    title: 'Piece Safety',
    summary: 'Before every move: is anything of mine hanging? Is anything of theirs?',
    body: [
      'Most games under 1000 are decided by pieces left undefended. Build a habit: before you move, ask "what does my opponent attack?" and "what can I take for free?".',
      'A piece is hanging when it is attacked and not defended, or attacked by a cheaper piece. Values: pawn 1, knight 3, bishop 3, rook 5, queen 9.',
    ],
    drills: [
      { id: 'ps1', kind: 'find', prompt: 'Black left the queen hanging. Take it!', fen: '4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1', solveMoves: 1, hint: 'Your rook looks straight up the d-file.' },
      { id: 'ps2', kind: 'find', prompt: 'Which enemy piece is undefended? Win it.', fen: 'r3k3/ppp2ppp/8/8/4b3/2N5/PPP2PPP/R3K3 w - - 0 1', solveMoves: 1, hint: 'Count defenders of the bishop on e4.' },
      { id: 'ps3', kind: 'find', prompt: 'Your knight is attacked. Save it without losing anything.', fen: '4k3/8/8/8/8/2p5/3N4/4K3 w - - 0 1', solveMoves: 1, hint: 'Any safe square works — or just take the attacker.' },
    ],
  },
  {
    id: 'basic-mates',
    tier: 'beginner',
    title: 'Basic Checkmates',
    summary: 'The ladder mate with two rooks, King + Queen vs King, and the back rank.',
    body: [
      'Ladder mate: two rooks take turns checking, pushing the king one rank at a time to the edge. Keep the rooks far away from the enemy king so it can’t attack them.',
      'King + Queen: use the queen to shrink the king’s box (a knight’s move away), then bring your own king up. Beware stalemate — always leave the king a square until you deliver mate.',
      'Back-rank mate: a king trapped behind its own pawns can be mated by a single rook or queen on the back rank.',
    ],
    drills: [
      { id: 'bm1', kind: 'find', prompt: 'Back-rank mate in one.', fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', solveMoves: 1, hint: 'Look at the 8th rank.' },
      { id: 'bm2', kind: 'play', prompt: 'Ladder mate: checkmate the king with your two rooks.', fen: '8/8/8/3k4/8/8/8/R3K2R w - - 0 1', goal: 'mate' },
      { id: 'bm3', kind: 'play', prompt: 'King + Queen vs King: deliver checkmate (avoid stalemate!).', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', goal: 'mate' },
    ],
  },
  {
    id: 'opening-principles',
    tier: 'beginner',
    title: 'Opening Principles',
    summary: 'Center, development, king safety — in that order.',
    body: [
      'Control the center with pawns (e4, d4) and pieces. Develop knights before bishops, and don’t move the same piece twice without a reason.',
      'Castle early — usually within the first 10 moves. Don’t bring the queen out early; it becomes a target.',
    ],
    drills: [
      { id: 'op1', kind: 'find', prompt: 'Make a principled first move.', moves: [], solveMoves: 1, hint: 'Claim the center with a pawn or develop a knight toward it.' },
      { id: 'op2', kind: 'find', prompt: 'Develop and prepare to castle.', moves: ['e4', 'e5', 'Nf3', 'Nc6'], solveMoves: 1, hint: 'Your light-squared bishop wants an active diagonal.' },
      { id: 'op3', kind: 'find', prompt: 'Time to get your king safe.', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6', 'c3', 'd6'], solveMoves: 1, hint: 'Kings belong behind pawns.' },
    ],
  },
  // ───────────── Intermediate ─────────────
  {
    id: 'forks',
    tier: 'intermediate',
    title: 'Forks',
    summary: 'One piece, two targets. The opponent can only save one.',
    body: [
      'Knights are the classic forking piece because their jumps are hard to see. Look for squares that attack the king plus another piece.',
      'Pawns and queens fork too. A pawn forking two pieces is especially strong because whatever it hits is worth more.',
    ],
    drills: [
      { id: 'fk1', kind: 'find', prompt: 'Knight fork: win the rook.', fen: 'r3k3/8/8/3N4/8/8/4P3/4K3 w - - 0 1', solveMoves: 1, hint: 'Check the king and hit a8 at the same time.' },
      { id: 'fk2', kind: 'find', prompt: 'A humble pawn can fork too. Find the pawn fork.', fen: 'r3k3/ppp2ppp/2n1n3/8/3P4/8/PPP2PPP/R1B1KB2 w - - 0 1', solveMoves: 1, accept: ['d5'], hint: 'Push a pawn between the two pieces.' },
      { id: 'fk3', kind: 'find', prompt: 'Find the fork that wins the queen.', fen: '3q4/6k1/8/8/3N4/8/8/3QK3 w - - 0 1', solveMoves: 1, hint: 'A knight check that also attacks d8.' },
    ],
  },
  {
    id: 'pins-skewers',
    tier: 'intermediate',
    title: 'Pins & Skewers',
    summary: 'Line pieces attack through enemy pieces.',
    body: [
      'A pin attacks a piece that cannot (or should not) move because a more valuable piece sits behind it. Attack the pinned piece again — it can’t run.',
      'A skewer is a reversed pin: the valuable piece is in front, it moves away, and you capture what was behind it.',
    ],
    drills: [
      { id: 'pn1', kind: 'find', prompt: 'The knight is pinned to the king. Attack it again!', fen: '4k3/8/4n3/8/3P4/8/8/4RK2 w - - 0 1', solveMoves: 1, hint: 'A pawn attack on a pinned piece is deadly.' },
      { id: 'pn2', kind: 'find', prompt: 'Skewer the king and win the rook.', fen: '1r2k3/8/8/8/8/8/8/4K2Q w - - 0 1', solveMoves: 2, hint: 'Check along the 8th rank first.' },
      { id: 'pn3', kind: 'find', prompt: 'Pin the queen to the king and win it.', fen: '6k1/6pp/8/3q4/8/1P6/6PP/4KB2 w - - 0 1', solveMoves: 1, hint: 'Line up your bishop with the queen and king on one diagonal.' },
    ],
  },
  {
    id: 'discovered',
    tier: 'intermediate',
    title: 'Discovered Attacks',
    summary: 'Move one piece to unleash another.',
    body: [
      'When a piece moves out of the way of a rook, bishop or queen, it can “discover” an attack. If the moving piece also creates a threat — especially check — the opponent can’t answer both.',
    ],
    drills: [
      { id: 'da1', kind: 'find', prompt: 'Discovered check wins the queen.', fen: '3k4/8/8/q7/8/8/3B4/3RK3 w - - 0 1', solveMoves: 1, hint: 'The bishop moves with a capture, and the rook behind it gives check.' },
      { id: 'da2', kind: 'find', prompt: 'Unleash the bishop with a knight move.', fen: 'r3k2r/ppp2ppp/8/3q4/8/2N5/PPPB1PPP/R2QKB1R w KQkq - 0 1', solveMoves: 1, hint: 'Which knight move attacks the queen with tempo?' },
    ],
  },
  {
    id: 'opposition',
    tier: 'intermediate',
    title: 'King & Pawn Endgames: Opposition',
    summary: 'Kings facing each other with one square between: whoever must move gives way.',
    body: [
      'In K+P vs K, the attacking king should lead its pawn. Taking the opposition lets your king outflank the defender and escort the pawn home.',
      'Rule of thumb: king in front of the pawn, ideally two squares ahead, is usually winning.',
    ],
    drills: [
      { id: 'kp1', kind: 'play', prompt: 'Win this king and pawn endgame — promote the pawn.', fen: '8/8/4k3/8/4K3/8/4P3/8 w - - 0 1', goal: 'win' },
      { id: 'kp2', kind: 'play', prompt: 'Defend: hold the draw with Black using the opposition.', fen: '8/4k3/8/8/4P3/4K3/8/8 b - - 0 1', goal: 'draw' },
    ],
  },
  // ───────────── Advanced ─────────────
  {
    id: 'pawn-structures',
    tier: 'advanced',
    title: 'Pawn Structures',
    summary: 'Isolated, hanging and doubled pawns decide your plans.',
    body: [
      'With an isolated queen’s pawn (IQP) you get open lines and an outpost on e5/e4 — attack! Against an IQP, blockade the square in front of it and trade pieces.',
      'Pawn structure tells you where to play: attack on the side where your pawn chain points.',
    ],
    drills: [
      { id: 'st1', kind: 'play', prompt: 'You have the IQP. Use your activity: play this middlegame out.', moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'c5', 'cxd5', 'exd5', 'Nf3', 'Nc6', 'g3', 'Nf6', 'Bg2', 'Be7', 'O-O', 'O-O', 'dxc5', 'Bxc5'], goal: 'win', botElo: 1600 },
      { id: 'st2', kind: 'play', prompt: 'Now play against the IQP: blockade d4 with a knight and trade pieces.', moves: ['e4', 'e6', 'd4', 'd5', 'exd5', 'exd5', 'Nf3', 'Nf6', 'Bd3', 'c5', 'dxc5', 'Bxc5', 'O-O', 'O-O'], goal: 'win', botElo: 1500 },
    ],
  },
  {
    id: 'weak-squares',
    tier: 'advanced',
    title: 'Weak Squares & Outposts',
    summary: 'A square no enemy pawn can attack is a home for your knight.',
    body: [
      'An outpost is a square protected by your pawn that can never be attacked by an enemy pawn. A knight there can dominate the board.',
      'Every pawn move leaves weak squares behind. Before pushing, ask which squares you can no longer cover.',
    ],
    drills: [
      { id: 'ws1', kind: 'play', prompt: 'Exploit the hole on d5 in this Sicilian structure.', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Be2', 'e5', 'Nb3', 'Be7', 'O-O', 'O-O', 'Be3', 'Be6'], goal: 'win', botElo: 1700 },
    ],
  },
  {
    id: 'calculation',
    tier: 'advanced',
    title: 'Calculation',
    summary: 'Checks, captures, threats — calculate forcing lines to the end.',
    body: [
      'Consider forcing moves first: checks, then captures, then threats. Visualise the position at the end of the line and evaluate it honestly.',
      'Blunder-check your candidate: what is the opponent’s most forcing reply?',
    ],
    drills: [
      { id: 'ca1', kind: 'find', prompt: 'Black grabbed a pawn. Punish it.', fen: '6k1/5ppp/8/8/8/8/1q3PPP/3R2K1 w - - 0 1', solveMoves: 1, hint: 'Is Black’s back rank safe?' },
      { id: 'ca2', kind: 'find', prompt: 'Calculate the forcing line: mate in 2.', fen: '2r3k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1', solveMoves: 2, hint: 'Doubled rooks on an open file — overload the defender.' },
    ],
  },
  {
    id: 'rook-endgames',
    tier: 'advanced',
    title: 'Rook Endgames: Philidor',
    summary: '“All rook endgames are drawn” — if you know Philidor.',
    body: [
      'Philidor position: the defending king stands on the queening square. Keep your rook on your 3rd rank (6th from the attacker) until the pawn advances, then check from behind.',
    ],
    drills: [
      { id: 're1', kind: 'play', prompt: 'Hold the Philidor draw as Black.', fen: '4k3/8/r7/3PK3/8/8/8/7R b - - 0 1', goal: 'draw' },
    ],
  },
  // ───────────── Pro ─────────────
  {
    id: 'prophylaxis',
    tier: 'pro',
    title: 'Deep Prophylaxis',
    summary: 'Ask “what does my opponent want?” and stop it before it happens.',
    body: [
      'Prophylactic thinking: before choosing a plan, identify your opponent’s best plan and see if you can prevent it cheaply. Strong players win by denying counterplay.',
      'Typical examples: a timely h3 against ...Bg4, a4 to stop ...b5, or a king step that removes a future check.',
    ],
    drills: [
      { id: 'pr1', kind: 'play', prompt: 'Squeeze this Carlsbad structure; deny Black any counterplay.', moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'cxd5', 'exd5', 'Bg5', 'Be7', 'e3', 'O-O', 'Bd3', 'Nbd7', 'Qc2', 'Re8', 'Nf3', 'Nf8', 'O-O', 'c6'], goal: 'win', botElo: 2100 },
    ],
  },
  {
    id: 'lucena',
    tier: 'pro',
    title: 'Complex Endgames: Lucena',
    summary: 'Build a bridge to promote the pawn.',
    body: [
      'Lucena position: your king is on the queening square, the defending king is cut off. Check the king away, then bring your rook to the 4th rank to block checks — “building a bridge”.',
    ],
    drills: [
      { id: 'lu1', kind: 'play', prompt: 'Win the Lucena position — build the bridge.', fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', goal: 'win' },
      { id: 'lu2', kind: 'play', prompt: 'Queen vs Rook: win it against perfect defence.', fen: '8/8/8/3k4/8/8/3r4/3QK3 w - - 0 1', goal: 'win' },
    ],
  },
  {
    id: 'repertoire',
    tier: 'pro',
    title: 'Repertoire Novelty Sparring',
    summary: 'Stress-test your openings against a strong bot from the critical tabiya.',
    body: [
      'Pick an opening you play and take it into sharp territory against a 2200+ bot. Look for new ideas (novelties) in the critical positions and remember what worked.',
      'Use the Opening Sparring section to start from any opening tabiya at your chosen rating.',
    ],
    drills: [
      { id: 'rp1', kind: 'play', prompt: 'Najdorf tabiya: outplay a 2200 bot.', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Be3', 'e5', 'Nb3', 'Be6', 'f3'], goal: 'win', botElo: 2200 },
    ],
  },
];

export interface Endgame {
  id: string;
  name: string;
  fen: string;
  goal: 'win' | 'draw' | 'mate';
  side: 'w' | 'b';
  idea: string;
}

export const ENDGAMES: Endgame[] = [
  { id: 'kq-k', name: 'King + Queen vs King', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', goal: 'mate', side: 'w', idea: 'Shrink the box, bring your king, avoid stalemate.' },
  { id: 'kr-k', name: 'King + Rook vs King', fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', goal: 'mate', side: 'w', idea: 'Use your king to take opposition, the rook to cut off ranks.' },
  { id: 'kp-k', name: 'Opposition (K+P vs K)', fen: '8/8/4k3/8/4K3/8/4P3/8 w - - 0 1', goal: 'win', side: 'w', idea: 'King in front of the pawn; gain the opposition.' },
  { id: 'lucena', name: 'Lucena Position', fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', goal: 'win', side: 'w', idea: 'Build a bridge on the 4th rank.' },
  { id: 'philidor', name: 'Philidor Position', fen: '4k3/8/r7/3PK3/8/8/8/7R b - - 0 1', goal: 'draw', side: 'b', idea: 'Rook on the 6th rank, then checks from behind.' },
  { id: 'q-r', name: 'Queen vs Rook', fen: '8/8/8/3k4/8/8/3r4/3QK3 w - - 0 1', goal: 'win', side: 'w', idea: 'Drive the king to the edge, then fork king and rook.' },
];
