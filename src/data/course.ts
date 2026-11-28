/**
 * The guided Chess Course: Beginner → Intermediate → Advanced.
 * Levels contain units; units contain short lessons made of steps and end
 * with a checkpoint test. Each level ends with a final exam.
 * All positions are checked for legality and (for puzzles) with Stockfish.
 */

export type Arrow3 = [string, string, string?]; // from, to, colour

export type CourseStep =
  | { kind: 'explain'; title?: string; text: string[]; fen?: string; moves?: string[]; arrows?: Arrow3[]; highlight?: string[]; flip?: boolean }
  /** Make one specific move (exact SAN match, no engine). Good for rules drills. */
  | { kind: 'move'; prompt: string; fen: string; accept: string[]; hint?: string; explain?: string }
  /** Engine-validated puzzle: any move that keeps the advantage (or keeps the mate) counts. */
  | { kind: 'puzzle'; prompt: string; fen?: string; moves?: string[]; solveMoves?: number; accept?: string[]; hint?: string; explain?: string }
  | { kind: 'quiz'; question: string; fen?: string; moves?: string[]; arrows?: Arrow3[]; options: string[]; answer: number; explain: string; flip?: boolean }
  /** Play the position out against a bot until the goal is reached. */
  | { kind: 'play'; prompt: string; fen?: string; moves?: string[]; goal: 'mate' | 'win' | 'draw'; botElo?: number };

export interface CourseLesson {
  id: string;
  title: string;
  summary: string;
  steps: CourseStep[];
}

export interface CourseUnit {
  id: string;
  title: string;
  icon: string;
  lessons: CourseLesson[];
  checkpoint: CourseStep[];
}

export interface CourseLevel {
  id: 'beginner' | 'intermediate' | 'advanced';
  title: string;
  range: string;
  color: string;
  blurb: string;
  units: CourseUnit[];
  exam: CourseStep[];
}

const K = (s: string) => s; // readability marker for FEN literals

/* ═══════════════════════════ LEVEL 1 · BEGINNER ═══════════════════════════ */

const beginner: CourseLevel = {
  id: 'beginner',
  title: 'Beginner',
  range: '0 – 800',
  color: '#818cf8',
  blurb: 'From “how does the knight move?” to your first checkmates and safe, principled openings.',
  units: [
    {
      id: 'b1',
      title: 'The Board & the Pieces',
      icon: '♙',
      lessons: [
        {
          id: 'b1-board',
          title: 'The chessboard',
          summary: 'Files, ranks, squares and the starting position.',
          steps: [
            {
              kind: 'explain',
              title: 'Welcome to chess',
              fen: K('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'),
              text: [
                'Chess is played on an 8×8 board. The vertical columns are **files** (a–h) and the horizontal rows are **ranks** (1–8). Every square has a name, like **e4**.',
                'Each player starts with 16 pieces: 8 pawns, 2 rooks, 2 knights, 2 bishops, a queen and a king. **White always moves first.**',
              ],
            },
            {
              kind: 'explain',
              title: 'Setting up correctly',
              fen: K('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'),
              highlight: ['d1', 'd8', 'h1'],
              text: [
                '“**Light on the right**”: the bottom-right square (h1) is always a light square.',
                '“**Queen on her colour**”: the white queen starts on the light square d1, the black queen on the dark square d8.',
              ],
            },
            {
              kind: 'quiz',
              question: 'Which square does the white king start on?',
              fen: K('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'),
              options: ['d1', 'e1', 'e8', 'f1'],
              answer: 1,
              explain: 'The white king starts on e1, next to the queen on d1.',
            },
          ],
        },
        {
          id: 'b1-moves',
          title: 'How the pieces move',
          summary: 'Rook, bishop, queen, knight, king and pawn — one at a time.',
          steps: [
            {
              kind: 'explain',
              title: 'The rook',
              fen: K('k7/8/8/8/3R4/8/8/7K w - - 0 1'),
              arrows: [['d4', 'd8'], ['d4', 'd1'], ['d4', 'a4'], ['d4', 'h4']],
              text: ['The **rook** moves any number of squares in a straight line — up, down, left or right. It can’t jump over pieces.'],
            },
            { kind: 'move', prompt: 'Capture the black pawn with your rook.', fen: K('k7/3p4/8/8/3R4/8/8/7K w - - 0 1'), accept: ['Rxd7'], hint: 'Look straight up the d-file.' },
            {
              kind: 'explain',
              title: 'The bishop',
              fen: K('k7/8/8/8/3B4/8/8/7K w - - 0 1'),
              arrows: [['d4', 'h8'], ['d4', 'a7'], ['d4', 'a1'], ['d4', 'g1']],
              text: ['The **bishop** moves diagonally, any distance. A bishop that starts on a light square stays on light squares forever.'],
            },
            { kind: 'move', prompt: 'Capture the knight with your bishop.', fen: K('k7/8/8/5n2/8/3B4/8/7K w - - 0 1'), accept: ['Bxf5'], hint: 'Follow the diagonal from d3.' },
            {
              kind: 'explain',
              title: 'The queen',
              fen: K('k7/8/8/8/3Q4/8/8/7K w - - 0 1'),
              arrows: [['d4', 'd8'], ['d4', 'h8'], ['d4', 'h4'], ['d4', 'g1'], ['d4', 'd1'], ['d4', 'a1'], ['d4', 'a4'], ['d4', 'a7']],
              text: ['The **queen** combines the rook and the bishop: straight lines *and* diagonals. She is the most powerful piece.'],
            },
            { kind: 'move', prompt: 'Capture the rook with your queen.', fen: K('k7/8/8/7r/8/8/8/3Q2K1 w - - 0 1'), accept: ['Qxh5'] },
            {
              kind: 'explain',
              title: 'The knight',
              fen: K('k7/8/8/8/3N4/8/8/7K w - - 0 1'),
              arrows: [['d4', 'c6'], ['d4', 'e6'], ['d4', 'f5'], ['d4', 'f3'], ['d4', 'e2'], ['d4', 'c2'], ['d4', 'b3'], ['d4', 'b5']],
              text: ['The **knight** moves in an “L”: two squares one way, then one square sideways. It is the only piece that can **jump over** other pieces.'],
            },
            { kind: 'move', prompt: 'Capture the pawn with your knight.', fen: K('k7/8/8/4p3/8/3N4/8/7K w - - 0 1'), accept: ['Nxe5'], hint: 'Two up, one to the right.' },
            {
              kind: 'explain',
              title: 'The king',
              fen: K('k7/8/8/8/4K3/8/8/8 w - - 0 1'),
              arrows: [['e4', 'e5'], ['e4', 'f5'], ['e4', 'f4'], ['e4', 'f3'], ['e4', 'e3'], ['e4', 'd3'], ['e4', 'd4'], ['e4', 'd5']],
              text: ['The **king** moves one square in any direction. He may never move onto a square attacked by the enemy.'],
            },
            { kind: 'move', prompt: 'Your king is attacked by a pawn! Capture it.', fen: K('k7/8/8/8/8/8/6p1/7K w - - 0 1'), accept: ['Kxg2'] },
            {
              kind: 'explain',
              title: 'The pawn',
              fen: K('k7/8/8/8/8/8/4P3/7K w - - 0 1'),
              arrows: [['e2', 'e4'], ['e2', 'e3']],
              text: [
                'A **pawn** moves straight forward one square (or two on its very first move).',
                'Unlike the other pieces, it **captures diagonally** forward — one square.',
              ],
            },
            { kind: 'move', prompt: 'Capture the knight with your pawn.', fen: K('k7/8/8/8/3n4/4P3/8/7K w - - 0 1'), accept: ['exd4'], hint: 'Pawns capture diagonally.' },
          ],
        },
        {
          id: 'b1-values',
          title: 'Capturing & piece values',
          summary: 'Which pieces are worth more, and how to win material.',
          steps: [
            {
              kind: 'explain',
              title: 'Piece values',
              fen: K('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'),
              text: [
                'Pawn = **1**, Knight = **3**, Bishop = **3**, Rook = **5**, Queen = **9**. The king is priceless — losing him loses the game.',
                'Trading a knight (3) for a rook (5) wins you two points of material. Material is the most important thing for beginners to count.',
              ],
            },
            {
              kind: 'quiz',
              question: 'Which is worth the most?',
              options: ['A rook', 'A bishop and a pawn', 'A knight', 'Three pawns'],
              answer: 0,
              explain: 'A rook is worth 5. A bishop + pawn is 4, a knight 3, three pawns 3.',
            },
            { kind: 'move', prompt: 'Your knight can take two things. Take the most valuable one.', fen: K('k7/8/2q1p3/8/3N4/8/7K/8 w - - 0 1'), accept: ['Nxc6'], explain: 'Winning the queen (9) beats winning a pawn (1).' },
          ],
        },
      ],
      checkpoint: [
        { kind: 'move', prompt: 'Capture the bishop.', fen: K('k7/8/8/8/2b5/8/8/2R4K w - - 0 1'), accept: ['Rxc4'] },
        { kind: 'move', prompt: 'Use your knight to capture the rook.', fen: K('k7/8/8/3r4/8/4N3/8/7K w - - 0 1'), accept: ['Nxd5'] },
        { kind: 'quiz', question: 'How does a pawn capture?', options: ['Straight forward', 'Diagonally forward', 'Sideways', 'Any direction'], answer: 1, explain: 'Pawns move straight but capture diagonally forward.' },
        { kind: 'quiz', question: 'What is a queen worth?', options: ['3', '5', '9', '1'], answer: 2, explain: 'The queen is worth 9 points.' },
        { kind: 'move', prompt: 'Take the most valuable piece you can.', fen: K('k7/8/8/2r1n3/3P4/8/8/7K w - - 0 1'), accept: ['dxc5'] },
      ],
    },
    {
      id: 'b2',
      title: 'Check & Checkmate',
      icon: '♚',
      lessons: [
        {
          id: 'b2-check',
          title: 'Check',
          summary: 'Attacking the king — and three ways to escape.',
          steps: [
            {
              kind: 'explain',
              title: 'What is check?',
              fen: K('4k3/8/8/8/8/8/8/R3K3 w - - 0 1'),
              arrows: [['a1', 'a8']],
              text: ['When a piece attacks the enemy king, it gives **check**. The player in check **must** get out of it immediately.'],
            },
            { kind: 'move', prompt: 'Give check with your rook.', fen: K('4k3/8/8/8/8/8/8/R3K3 w - - 0 1'), accept: ['Ra8'] },
            {
              kind: 'explain',
              title: 'Escaping check',
              fen: K('4k3/8/8/8/4r3/8/2B5/4K3 w - - 0 1'),
              arrows: [['e4', 'e1', '#f87171']],
              text: ['There are three ways out of check: **move** the king, **block** the attack, or **capture** the attacker.'],
            },
            { kind: 'move', prompt: 'You are in check. Capture the attacking rook!', fen: K('4k3/8/8/8/4r3/8/2B5/4K3 w - - 0 1'), accept: ['Bxe4'] },
            { kind: 'move', prompt: 'You are in check again. This time, block it with your knight.', fen: K('4k3/8/8/4r3/8/2N5/8/4K3 w - - 0 1'), accept: ['Ne2', 'Ne4'] },
          ],
        },
        {
          id: 'b2-mate',
          title: 'Checkmate & stalemate',
          summary: 'How games are won — and how they are accidentally drawn.',
          steps: [
            {
              kind: 'explain',
              title: 'Checkmate',
              fen: K('R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1'),
              arrows: [['a8', 'g8', '#f87171']],
              text: [
                '**Checkmate** is check with no escape: the king can’t move, the check can’t be blocked and the attacker can’t be captured. Checkmate wins the game.',
                'Here Black’s own pawns trap the king — a **back-rank mate**.',
              ],
            },
            { kind: 'puzzle', prompt: 'Checkmate in one move.', fen: K('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'), hint: 'The king is trapped behind his pawns.' },
            { kind: 'puzzle', prompt: 'Checkmate in one with the queen — your king protects her.', fen: K('k7/6Q1/1K6/8/8/8/8/8 w - - 0 1') },
            {
              kind: 'quiz',
              question: 'Black to move. What is this position?',
              fen: K('k7/2Q5/1K6/8/8/8/8/8 b - - 0 1'),
              options: ['Checkmate — White wins', 'Stalemate — a draw', 'Check', 'Black is winning'],
              answer: 1,
              explain: 'Black is NOT in check but has no legal move. That is **stalemate**, and the game is a draw. Always leave the enemy king a square until you can mate!',
            },
          ],
        },
        {
          id: 'b2-basic',
          title: 'Your first mates',
          summary: 'The ladder mate and King + Queen vs King.',
          steps: [
            {
              kind: 'explain',
              title: 'The ladder (lawnmower) mate',
              fen: K('8/8/8/3k4/8/8/8/R3K2R w - - 0 1'),
              arrows: [['a1', 'a4'], ['h1', 'h5']],
              text: [
                'Two rooks take turns cutting off ranks: one rook checks, the other guards the next rank. The king is pushed to the edge step by step.',
                'Keep the rooks **far from the enemy king** so it can’t attack them.',
              ],
            },
            { kind: 'play', prompt: 'Checkmate the king with your two rooks.', fen: K('8/8/8/3k4/8/8/8/R3K2R w - - 0 1'), goal: 'mate' },
            {
              kind: 'explain',
              title: 'King + Queen vs King',
              fen: K('8/8/8/4k3/8/8/8/3QK3 w - - 0 1'),
              text: [
                'Use the queen to shrink the king’s “box” — stay a knight’s move away from it. When the king is on the edge, bring your own king close and deliver mate.',
                'Watch out for **stalemate**: always leave the king at least one square until the final blow.',
              ],
            },
            { kind: 'play', prompt: 'Checkmate with King + Queen.', fen: K('8/8/8/4k3/8/8/8/3QK3 w - - 0 1'), goal: 'mate' },
          ],
        },
      ],
      checkpoint: [
        { kind: 'puzzle', prompt: 'Mate in one.', fen: K('6k1/5ppp/8/8/8/8/8/3R2K1 w - - 0 1') },
        { kind: 'move', prompt: 'You are in check. Capture the attacker.', fen: K('4k3/8/8/8/8/2q5/3B4/4K3 w - - 0 1'), accept: ['Bxc3'] },
        { kind: 'quiz', question: 'If your opponent has no legal moves and is NOT in check, the game is…', options: ['A win for you', 'A draw (stalemate)', 'A loss for you', 'Replayed'], answer: 1, explain: 'That is stalemate — a draw.' },
        { kind: 'puzzle', prompt: 'Mate in one.', fen: K('k7/8/1K6/8/8/8/7Q/8 w - - 0 1') },
      ],
    },
    {
      id: 'b3',
      title: 'Special Moves',
      icon: '♜',
      lessons: [
        {
          id: 'b3-castle',
          title: 'Castling',
          summary: 'Tuck your king away and activate a rook — in one move.',
          steps: [
            {
              kind: 'explain',
              title: 'How castling works',
              fen: K('r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1'),
              arrows: [['e1', 'g1'], ['h1', 'f1']],
              text: [
                'The king moves **two squares** toward a rook, and the rook jumps to the other side of the king. It is the only move where two pieces move at once.',
                'You may castle only if: neither piece has moved, the squares between are empty, and the king is **not in check**, doesn’t pass through check and doesn’t land in check.',
              ],
            },
            { kind: 'move', prompt: 'Castle kingside (short).', fen: K('r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1'), accept: ['O-O'], hint: 'Move the king two squares toward the h1 rook.' },
            { kind: 'move', prompt: 'Now castle queenside (long).', fen: K('r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1'), accept: ['O-O-O'], hint: 'Move the king two squares toward the a1 rook.' },
            { kind: 'quiz', question: 'Can you castle to get out of check?', options: ['Yes', 'No'], answer: 1, explain: 'You can never castle while in check — deal with the check first.' },
          ],
        },
        {
          id: 'b3-promo',
          title: 'Promotion',
          summary: 'A pawn that reaches the end becomes a new piece.',
          steps: [
            {
              kind: 'explain',
              title: 'Promotion',
              fen: K('k7/4P3/8/8/8/8/8/7K w - - 0 1'),
              arrows: [['e7', 'e8', '#fbbf24']],
              text: ['When a pawn reaches the last rank it **promotes** to a queen, rook, bishop or knight — almost always a queen.'],
            },
            { kind: 'move', prompt: 'Promote your pawn to a queen.', fen: K('k7/4P3/8/8/8/8/8/7K w - - 0 1'), accept: ['e8=Q'] },
          ],
        },
        {
          id: 'b3-ep',
          title: 'En passant',
          summary: 'The strangest pawn capture.',
          steps: [
            {
              kind: 'explain',
              title: '“In passing”',
              fen: K('k7/8/8/3pP3/8/8/8/7K w - d6 0 1'),
              arrows: [['e5', 'd6', '#fbbf24']],
              text: [
                'If an enemy pawn moves **two squares** and lands right beside your pawn, you may capture it as if it had moved only one — but **only on the very next move**.',
                'Black just played …d7-d5. White can capture **en passant**: exd6.',
              ],
            },
            { kind: 'move', prompt: 'Capture en passant.', fen: K('k7/8/8/3pP3/8/8/8/7K w - d6 0 1'), accept: ['exd6'] },
          ],
        },
      ],
      checkpoint: [
        { kind: 'move', prompt: 'Castle kingside.', fen: K('rnbqk2r/pppp1ppp/5n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4'), accept: ['O-O'] },
        { kind: 'move', prompt: 'Promote to a queen.', fen: K('8/1P5k/8/8/8/8/8/6K1 w - - 0 1'), accept: ['b8=Q'] },
        { kind: 'move', prompt: 'Capture en passant.', fen: K('k7/8/8/8/5pP1/8/8/7K b - g3 0 1'), accept: ['fxg3'] },
        { kind: 'quiz', question: 'Which is NOT required to castle?', options: ['The king hasn’t moved', 'The rook hasn’t moved', 'Your queen has moved', 'The king isn’t in check'], answer: 2, explain: 'The queen has nothing to do with castling (other than being out of the way on the queenside).' },
      ],
    },
    {
      id: 'b4',
      title: 'Winning Material Safely',
      icon: '⚖',
      lessons: [
        {
          id: 'b4-hanging',
          title: 'Hanging pieces',
          summary: 'Spot undefended pieces — yours and theirs.',
          steps: [
            {
              kind: 'explain',
              title: 'The blunder check',
              fen: K('r3k3/ppp2ppp/8/8/4b3/2N5/PPP2PPP/R3K3 w - - 0 1'),
              arrows: [['c3', 'e4', '#4ade80']],
              text: [
                'A piece is **hanging** when it is attacked and not defended. Most beginner games are decided by hanging pieces.',
                'Before every move ask: **What does my opponent attack? What can I take for free?**',
              ],
            },
            { kind: 'puzzle', prompt: 'Black left the queen hanging. Take it!', fen: K('4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1') },
            { kind: 'puzzle', prompt: 'Which black piece is undefended? Win it.', fen: K('r3k3/ppp2ppp/8/8/4b3/2N5/PPP2PPP/R3K3 w - - 0 1') },
            { kind: 'puzzle', prompt: 'You are Black. Win the loose knight.', fen: K('4k3/6pp/8/2b5/8/4N3/6PP/4K3 b - - 0 1') },
          ],
        },
        {
          id: 'b4-defend',
          title: 'Attackers & defenders',
          summary: 'Count before you capture.',
          steps: [
            {
              kind: 'explain',
              title: 'Count attackers and defenders',
              fen: K('4k3/8/3p4/4p3/8/5N2/8/4K3 w - - 0 1'),
              arrows: [['f3', 'e5'], ['d6', 'e5', '#f87171']],
              text: [
                'The e5 pawn is attacked once (by the knight) and defended once (by the d6 pawn). Nxe5 dxe5 would trade a knight (3) for a pawn (1) — a bad deal.',
                'Only capture when you have **more attackers than they have defenders**, or when you take something more valuable than what you lose.',
              ],
            },
            { kind: 'quiz', question: 'Should White play Nxe5 here?', fen: K('4k3/8/3p4/4p3/8/5N2/8/4K3 w - - 0 1'), options: ['Yes, it wins a pawn', 'No, the pawn is defended — White loses the knight'], answer: 1, explain: 'After Nxe5 dxe5 White has given a knight for a pawn.' },
            { kind: 'puzzle', prompt: 'Your knight is attacked. Save it without losing anything.', fen: K('4k3/8/8/8/8/2p5/3N4/4K3 w - - 0 1') },
          ],
        },
      ],
      checkpoint: [
        { kind: 'puzzle', prompt: 'Win material.', fen: K('4k3/8/8/1n6/8/8/8/1R2K3 w - - 0 1') },
        { kind: 'puzzle', prompt: 'You are Black. Win the free piece.', fen: K('2r1k3/7p/8/8/8/2B5/7P/4K3 b - - 0 1') },
        { kind: 'quiz', question: 'A piece attacked twice and defended once is…', options: ['Safe', 'Probably lost', 'Always safe if it is a pawn', 'Pinned'], answer: 1, explain: 'More attackers than defenders: it can usually be won.' },
      ],
    },
    {
      id: 'b5',
      title: 'Playing the Opening',
      icon: '♘',
      lessons: [
        {
          id: 'b5-principles',
          title: 'Opening principles',
          summary: 'Center, development, king safety.',
          steps: [
            {
              kind: 'explain',
              title: 'Three golden rules',
              fen: K('r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4'),
              arrows: [['e1', 'g1', '#4ade80']],
              text: [
                '1. **Control the center** with pawns (e4, d4) and pieces.',
                '2. **Develop** knights and bishops quickly — don’t move the same piece twice without a reason.',
                '3. **Castle early** to keep your king safe. And don’t bring the queen out too early: she’ll be chased around.',
              ],
            },
            { kind: 'puzzle', prompt: 'Make a principled first move.', moves: [], accept: ['e4', 'd4', 'Nf3', 'c4'], hint: 'Claim the center with a pawn or develop a knight toward it.' },
            { kind: 'puzzle', prompt: 'Develop a piece and prepare to castle.', moves: ['e4', 'e5', 'Nf3', 'Nc6'], accept: ['Bc4', 'Bb5', 'd4', 'Nc3'] },
            { kind: 'quiz', question: 'Which is NOT a good opening principle?', options: ['Control the center', 'Castle early', 'Bring the queen out on move 2', 'Develop knights and bishops'], answer: 2, explain: 'An early queen is easily attacked, so you lose time moving her again.' },
          ],
        },
        {
          id: 'b5-traps',
          title: 'Don’t fall for early traps',
          summary: 'Defend against the Scholar’s Mate.',
          steps: [
            {
              kind: 'explain',
              title: 'The Scholar’s Mate',
              moves: ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4'],
              arrows: [['h5', 'f7', '#f87171'], ['c4', 'f7', '#f87171']],
              text: ['White’s queen and bishop both attack **f7**, which only the king defends. If Black ignores it, Qxf7 is checkmate!'],
            },
            { kind: 'puzzle', prompt: 'You are Black. Stop the mate on f7.', moves: ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4'], accept: ['g6', 'Qe7', 'Qf6'], hint: 'Block the queen’s diagonal or defend f7 again.' },
            { kind: 'play', prompt: 'Now punish the early queen: develop with tempo and win!', moves: ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'g6', 'Qf3', 'Nf6'], goal: 'win', botElo: 600 },
          ],
        },
      ],
      checkpoint: [
        { kind: 'puzzle', prompt: 'You are Black. Defend f7.', moves: ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5'], accept: ['g6', 'Qe7', 'Qf6'] },
        { kind: 'quiz', question: 'Roughly when should you castle?', options: ['In the first 10 moves', 'Only in the endgame', 'Never', 'After trading queens'], answer: 0, explain: 'Castle early — usually within the first 10 moves.' },
        { kind: 'puzzle', prompt: 'Castle into safety.', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6', 'c3', 'd6'], accept: ['O-O'] },
      ],
    },
  ],
  exam: [
    { kind: 'move', prompt: 'Capture the queen.', fen: K('k7/8/8/8/4q3/8/2B5/7K w - - 0 1'), accept: ['Bxe4'] },
    { kind: 'puzzle', prompt: 'Mate in one.', fen: K('6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1') },
    { kind: 'puzzle', prompt: 'Win a free piece.', fen: K('4k3/8/8/3b4/8/8/3R4/4K3 w - - 0 1') },
    { kind: 'quiz', question: 'Black to move, king on h8, no legal moves, not in check. Result?', options: ['White wins', 'Draw by stalemate', 'Black wins', 'Black must pass'], answer: 1, explain: 'No legal moves and not in check = stalemate = draw.' },
    { kind: 'move', prompt: 'Castle queenside.', fen: K('r3kbnr/pppqpppp/2n5/3p1b2/3P1B2/2N5/PPPQPPPP/R3KBNR w KQkq - 6 5'), accept: ['O-O-O'] },
    { kind: 'puzzle', prompt: 'You are Black. Stop the threat on f7.', moves: ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4'], accept: ['g6', 'Qe7', 'Qf6'] },
  ],
};

/* ═════════════════════════ LEVEL 2 · INTERMEDIATE ═════════════════════════ */

const intermediate: CourseLevel = {
  id: 'intermediate',
  title: 'Intermediate',
  range: '800 – 1400',
  color: '#38bdf8',
  blurb: 'Tactics that win games: forks, pins, skewers, discoveries and mating patterns — plus your first real endgames.',
  units: [
    {
      id: 'i1',
      title: 'Double Attacks',
      icon: '⑂',
      lessons: [
        {
          id: 'i1-forks',
          title: 'Forks',
          summary: 'One piece, two targets.',
          steps: [
            {
              kind: 'explain',
              title: 'The fork',
              fen: K('r3k3/2N5/8/8/8/8/4P3/4K3 b - - 0 1'),
              arrows: [['c7', 'e8', '#f87171'], ['c7', 'a8', '#f87171']],
              text: ['A **fork** attacks two pieces at once. The opponent can only save one. Knights are the classic forking piece because their jumps are hard to see.'],
            },
            { kind: 'puzzle', prompt: 'Knight fork: win the rook.', fen: K('r3k3/8/8/3N4/8/8/4P3/4K3 w - - 0 1'), hint: 'Check the king and hit a8 at the same time.' },
            { kind: 'puzzle', prompt: 'Fork the king and the queen.', fen: K('4k3/7p/q7/3N4/8/8/7P/4K3 w - - 0 1') },
            { kind: 'puzzle', prompt: 'A queen can fork too. Check and win the rook.', fen: K('8/6k1/8/8/r7/8/5PPP/3Q2K1 w - - 0 1') },
            { kind: 'puzzle', prompt: 'Pawn fork! Push a pawn to attack two pieces.', fen: K('r3k3/ppp2ppp/2n1n3/8/3P4/8/PPP2PPP/R1B1KB2 w - - 0 1'), accept: ['d5'], hint: 'Which pawn move attacks both knights?' },
          ],
        },
        {
          id: 'i1-double',
          title: 'Double attacks & loose pieces',
          summary: '“Loose pieces drop off.”',
          steps: [
            {
              kind: 'explain',
              title: 'Loose pieces drop off',
              fen: K('r3k3/7p/8/8/8/8/P7/1QK4n w - - 0 1'),
              arrows: [['b1', 'e4', '#fbbf24'], ['e4', 'a8', '#f87171'], ['e4', 'h1', '#f87171'], ['e4', 'e8', '#f87171']],
              text: ['Undefended pieces are targets for double attacks. A queen in the middle of the board can often hit two loose pieces at once.'],
            },
            { kind: 'puzzle', prompt: 'Find the queen move that attacks three things at once.', fen: K('r3k3/7p/8/8/8/8/P7/1QK4n w - - 0 1') },
          ],
        },
      ],
      checkpoint: [
        { kind: 'puzzle', prompt: 'Win material with a fork.', fen: K('2r3k1/7p/8/3N4/8/8/7P/6K1 w - - 0 1') },
        { kind: 'puzzle', prompt: 'Fork the king and queen!', fen: K('6k1/3q3p/8/3N4/8/8/7P/6K1 w - - 0 1'), hint: 'A knight check that also hits d7.' },
        { kind: 'puzzle', prompt: 'Win material.', fen: K('4k3/8/8/3r1b2/8/8/8/3QK3 w - - 0 1') },
      ],
    },
    {
      id: 'i2',
      title: 'Pins & Skewers',
      icon: '📌',
      lessons: [
        {
          id: 'i2-pins',
          title: 'Pins',
          summary: 'A piece that can’t (or shouldn’t) move.',
          steps: [
            {
              kind: 'explain',
              title: 'Absolute and relative pins',
              fen: K('4k3/8/4n3/8/3P4/8/8/4RK2 w - - 0 1'),
              arrows: [['e1', 'e8', '#fbbf24']],
              text: [
                'A **pin** attacks a piece that can’t move without exposing something more valuable behind it. If the king is behind, the pin is **absolute** — moving would be illegal.',
                '**Attack the pinned piece again** — it can’t run away.',
              ],
            },
            { kind: 'puzzle', prompt: 'The knight is pinned. Attack it with a pawn!', fen: K('4k3/8/4n3/8/3P4/8/8/4RK2 w - - 0 1') },
            { kind: 'puzzle', prompt: 'Pin the queen to the king.', fen: K('6k1/6pp/8/3q4/8/1P6/6PP/4KB2 w - - 0 1') },
          ],
        },
        {
          id: 'i2-skewers',
          title: 'Skewers',
          summary: 'A pin in reverse.',
          steps: [
            {
              kind: 'explain',
              title: 'The skewer',
              fen: K('1r2k3/8/8/8/8/8/8/4K2Q w - - 0 1'),
              arrows: [['h1', 'h8'], ['h8', 'b8', '#fbbf24']],
              text: ['In a **skewer** the more valuable piece is in front. It must move away — and you capture what was behind it.'],
            },
            { kind: 'puzzle', prompt: 'Skewer the king and win the rook.', fen: K('1r2k3/8/8/8/8/8/8/4K2Q w - - 0 1'), solveMoves: 2 },
            { kind: 'puzzle', prompt: 'Bishop skewer: win the rook behind the king.', fen: K('r7/6pp/8/3k3B/8/8/6PP/4K3 w - - 0 1'), solveMoves: 2 },
          ],
        },
      ],
      checkpoint: [
        { kind: 'puzzle', prompt: 'Use the pin to win material.', fen: K('4k3/4r3/8/8/8/8/3P4/2B1RK2 w - - 0 1'), hint: 'The rook on e7 can’t leave the e-file.' },
        { kind: 'puzzle', prompt: 'Skewer!', fen: K('8/7p/q2k4/8/8/8/7P/4KR2 w - - 0 1'), solveMoves: 2 },
        { kind: 'quiz', question: 'In a skewer, the piece in front is…', options: ['Less valuable than the one behind', 'More valuable than the one behind', 'Always a pawn', 'Always the king'], answer: 1, explain: 'The valuable piece in front must move, exposing the one behind.' },
      ],
    },
    {
      id: 'i3',
      title: 'Discoveries & Overloading',
      icon: '⚡',
      lessons: [
        {
          id: 'i3-disc',
          title: 'Discovered attacks',
          summary: 'Move one piece to unleash another.',
          steps: [
            {
              kind: 'explain',
              title: 'Discovered attack',
              fen: K('3k4/8/8/q7/8/8/3B4/3RK3 w - - 0 1'),
              arrows: [['d2', 'a5', '#4ade80'], ['d1', 'd8', '#f87171']],
              text: ['When a piece moves out of the way of a rook, bishop or queen, it **discovers** an attack. If the piece that moves also makes a threat, the opponent can’t answer both.'],
            },
            { kind: 'puzzle', prompt: 'Discovered check wins the queen.', fen: K('3k4/8/8/q7/8/8/3B4/3RK3 w - - 0 1') },
            { kind: 'puzzle', prompt: 'Unleash the bishop with a knight move.', fen: K('r3k2r/ppp2ppp/8/3q4/8/2N5/PPPB1PPP/R2QKB1R w KQkq - 0 1') },
          ],
        },
        {
          id: 'i3-overload',
          title: 'Overloaded defenders',
          summary: 'One defender, two jobs.',
          steps: [
            {
              kind: 'explain',
              title: 'Overloading',
              fen: K('2r3k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1'),
              arrows: [['e2', 'e8'], ['c8', 'e8', '#f87171']],
              text: ['A defender that must guard two things is **overloaded**. Make it choose — and win whatever it lets go.'],
            },
            { kind: 'puzzle', prompt: 'Mate in 2: overload the back-rank defender.', fen: K('2r3k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1'), solveMoves: 2 },
          ],
        },
      ],
      checkpoint: [
        { kind: 'puzzle', prompt: 'Discovered attack — with check!', fen: K('8/7p/8/4k3/3q4/8/3N3P/3RK3 w - - 0 1') },
        { kind: 'puzzle', prompt: 'Mate in 2.', fen: K('3r2k1/5ppp/8/8/8/8/3QRPPP/6K1 w - - 0 1'), solveMoves: 2 },
      ],
    },
    {
      id: 'i4',
      title: 'Checkmate Patterns',
      icon: '♛',
      lessons: [
        {
          id: 'i4-patterns',
          title: 'Five mates to know',
          summary: 'Back rank, smothered, queen & bishop, Arabian, ladder.',
          steps: [
            {
              kind: 'explain',
              title: 'Smothered mate',
              fen: K('6rk/5Npp/8/8/8/8/8/6K1 b - - 0 1'),
              text: ['A knight mates a king that is surrounded — smothered — by its own pieces.'],
            },
            { kind: 'puzzle', prompt: 'Smothered mate in one.', fen: K('6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1') },
            { kind: 'puzzle', prompt: 'Queen + bishop battery: mate in one.', fen: K('7k/5pp1/8/8/4Q3/3B4/8/6K1 w - - 0 1') },
            { kind: 'puzzle', prompt: 'Arabian mate (rook + knight) in one.', fen: K('7k/8/5N2/8/8/8/8/6RK w - - 0 1') },
            { kind: 'puzzle', prompt: 'Back rank again — mate in one.', fen: K('3r2k1/5ppp/8/8/8/8/5PPP/3RR1K1 w - - 0 1'), hint: 'Trade off the defender first? No — look for a check it can’t meet.' },
          ],
        },
      ],
      checkpoint: [
        { kind: 'puzzle', prompt: 'Mate in one.', fen: K('5rk1/5p1p/8/8/8/2Q5/1B6/6K1 w - - 0 1') },
        { kind: 'puzzle', prompt: 'Mate in one.', fen: K('r5rk/6pp/8/4N3/8/8/8/6K1 w - - 0 1') },
        { kind: 'puzzle', prompt: 'Mate in one.', fen: K('7k/6pp/8/8/8/8/5PPP/4R1K1 w - - 0 1') },
      ],
    },
    {
      id: 'i5',
      title: 'Endgame Foundations',
      icon: '♔',
      lessons: [
        {
          id: 'i5-square',
          title: 'The rule of the square',
          summary: 'Can your king catch the pawn?',
          steps: [
            {
              kind: 'explain',
              title: 'The square',
              fen: K('8/8/8/8/p2K4/8/8/7k w - - 0 1'),
              highlight: ['a4', 'd4', 'd1', 'a1'],
              text: ['Draw a square from the pawn to its promotion rank. If the defending king can step **into** that square, it catches the pawn.'],
            },
            { kind: 'quiz', question: 'White to move. Can the white king catch the a-pawn?', fen: K('8/8/8/8/p2K4/8/8/7k w - - 0 1'), options: ['Yes', 'No'], answer: 0, explain: 'The king is already inside the square a4–d4–d1–a1, so it catches the pawn.' },
          ],
        },
        {
          id: 'i5-opposition',
          title: 'King & pawn: the opposition',
          summary: 'Whoever must move gives way.',
          steps: [
            {
              kind: 'explain',
              title: 'The opposition',
              fen: K('8/8/4k3/8/4K3/8/4P3/8 w - - 0 1'),
              arrows: [['e4', 'e6', '#fbbf24']],
              text: [
                'Kings facing each other with one square between them are in **opposition**. The side that must move has to give way.',
                'In K+P vs K: put your king **in front of** the pawn and win the opposition — a spare pawn move often does the trick.',
              ],
            },
            { kind: 'play', prompt: 'Win this king and pawn endgame — promote the pawn.', fen: K('8/8/4k3/8/4K3/8/4P3/8 w - - 0 1'), goal: 'win' },
            { kind: 'play', prompt: 'Now defend: hold the draw with Black.', fen: K('8/4k3/8/8/4P3/4K3/8/8 b - - 0 1'), goal: 'draw' },
          ],
        },
        {
          id: 'i5-rook',
          title: 'King + Rook vs King',
          summary: 'The most important basic mate.',
          steps: [
            {
              kind: 'explain',
              title: 'Box, then mate',
              fen: K('8/8/8/4k3/8/8/8/R3K3 w - - 0 1'),
              text: ['Cut the king off with your rook, bring your king up to take the opposition, then check along the edge. Keep the rook away from the enemy king.'],
            },
            { kind: 'play', prompt: 'Checkmate with King + Rook.', fen: K('8/8/8/4k3/8/8/8/R3K3 w - - 0 1'), goal: 'mate' },
          ],
        },
      ],
      checkpoint: [
        { kind: 'quiz', question: 'Black to move. Can the black king catch White’s h-pawn?', fen: K('8/8/8/7P/8/8/k7/7K b - - 0 1'), options: ['Yes', 'No'], answer: 1, explain: 'The pawn needs 3 moves; the king on a2 is far outside the square h5–e5–e8–h8.' },
        { kind: 'quiz', question: 'In K+P vs K, where should the attacking king stand?', options: ['Behind the pawn', 'In front of the pawn', 'Next to the enemy king, always', 'It doesn’t matter'], answer: 1, explain: 'In front of the pawn, ideally two squares ahead.' },
      ],
    },
  ],
  exam: [
    { kind: 'puzzle', prompt: 'Fork!', fen: K('2r3k1/7p/8/3N4/8/8/7P/6K1 w - - 0 1') },
    { kind: 'puzzle', prompt: 'Skewer the king.', fen: K('1r2k3/8/8/8/8/8/8/4K2Q w - - 0 1'), solveMoves: 2 },
    { kind: 'puzzle', prompt: 'Discovered check wins material.', fen: K('3k4/8/8/q7/8/8/3B4/3RK3 w - - 0 1') },
    { kind: 'puzzle', prompt: 'Mate in one.', fen: K('6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1') },
    { kind: 'puzzle', prompt: 'Mate in 2.', fen: K('2r3k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1'), solveMoves: 2 },
    { kind: 'quiz', question: 'Kings face each other with one square between. It is White to move. Who has the opposition?', options: ['White', 'Black'], answer: 1, explain: 'The side NOT to move has the opposition.' },
  ],
};

/* ═══════════════════════════ LEVEL 3 · ADVANCED ═══════════════════════════ */

const advanced: CourseLevel = {
  id: 'advanced',
  title: 'Advanced',
  range: '1400 – 2000',
  color: '#4ade80',
  blurb: 'Think like a strong player: pawn structures, piece quality, calculation, rook endgames and planning.',
  units: [
    {
      id: 'a1',
      title: 'Pawn Structures',
      icon: '♟',
      lessons: [
        {
          id: 'a1-iqp',
          title: 'The isolated queen’s pawn',
          summary: 'Dynamic strength or static weakness?',
          steps: [
            {
              kind: 'explain',
              title: 'The IQP',
              moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'c5', 'cxd5', 'exd5', 'Nf3', 'Nc6', 'g3', 'Nf6', 'Bg2', 'Be7', 'O-O', 'O-O', 'dxc5', 'Bxc5'],
              arrows: [['d5', 'd4', '#fbbf24']],
              flip: true,
              text: [
                'Black’s d5 pawn has no neighbours on the c- or e-files: it is **isolated**. It gives Black open lines, active pieces and the e4/c4 outposts.',
                'Plans **with** the IQP: attack, keep pieces on, push …d4 at the right moment. Plans **against** it: blockade d4 with a knight and trade pieces into an endgame.',
              ],
            },
            { kind: 'quiz', question: 'You play AGAINST the isolated pawn. What do you want?', options: ['Trade pieces and blockade the square in front of it', 'Keep all the pieces and attack your opponent’s king', 'Let the pawn advance'], answer: 0, explain: 'Every trade weakens the IQP side’s activity; the blockaded pawn becomes a long-term target.' },
            { kind: 'play', prompt: 'Play against the IQP: blockade d4 and trade pieces.', moves: ['e4', 'e6', 'd4', 'd5', 'exd5', 'exd5', 'Nf3', 'Nf6', 'Bd3', 'c5', 'dxc5', 'Bxc5', 'O-O', 'O-O'], goal: 'win', botElo: 1500 },
          ],
        },
        {
          id: 'a1-passed',
          title: 'Passed pawns',
          summary: 'Passed pawns must be pushed.',
          steps: [
            {
              kind: 'explain',
              title: 'Create and push the passer',
              fen: K('6k1/5ppp/8/1P6/8/8/5PPP/6K1 w - - 0 1'),
              arrows: [['b5', 'b8', '#4ade80']],
              text: ['A **passed pawn** has no enemy pawns in front of it or on adjacent files. In endgames it ties down the enemy king — a far-away (“outside”) passer is often decisive.'],
            },
            { kind: 'quiz', question: 'King and pawn endgame: White has an outside passed pawn on the b-file, all other pawns balanced. Usually…', options: ['White is winning', 'It is a draw', 'Black is winning'], answer: 0, explain: 'The outside passer decoys the enemy king, and White’s king then eats the other pawns.' },
          ],
        },
      ],
      checkpoint: [
        { kind: 'quiz', question: 'Doubled pawns are usually…', options: ['A weakness', 'A strength', 'Irrelevant'], answer: 0, explain: 'They can’t protect each other and often become targets — although they can control useful squares.' },
        { kind: 'quiz', question: 'Which side should you attack on?', options: ['The side your pawn chain points to', 'The opposite side', 'Always the queenside'], answer: 0, explain: 'Pawn chains point toward where you have more space — attack there.' },
      ],
    },
    {
      id: 'a2',
      title: 'Piece Quality',
      icon: '♝',
      lessons: [
        {
          id: 'a2-bishops',
          title: 'Good & bad bishops, outposts',
          summary: 'Not all pieces are worth the same.',
          steps: [
            {
              kind: 'explain',
              title: 'Bad bishop',
              fen: K('4k3/8/4p3/3pP3/3P4/4B3/8/4K3 w - - 0 1'),
              text: ['A bishop blocked by its own pawns on its colour is **bad**. Put your pawns on the opposite colour to your bishop, or trade the bad bishop.'],
            },
            {
              kind: 'explain',
              title: 'Outposts',
              moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Be2', 'e5', 'Nb3', 'Be7', 'O-O', 'O-O', 'Be3', 'Be6'],
              highlight: ['d5'],
              text: ['**d5** can never be attacked by a black pawn (no c- or e-pawn can reach it). It is a perfect **outpost** for a white knight.'],
            },
            { kind: 'play', prompt: 'Exploit the d5 outpost.', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Be2', 'e5', 'Nb3', 'Be7', 'O-O', 'O-O', 'Be3', 'Be6'], goal: 'win', botElo: 1600 },
          ],
        },
        {
          id: 'a2-rooks',
          title: 'Rooks: open files & the 7th rank',
          summary: 'Activate your heaviest pieces.',
          steps: [
            {
              kind: 'explain',
              title: 'Open files',
              fen: K('3r2k1/pp3ppp/8/8/8/8/PP3PPP/3R2K1 w - - 0 1'),
              arrows: [['d1', 'd7', '#4ade80']],
              text: ['Rooks belong on **open files** and, when possible, on the **7th rank** where they attack pawns and trap the king.'],
            },
            { kind: 'quiz', question: 'Where is a rook usually strongest in the middlegame?', options: ['Behind its own pawns', 'On an open file', 'In the corner'], answer: 1, explain: 'Open files let rooks penetrate the enemy camp.' },
          ],
        },
      ],
      checkpoint: [
        { kind: 'quiz', question: 'Your bishop is on light squares. Where should most of your pawns go?', options: ['Light squares', 'Dark squares'], answer: 1, explain: 'Pawns on the opposite colour leave your bishop free.' },
        { kind: 'quiz', question: 'An outpost is a square that…', options: ['Enemy pawns can never attack', 'Is on the edge of the board', 'Is next to your king'], answer: 0, explain: 'Pieces on outposts can only be removed by enemy pieces, not pawns.' },
      ],
    },
    {
      id: 'a3',
      title: 'Calculation & Combinations',
      icon: '🧮',
      lessons: [
        {
          id: 'a3-forcing',
          title: 'Checks, captures, threats',
          summary: 'Calculate forcing moves first.',
          steps: [
            {
              kind: 'explain',
              title: 'Candidate moves',
              text: [
                'Strong players scan **forcing moves** first: **checks, captures, threats** — for both sides.',
                'Calculate each line to the end, then **blunder-check**: what is the opponent’s most forcing reply?',
              ],
            },
            { kind: 'puzzle', prompt: 'Mate in 2.', fen: K('3r2k1/5ppp/8/8/8/8/3QRPPP/6K1 w - - 0 1'), solveMoves: 2 },
            { kind: 'puzzle', prompt: 'Win decisive material (2 moves).', fen: K('1r2k3/8/8/8/8/8/8/4K2Q w - - 0 1'), solveMoves: 2 },
            { kind: 'puzzle', prompt: 'Black grabbed a pawn. Punish it.', fen: K('6k1/5ppp/8/8/8/8/1q3PPP/3R2K1 w - - 0 1') },
          ],
        },
        {
          id: 'a3-sacs',
          title: 'Sacrifices that work',
          summary: 'Give material to get more back.',
          steps: [
            {
              kind: 'explain',
              title: 'Why sacrifice?',
              text: ['A sacrifice gives up material for a **concrete** gain: mate, more material back, or a crushing attack. Calculate until you see the payoff — not just hope.'],
            },
            { kind: 'puzzle', prompt: 'Sacrifice to deliver mate (2 moves).', fen: K('2r3k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1'), solveMoves: 2 },
            { kind: 'puzzle', prompt: 'Find the forcing sequence (mate in 2).', fen: K('6k1/5ppp/8/8/8/8/5PPP/1Q2R1K1 w - - 0 1'), solveMoves: 2 },
          ],
        },
      ],
      checkpoint: [
        { kind: 'puzzle', prompt: 'Mate in 2.', fen: K('6k1/5ppp/8/8/8/8/5PPP/1Q2R1K1 w - - 0 1'), solveMoves: 2 },
        { kind: 'puzzle', prompt: 'Win material.', fen: K('3q4/6kp/8/8/8/8/3B3P/3RK3 w - - 0 1') },
      ],
    },
    {
      id: 'a4',
      title: 'Rook Endgames',
      icon: '♖',
      lessons: [
        {
          id: 'a4-philidor',
          title: 'Philidor: the defence',
          summary: 'Hold the draw a pawn down.',
          steps: [
            {
              kind: 'explain',
              title: 'Philidor position',
              fen: K('4k3/8/r7/3PK3/8/8/8/7R b - - 0 1'),
              arrows: [['a6', 'g6', '#4ade80']],
              text: [
                'Defending king on the queening square, rook on the **3rd rank** (6th from the attacker) to keep the enemy king out.',
                'When the pawn advances to the 6th, drop the rook to the back and **check from behind**.',
              ],
            },
            { kind: 'play', prompt: 'Hold the Philidor draw as Black.', fen: K('4k3/8/r7/3PK3/8/8/8/7R b - - 0 1'), goal: 'draw' },
          ],
        },
        {
          id: 'a4-lucena',
          title: 'Lucena: the win',
          summary: 'Build a bridge.',
          steps: [
            {
              kind: 'explain',
              title: 'Lucena position',
              fen: K('1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1'),
              arrows: [['c1', 'd1'], ['d1', 'd4', '#fbbf24']],
              text: ['Check the defending king away, then put your rook on the **4th rank** to block the checks — “building a bridge” — and promote.'],
            },
            { kind: 'play', prompt: 'Win the Lucena position.', fen: K('1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1'), goal: 'win' },
          ],
        },
      ],
      checkpoint: [
        { kind: 'quiz', question: 'In the Philidor defence, where does the defending rook stand at first?', options: ['On its 3rd rank', 'Behind the pawn immediately', 'On the back rank'], answer: 0, explain: 'On the 3rd rank (6th from the attacker) until the pawn advances.' },
        { kind: 'quiz', question: '“Building a bridge” is the winning technique in…', options: ['The Lucena position', 'The Philidor position', 'Queen vs Rook'], answer: 0, explain: 'In the Lucena, the rook on the 4th rank shields the king from checks.' },
      ],
    },
    {
      id: 'a5',
      title: 'Planning & Prophylaxis',
      icon: '🧭',
      lessons: [
        {
          id: 'a5-plans',
          title: 'Making a plan',
          summary: 'Weaknesses → targets → plan.',
          steps: [
            {
              kind: 'explain',
              title: 'How to find a plan',
              text: [
                '1. List the **weaknesses** in both camps (loose pawns, holes, exposed kings).',
                '2. Ask what your **worst piece** is and improve it.',
                '3. **Prophylaxis**: ask “what does my opponent want?” and stop it if it’s cheap.',
              ],
            },
            { kind: 'quiz', question: 'Your opponent wants …Bg4 pinning your knight. A prophylactic move is…', options: ['h3', 'a4', 'Qd2', 'O-O-O'], answer: 0, explain: 'h3 takes away g4 before the pin happens.' },
            { kind: 'play', prompt: 'Squeeze this Carlsbad structure and deny counterplay.', moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'cxd5', 'exd5', 'Bg5', 'Be7', 'e3', 'O-O', 'Bd3', 'Nbd7', 'Qc2', 'Re8', 'Nf3', 'Nf8', 'O-O', 'c6'], goal: 'win', botElo: 1800 },
          ],
        },
      ],
      checkpoint: [
        { kind: 'quiz', question: 'Prophylaxis means…', options: ['Preventing your opponent’s plan', 'Attacking at all costs', 'Trading every piece'], answer: 0, explain: 'Stop the opponent’s best idea before it happens.' },
        { kind: 'quiz', question: 'With a big material advantage, you usually want to…', options: ['Trade pieces (not pawns)', 'Keep every piece on', 'Offer a draw'], answer: 0, explain: 'Simplify: each trade makes your extra material count for more.' },
      ],
    },
  ],
  exam: [
    { kind: 'puzzle', prompt: 'Mate in 2.', fen: K('6k1/5ppp/8/8/8/8/5PPP/1Q2R1K1 w - - 0 1'), solveMoves: 2 },
    { kind: 'puzzle', prompt: 'Win material.', fen: K('3q4/6kp/8/8/8/8/3B3P/3RK3 w - - 0 1') },
    { kind: 'puzzle', prompt: 'Mate in 2.', fen: K('3r2k1/5ppp/8/8/8/8/3QRPPP/6K1 w - - 0 1'), solveMoves: 2 },
    { kind: 'quiz', question: 'Against an isolated queen’s pawn you should usually…', options: ['Trade pieces and blockade it', 'Open the position for attack', 'Avoid all exchanges'], answer: 0, explain: 'Blockade and simplify.' },
    { kind: 'quiz', question: 'In the Lucena position, the key idea is…', options: ['Building a bridge', 'Checking from behind', 'Rook on the 3rd rank'], answer: 0, explain: 'Rook to the 4th rank to shelter the king.' },
  ],
};

export const COURSE: CourseLevel[] = [beginner, intermediate, advanced];

/** Flat, ordered list of every lesson and test, for "continue" and unlocking. */
export interface CourseItem {
  id: string;
  kind: 'lesson' | 'checkpoint' | 'exam';
  title: string;
  level: CourseLevel;
  unit?: CourseUnit;
  lesson?: CourseLesson;
  steps: CourseStep[];
}

export const COURSE_ITEMS: CourseItem[] = COURSE.flatMap((level) => [
  ...level.units.flatMap((unit) => [
    ...unit.lessons.map((lesson) => ({ id: lesson.id, kind: 'lesson' as const, title: lesson.title, level, unit, lesson, steps: lesson.steps })),
    { id: `${unit.id}-checkpoint`, kind: 'checkpoint' as const, title: `${unit.title} — Checkpoint`, level, unit, steps: unit.checkpoint },
  ]),
  { id: `${level.id}-exam`, kind: 'exam' as const, title: `${level.title} Final Exam`, level, steps: level.exam },
]);

export function courseItem(id: string) {
  return COURSE_ITEMS.find((x) => x.id === id);
}

export function recommendedLevel(elo: number): CourseLevel['id'] {
  if (elo < 800) return 'beginner';
  if (elo < 1400) return 'intermediate';
  return 'advanced';
}
