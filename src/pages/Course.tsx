import { COURSE, COURSE_ITEMS, recommendedLevel } from '../data/course';
import { useStore } from '../state/store';
import { navigate } from '../lib/router';
import { isUnlocked, levelProgress, nextItem, overallProgress, unitDone } from '../lib/courseProgress';
import { tierLabel } from '../lib/bots';

export function Course() {
  const progress = useStore((s) => s.courseProgress);
  const elo = useStore((s) => s.elo);
  const placed = useStore((s) => s.placed);
  const overall = overallProgress(progress);
  const next = nextItem(progress, elo, placed);
  const rec = placed ? recommendedLevel(elo) : 'beginner';

  return (
    <div className="page course-page">
      <div className="course-hero card glow">
        <div className="ring" style={{ ['--p' as string]: overall.pct } as React.CSSProperties}>
          <span>{overall.pct}%</span>
        </div>
        <div className="grow">
          <div className="kicker">THE CHESS ASCENT COURSE</div>
          <h1>Beginner → Intermediate → Advanced</h1>
          <p className="muted">
            {COURSE.reduce((a, l) => a + l.units.length, 0)} units of short interactive lessons: explanations on the board, “make the move” drills, engine-checked puzzles, quizzes and
            play-it-out exercises. Each unit ends with a checkpoint test, and each level with a final exam.
          </p>
          <div className="row gap wrap">
            {next ? (
              <button className="btn btn-primary big" onClick={() => navigate(`/course/${next.id}`)}>
                ▶ {overall.done ? 'Continue' : 'Start'}: {next.title}
              </button>
            ) : (
              <span className="chip chip-mint">🎓 Course complete!</span>
            )}
            <span className="muted small">
              {placed ? (
                <>
                  Your rating {elo} ({tierLabel(elo)}) → we recommend the <b>{COURSE.find((l) => l.id === rec)!.title}</b> level.
                </>
              ) : (
                <>
                  Not sure where to start?{' '}
                  <a href="#/placement">Take the placement match</a>.
                </>
              )}
            </span>
          </div>
        </div>
      </div>

      {COURSE.map((level) => {
        const lp = levelProgress(level, progress);
        return (
          <section key={level.id} className={`course-level ${level.id === rec ? 'recommended' : ''}`} style={{ ['--lvl' as string]: level.color } as React.CSSProperties}>
            <div className="course-level-head">
              <div>
                <div className="row gap" style={{ alignItems: 'center' }}>
                  <span className="tier-dot" style={{ background: level.color }} />
                  <h2>{level.title}</h2>
                  <span className="muted">{level.range}</span>
                  {level.id === rec && <span className="chip chip-mint">Recommended for you</span>}
                  {lp.examPassed && <span className="chip lvl-done">🏅 Level complete</span>}
                </div>
                <p className="muted small">{level.blurb}</p>
              </div>
              <div className="level-prog">
                <div className="bar">
                  <div className="bar-fill" style={{ width: `${Math.max(2, lp.pct)}%`, background: level.color }} />
                </div>
                <span className="small muted">
                  {lp.done}/{lp.total}
                </span>
              </div>
            </div>
            <div className="unit-grid">
              {level.units.map((unit, ui) => {
                const done = unitDone(unit.id, progress);
                const cp = progress[`${unit.id}-checkpoint`];
                return (
                  <div key={unit.id} className={`unit-card ${done ? 'done' : ''}`}>
                    <div className="unit-head">
                      <span className="unit-icon">{unit.icon}</span>
                      <div>
                        <div className="muted small">Unit {ui + 1}</div>
                        <b>{unit.title}</b>
                      </div>
                      {done && <span className="unit-check">✓</span>}
                    </div>
                    <div className="unit-items">
                      {unit.lessons.map((lesson) => {
                        const item = COURSE_ITEMS.find((x) => x.id === lesson.id)!;
                        const p = progress[lesson.id];
                        const unlocked = isUnlocked(item, progress);
                        const isNext = next?.id === lesson.id;
                        return (
                          <button
                            key={lesson.id}
                            className={`unit-item ${p?.done || done ? 'is-done' : ''} ${isNext ? 'is-next' : ''} ${unlocked ? '' : 'is-locked'}`}
                            onClick={() => unlocked && navigate(`/course/${lesson.id}`)}
                            title={unlocked ? lesson.summary : 'Finish the previous lesson (or pass this unit’s checkpoint) to unlock'}
                          >
                            <span className="ui-status">{p?.done || done ? '✓' : unlocked ? (isNext ? '▶' : '○') : '🔒'}</span>
                            <span className="grow">
                              {lesson.title}
                              <span className="muted small ui-sub">{lesson.summary}</span>
                            </span>
                            {p && p.total > 0 && <Stars score={p.best} total={p.total} />}
                          </button>
                        );
                      })}
                      <button className={`unit-item checkpoint ${cp?.done ? 'is-done' : ''} ${next?.id === `${unit.id}-checkpoint` ? 'is-next' : ''}`} onClick={() => navigate(`/course/${unit.id}-checkpoint`)}>
                        <span className="ui-status">{cp?.done ? '🏁' : '🎯'}</span>
                        <span className="grow">
                          Checkpoint
                          <span className="muted small ui-sub">{cp ? `Best ${cp.best}/${cp.total}${cp.done ? ' · passed' : ''}` : 'Pass to complete the unit — or test out'}</span>
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
              <button className={`unit-card exam-card ${lp.examPassed ? 'done' : ''}`} onClick={() => navigate(`/course/${level.id}-exam`)}>
                <span className="exam-icon">{lp.examPassed ? '🏅' : '🎓'}</span>
                <b>{level.title} Final Exam</b>
                <span className="muted small">
                  {progress[`${level.id}-exam`] ? `Best ${progress[`${level.id}-exam`].best}/${progress[`${level.id}-exam`].total}` : `Mixed test of the whole level · pass with ${Math.round(0.7 * 100)}%`}
                </span>
              </button>
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function Stars({ score, total }: { score: number; total: number }) {
  const r = total ? score / total : 0;
  const n = r >= 1 ? 3 : r >= 0.7 ? 2 : r > 0 ? 1 : 0;
  return (
    <span className="stars" title={`${score}/${total} first try`}>
      {[0, 1, 2].map((i) => (
        <i key={i} className={i < n ? 'on' : ''}>
          ★
        </i>
      ))}
    </span>
  );
}
