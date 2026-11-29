import { useEffect, useRef, useState } from 'react';
import { useStore } from '../state/store';
import type { MoveRecord } from '../state/types';
import { AI_MODELS, AiCoachError, DEFAULT_AI_MODEL, streamMoveComment } from '../lib/aiCoach';
import { navigate } from '../lib/router';

const KEY_CLASSES = new Set(['brilliant', 'great', 'inaccuracy', 'mistake', 'blunder']);

/** The AI coach's comment on one move, shown inside the coach card. */
export function AiCoachLine({ rec, userColor }: { rec: MoveRecord; userColor: 'w' | 'b' }) {
  const ai = useStore((s) => s.settings.aiCoach);
  const rating = useStore((s) => s.elo);
  const [text, setText] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [error, setError] = useState<{ msg: string; kind: string } | null>(null);
  const [requested, setRequested] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const enabled = !!ai?.enabled;
  const provider = ai?.provider ?? 'anthropic';
  const model = provider === 'openai' ? ai?.openaiModel ?? '' : ai?.model ?? DEFAULT_AI_MODEL;
  const auto = enabled && rec.cls && (ai?.mode !== 'key' || KEY_CLASSES.has(rec.cls));
  const shouldRun = enabled && !!rec.cls && (auto || requested);

  useEffect(() => {
    if (!shouldRun) return;
    const ctl = new AbortController();
    abortRef.current = ctl;
    setText('');
    setError(null);
    setState('loading');
    streamMoveComment({ rec, userColor, rating }, { provider, model }, setText, ctl.signal)
      .then((t) => {
        setText(t);
        setState('done');
      })
      .catch((e) => {
        if (ctl.signal.aborted) return;
        setState('error');
        setError(e instanceof AiCoachError ? { msg: e.message, kind: e.kind } : { msg: 'The AI coach is unavailable right now.', kind: 'other' });
      });
    return () => ctl.abort();
    // rec identity changes per move; model change re-asks
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec.fenBefore, rec.uci, rec.cls, shouldRun, provider, model]);

  if (!enabled) return null;
  const modelName = AI_MODELS.find((m) => m.id === model)?.name ?? model;
  const label = provider === 'openai' ? 'AI coach · GPT' : 'AI coach';

  if (!shouldRun) {
    return (
      <button className="btn sm ai-ask" onClick={() => setRequested(true)}>
        ✨ Ask the AI coach
      </button>
    );
  }

  if (state === 'error' && error) {
    if (error.kind === 'invalid' || error.kind === 'refusal') return null; // fall back silently to the engine notes above
    return (
      <div className="ai-line ai-error">
        <span>✨ {error.msg}</span>
        {(error.kind === 'no-key' || error.kind === 'auth' || error.kind === 'model') && (
          <button className="btn sm" onClick={() => navigate('/settings')}>
            Settings
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="ai-line" title={`AI coach · ${modelName} · grounded in Stockfish analysis`}>
      <span className="ai-badge">✨ {label}</span>
      {text ? <span className="ai-text">{text}</span> : <span className="muted">thinking about your move…</span>}
      {state === 'loading' && text && <span className="ai-caret" />}
    </div>
  );
}
