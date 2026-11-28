import { useEffect, useState } from 'react';
import { PieceSprite } from './components/Pieces';
import { AvatarDefs, BotAvatar } from './components/Avatar';
import { Icon, Logo } from './components/Icons';
import { EloChart } from './components/Charts';
import { useRoute, navigate } from './lib/router';
import { useStore } from './state/store';
import { useLive } from './state/live';
import { BOTS } from './lib/bots';
import { CLASS_META } from './lib/evaluation';
import { countClasses } from './lib/postgame';
import { warmUp } from './engine/engine';
import { Dashboard } from './pages/Dashboard';
import { PlayBot } from './pages/PlayBot';
import { Placement } from './pages/Placement';
import { Training } from './pages/Training';
import { LessonPage } from './pages/Lesson';
import { Sparring } from './pages/Sparring';
import { PuzzleDeck } from './pages/PuzzleDeck';
import { Stats } from './pages/Stats';
import { Review } from './pages/Review';
import { SettingsPage } from './pages/Settings';
import { Openings } from './pages/Openings';
import { Course } from './pages/Course';
import { CourseLessonPage } from './pages/CourseLesson';
import { OpeningCoursePage } from './pages/OpeningCourse';

const NAV = [
  { id: '', label: 'Dashboard', icon: Icon.dashboard },
  { id: 'course', label: 'Chess Course', sub: 'Beginner → Advanced', icon: Icon.cap },
  { id: 'play', label: 'Play Bot', sub: 'ELO: 400 – 2500', icon: Icon.bot },
  { id: 'placement', label: 'Placement Game', icon: Icon.hourglass },
  { id: 'openings', label: 'Opening Trainer', icon: Icon.knight },
  { id: 'training', label: 'Training & Lessons', icon: Icon.book },
  { id: 'puzzles', label: 'Blunder Review', icon: Icon.review },
  { id: 'stats', label: 'Progress Stats', icon: Icon.stats },
  { id: 'settings', label: 'Settings', icon: Icon.settings },
];

const CRUMBS: Record<string, string[]> = {
  '': ['Dashboard'],
  play: ['Chess Training', 'Bot Sparring', 'Play Bot'],
  placement: ['Chess Training', 'Bot Sparring', 'ELO Placement Match'],
  training: ['Chess Training', 'Training & Lessons'],
  lesson: ['Chess Training', 'Training & Lessons', 'Lesson'],
  sparring: ['Chess Training', 'Training & Lessons', 'Opening & Endgame Sparring'],
  puzzles: ['Chess Training', 'Blunder Review'],
  stats: ['Progress', 'Progress Stats'],
  review: ['Progress', 'Game Review'],
  settings: ['Settings'],
  openings: ['Chess Training', 'Opening Trainer'],
  course: ['Chess Training', 'Chess Course'],
};

export default function App() {
  const route = useRoute();
  const [panelOpen, setPanelOpen] = useState(true);
  const [navOpen, setNavOpen] = useState(false);
  useEffect(() => warmUp(), []);
  useEffect(() => setNavOpen(false), [route]);

  const section = route.path[0] ?? '';
  let page: React.ReactNode;
  switch (section) {
    case 'play':
      page = <PlayBot query={route.query} />;
      break;
    case 'placement':
      page = <Placement />;
      break;
    case 'training':
      page = <Training />;
      break;
    case 'lesson':
      page = <LessonPage id={route.path[1]} />;
      break;
    case 'sparring':
      page = <Sparring query={route.query} />;
      break;
    case 'puzzles':
      page = <PuzzleDeck />;
      break;
    case 'stats':
      page = <Stats />;
      break;
    case 'review':
      page = <Review id={route.path[1]} />;
      break;
    case 'settings':
      page = <SettingsPage />;
      break;
    case 'course':
      page = route.path[1] ? <CourseLessonPage id={route.path[1]} /> : <Course />;
      break;
    case 'openings':
      page = route.path[1] ? <OpeningCoursePage id={route.path[1]} query={route.query} /> : <Openings />;
      break;
    default:
      page = <Dashboard />;
  }
  const navSection = section === 'lesson' || section === 'sparring' ? 'training' : section === 'review' ? 'stats' : section;

  return (
    <div className={`app ${panelOpen ? '' : 'panel-closed'}`}>
      <PieceSprite />
      <AvatarDefs />
      <aside className={`sidebar ${navOpen ? 'open' : ''}`}>
        <div className="brand" onClick={() => navigate('/')}>
          <Logo />
          <div>
            <div className="brand-name">CHESS ASCENT</div>
            <div className="brand-sub">TRAINING ACADEMY</div>
          </div>
        </div>
        <ModeBadge />
        <nav>
          {NAV.map((n) => (
            <a key={n.id} href={`#/${n.id}`} className={`nav-item ${navSection === n.id ? 'active' : ''}`}>
              <span className="nav-icon">
                <n.icon />
              </span>
              <span>
                {n.label}
                {n.sub && <span className="nav-sub">{n.sub}</span>}
              </span>
            </a>
          ))}
        </nav>
        <SidebarFooter />
      </aside>
      {navOpen && <div className="nav-scrim" onClick={() => setNavOpen(false)} />}
      <main className="main">
        <header className="topbar">
          <button className="btn icon ghost menu-btn" onClick={() => setNavOpen(true)} aria-label="Open menu">
            ☰
          </button>
          <button className="btn icon ghost panel-btn" onClick={() => setPanelOpen((o) => !o)} aria-label="Toggle right panel" title="Toggle side panel">
            <Icon.panel />
          </button>
          <div className="crumbs">
            {(CRUMBS[section] ?? ['Dashboard']).map((c, i, arr) => (
              <span key={i} className={i === arr.length - 1 ? 'crumb current' : 'crumb'}>
                {i > 0 && <span className="sep">/</span>}
                {c}
              </span>
            ))}
          </div>
        </header>
        <div className="columns">
          <section className="center-col">{page}</section>
          {panelOpen && <RightPanel />}
        </div>
      </main>
    </div>
  );
}

function ModeBadge() {
  const placement = useStore((s) => s.placement);
  const placed = useStore((s) => s.placed);
  const mode = useStore((s) => s.settings.mode);
  const live = useLive((s) => s.modeLabel);
  let title = mode === 'training' ? 'Training Mode' : 'Rated Match';
  let sub = mode === 'training' ? 'Live feedback & takebacks' : 'Feedback after the game';
  if (placement.active) {
    title = 'ELO Calibration';
    sub = `(Game ${Math.min(3, placement.gameIds.length + 1)} of 3)`;
  } else if (!placed) {
    title = 'Unplaced';
    sub = 'Play the placement match';
  } else if (live) {
    title = live;
  }
  return (
    <div className="mode-badge" onClick={() => !placed && navigate('/placement')}>
      <div className="kicker">CURRENT MODE:</div>
      <div className="mode-row">
        <Icon.pulse />
        <div>
          <div className="mode-title">{title}</div>
          <div className="mode-sub">{sub}</div>
        </div>
      </div>
    </div>
  );
}

function SidebarFooter() {
  const elo = useStore((s) => s.elo);
  const placed = useStore((s) => s.placed);
  const due = useStore((s) => s.puzzles.filter((p) => p.due <= Date.now()).length);
  return (
    <div className="side-foot">
      <div className="side-stat">
        <span className="muted small">Your rating</span>
        <b>{placed ? elo : '—'}</b>
      </div>
      <div className="side-stat">
        <span className="muted small">Puzzles due</span>
        <b className={due ? 'gold' : ''}>{due}</b>
      </div>
    </div>
  );
}

function RightPanel() {
  const history = useStore((s) => s.eloHistory);
  const elo = useStore((s) => s.elo);
  const games = useStore((s) => s.games);
  const live = useLive();
  const moves = live.active ? live.moves : games[0]?.moves ?? [];
  const counts = countClasses(moves);
  const pills: { label: string; n: number; tone: string; icon: string }[] = [
    { label: 'Brilliant', n: counts.brilliant + counts.great, tone: 'cyan', icon: CLASS_META.brilliant.icon },
    { label: 'Best/Good', n: counts.best + counts.good + counts.book, tone: 'mint', icon: '👍' },
    { label: 'Inaccuracy', n: counts.inaccuracy, tone: 'yellow', icon: CLASS_META.inaccuracy.icon },
    { label: 'Mistake', n: counts.mistake, tone: 'orange', icon: CLASS_META.mistake.icon },
    { label: 'Blunder', n: counts.blunder, tone: 'red', icon: CLASS_META.blunder.icon },
  ];
  const activeBot = live.botId;
  return (
    <aside className="right-col">
      <div className="card">
        <div className="card-title">
          <Icon.stats /> ELO Progress
        </div>
        <EloChart history={history} current={elo} compact />
        <div className="chart-foot">
          <span>Low</span>
          <span>Medium</span>
          <span>High</span>
        </div>
      </div>
      <div className="card">
        <div className="card-title">
          <Icon.bot /> Live Bot Opponents <a className="card-link" href="#/play">All</a>
        </div>
        <div className="bot-strip">
          {BOTS.filter((b, i) => i % 2 === 0 || b.style === 'calibration' || b.id === activeBot).map((b) => (
            <button key={b.id} className={`bot-card ${activeBot === b.id ? 'active' : ''}`} onClick={() => navigate(`/play?bot=${b.id}`)}>
              <BotAvatar bot={b} size={40} />
              <div className="bot-card-name">{b.name}</div>
              <div className="bot-card-elo">
                {b.elo} ELO
                <br />
                <span className="muted">{activeBot === b.id ? 'Active' : b.tier}</span>
              </div>
            </button>
          ))}
        </div>
      </div>
      <div className="card">
        <div className="card-title">
          <Icon.target /> Move Quality Breakdown {!live.active && games[0] && <span className="muted small">· last game</span>}
        </div>
        <div className="pills">
          {pills.map((p) => (
            <span key={p.label} className={`pill tone-${p.tone}`}>
              <span className="pill-ic">{p.icon}</span>
              {p.label}: {p.n}
            </span>
          ))}
        </div>
      </div>
      <div className="card actions-card">
        <button className="btn wide" disabled={!live.canTakeback} onClick={() => live.takeback?.()}>
          <Icon.undo /> Takeback &amp; Retry Move (Training Mode)
        </button>
        <button className="btn wide" disabled={!live.active} onClick={() => live.askCoach()}>
          <Icon.chat /> Ask Coach
        </button>
      </div>
    </aside>
  );
}
