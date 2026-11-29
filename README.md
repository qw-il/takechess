# Chess Ascent

A chess training web app that takes players from beginner (~400) to master (2400+). Everything runs in the browser: Stockfish 18 (WebAssembly) runs in Web Workers, and progress is saved to `localStorage`.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static build in dist/ (deploy anywhere; uses relative paths)
```

## Features

- **Interactive board**: drag-and-drop and click-to-move, legal-move dots, right-click-and-drag planning arrows and right-click circles (hold Shift for red, Alt for blue, Shift+Alt for yellow; left-click clears), premoves (right-click cancels), promotion picker, flip (`F`), and history browsing (`←`/`→`). Includes a custom chunky cel-shaded piece set, glow highlights, capture bursts, and a king that shatters into shards on checkmate.
- **22 human-like bots** (400–2500 in 100-point steps), each with a persona and play style. Below 1800, bots sample from Stockfish's MultiPV candidates at a shallow, rating-scaled depth with a rating-dependent softmax temperature. Their mistakes are plausible moves, not random blunders. From 1800 up they use `UCI_LimitStrength`/`UCI_Elo`.
- **ELO placement**: 1–3 games against Arthur, an adaptive calibration bot that re-tunes its strength every 3 moves based on your accuracy and blunders. You get an estimated rating plus opening/middlegame/endgame accuracy and your most common error type.
- **Live coaching**: every move is classified (Brilliant, Great, Best, Good, Book, Inaccuracy, Mistake, Blunder) using win-probability loss. A coach popover anchored to the move explains why in plain English (hanging pieces, forks, missed captures and mates, development, king safety). "Show why" draws the best line and the refutation.
- **AI coach (optional, Claude or GPT)**: add an Anthropic or OpenAI API key in Settings. In training, sparring and drill games, Claude then comments on each move in plain English: what it does, whether it was good or bad, and how it may affect the game.
  - Stockfish decides the verdict; Claude only explains it, using the engine's facts.
  - A comment that mentions a move outside the analysis is hidden.
  - Model choice: Claude Opus 5.5 (default), Sonnet 5.5 or Haiku 5.5. For GPT, the list shows the chat models your OpenAI key can use. Mode: "every move" or "key moves only".
  - Each key is stored only in your browser (not in backups) and sent only to that provider's API. Server-side refusal fallback is enabled for Opus and Sonnet.
- **Takeback & Retry** (Training Mode): after a mistake or blunder the bot waits. You can retry, take a hint that highlights the piece to move, or keep your move.
- **Training vs Rated**: Rated Match hides feedback and the eval bar, disables takebacks, offers clocks (10+0, 5+3, 15+10), and changes your ELO.
- **Mistake-to-Puzzle deck**: every mistake and blunder (including ones you retried) becomes a puzzle. Reviews follow a Leitner spaced-repetition schedule (1/3/7/14/30/60 days).
- **Chess Course** (guided path): Beginner → Intermediate → Advanced in 15 units and 32 lessons. Lessons mix board explanations, "make the move" drills, engine-graded puzzles, quizzes and play-it-out exercises. Each unit ends with a checkpoint test (pass with 70%, and you can also take it early to skip the unit's lessons) and each level with a final exam. Lessons unlock in order, scores are shown as stars, and the starting level is recommended from your rating. All 136 positions were validated with Stockfish.
- **Opening Trainer**: 9 annotated opening courses (Italian, London, Queen's Gambit and Ruy Lopez as White; Scandinavian, Caro-Kann, French, Najdorf and King's Indian as Black). Together they have 23 lines, with key ideas and pitfalls for each opening.
  - *Learn*: step through a line with a note on every move.
  - *Practice*: play your side from memory while the bot plays book replies. Hints come in stages, and wrong moves are explained. Lines are scheduled with spaced repetition ("Smart review" picks due and weak lines).
  - *Play it out*: continue from the end of a line against a bot.
- **Curriculum**: lessons for each tier (Beginner → Pro) with engine-checked "find the move" drills and play-it-out drills (ladder mate, K+Q, opposition, Philidor, Lucena, Q vs R, IQP, outposts, prophylaxis…).
- **Opening & endgame sparring**: start from 12 opening tabiyas, 6 theoretical endgames, or any custom FEN, against a bot of any strength.
- **Post-game review**: accuracy, a clickable eval graph, Key Moments (largest win-probability swings), a move-quality table, and PGN copy/download.
- **Progress stats**: ELO history, accuracy trend by game phase, a weakness radar (Hanging Pieces, Missed Tactics, King Safety, Time Trouble, Opening, Endgame), and recommended lessons.
- **Audio**: synthesized WebAudio sounds for moves, captures, checks, the checkmate shatter and feedback. No asset files.
- **Persistence**: ELO history, games (PGN plus per-move analysis) and puzzle decks are stored locally. JSON backup export/import and PGN export are in Settings.

## Code map

| Path | What |
| --- | --- |
| `src/engine/engine.ts` | Stockfish worker wrapper (job queue, MultiPV parsing, cache) |
| `src/lib/useChessGame.ts` | Game controller: moves, bot replies, classification, takebacks, premoves, clocks, adaptive bot |
| `src/lib/evaluation.ts` | Win probability, move classification, accuracy |
| `src/lib/coach.ts` | Plain-English explanations and tactical heuristics |
| `src/lib/bots.ts` | Bot roster and human-like move selection |
| `src/lib/postgame.ts` | Game records, PGN, ELO, puzzles, key moments, placement estimate, radar |
| `src/data/` | Openings and curriculum (all drill positions are engine-validated) |
| `src/components/` | Board, pieces, coach popover, charts, game view |
| `src/pages/` | Dashboard, Play, Placement, Training, Lesson, Sparring, Blunder Review, Stats, Review, Settings |

## License note

`public/stockfish/` contains Stockfish.js 18 (lite, single-threaded), licensed under GPLv3 (see `public/stockfish/COPYING.txt`).
