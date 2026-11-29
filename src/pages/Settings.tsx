import { sfx, SOUND_THEMES, previewTheme } from '../lib/sound';
import { useEffect, useRef, useState } from 'react';
import { AI_MODELS, AI_PROVIDERS, DEFAULT_AI_MODEL, getApiKey, setApiKey, testAiKey, listOpenAiModels, AiCoachError, type AiProvider } from '../lib/aiCoach';
import { useStore } from '../state/store';

export function SettingsPage() {
  const s = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');

  function exportData() {
    const raw = localStorage.getItem('chess-ascent:v1') ?? '{}';
    const blob = new Blob([raw], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'chess-ascent-backup.json';
    a.click();
  }

  function exportPgn() {
    const blob = new Blob([s.games.map((g) => g.pgn).join('\n\n')], { type: 'application/x-chess-pgn' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'chess-ascent-games.pgn';
    a.click();
  }

  return (
    <div className="page">
      <div className="page-head">
        <h1>Settings</h1>
      </div>
      <div className="card settings">
        <div className="form-row">
          <label>Display name</label>
          <input value={s.name} onChange={(e) => s.setName(e.target.value)} maxLength={24} />
        </div>
        <div className="form-row">
          <label>Default mode</label>
          <div className="seg">
            <button className={s.settings.mode === 'training' ? 'on' : ''} onClick={() => s.setSettings({ mode: 'training' })}>
              Training
            </button>
            <button className={s.settings.mode === 'rated' ? 'on' : ''} onClick={() => s.setSettings({ mode: 'rated' })}>
              Rated Match
            </button>
          </div>
        </div>
        <Toggle label="Sound effects" on={s.settings.sound} set={(v) => s.setSettings({ sound: v })} />
        {s.settings.sound && (
          <div className="form-row">
            <label>Volume</label>
            <div className="row gap">
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={s.settings.volume ?? 0.8}
                onChange={(e) => s.setSettings({ volume: Number(e.target.value) })}
                onPointerUp={() => sfx.capture()}
              />
              <button className="btn sm" onClick={() => sfx.move()}>
                ▶ Test
              </button>
            </div>
          </div>
        )}
        {s.settings.sound && (
          <div className="theme-picker">
            <label className="muted small">Sound theme</label>
            <div className="theme-grid">
              {SOUND_THEMES.map((t) => {
                const on = (s.settings.soundTheme ?? 'wood') === t.id;
                return (
                  <div key={t.id} className={`theme-card ${on ? 'on' : ''}`} onClick={() => s.setSettings({ soundTheme: t.id })}>
                    <div className="row gap" style={{ justifyContent: 'space-between' }}>
                      <b>{t.name}</b>
                      {on && <span className="chip chip-mint">Selected</span>}
                    </div>
                    <span className="muted small">{t.desc}</span>
                    <button
                      className="btn sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        previewTheme(t.id);
                      }}
                    >
                      ▶ Listen
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <Toggle label="Evaluation bar (training)" on={s.settings.evalBar} set={(v) => s.setSettings({ evalBar: v })} />
        <Toggle label="Board coordinates" on={s.settings.showCoordinates} set={(v) => s.setSettings({ showCoordinates: v })} />
      </div>
      <AiCoachSettings />
      <div className="card settings">
        <div className="card-title">Data</div>
        <p className="muted small">Everything is stored locally in your browser. Export a backup to move it to another device.</p>
        <div className="row gap wrap">
          <button className="btn" onClick={exportData}>
            Export backup (JSON)
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            Import backup
          </button>
          <button className="btn" onClick={exportPgn} disabled={!s.games.length}>
            Export all games (PGN)
          </button>
          <button
            className="btn danger"
            onClick={() => {
              if (confirm('Delete all progress, games and puzzles? This cannot be undone.')) {
                s.resetAll();
                setMsg('All data reset.');
              }
            }}
          >
            Reset everything
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setMsg(s.importData(await f.text()) ? 'Backup imported.' : 'That file is not a valid backup.');
          }}
        />
        {msg && <p className="mint small">{msg}</p>}
      </div>
      <p className="muted small">Engine: Stockfish 18 (lite, WebAssembly) — GPLv3. Runs entirely in your browser.</p>
    </div>
  );
}

function Toggle({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <div className="form-row">
      <label>{label}</label>
      <button className={`toggle ${on ? 'on' : ''}`} onClick={() => set(!on)} aria-pressed={on}>
        <span />
      </button>
    </div>
  );
}

function AiCoachSettings() {
  const ai = useStore((s) => s.settings.aiCoach) ?? { enabled: false, provider: 'anthropic' as const, model: DEFAULT_AI_MODEL, mode: 'every' as const };
  const setSettings = useStore((s) => s.setSettings);
  const provider: AiProvider = ai.provider ?? 'anthropic';
  const prov = AI_PROVIDERS.find((p) => p.id === provider)!;
  const [keyDraft, setKeyDraft] = useState('');
  const [keys, setKeys] = useState({ anthropic: !!getApiKey('anthropic'), openai: !!getApiKey('openai') });
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const [gptModels, setGptModels] = useState<string[] | null>(null);
  const [loadingModels, setLoadingModels] = useState(false);
  const update = (p: Partial<typeof ai>) => setSettings({ aiCoach: { ...ai, ...p } });
  const hasKey = keys[provider];
  const model = provider === 'openai' ? ai.openaiModel ?? '' : ai.model;

  async function loadGptModels() {
    setLoadingModels(true);
    setStatus(null);
    try {
      const list = await listOpenAiModels();
      setGptModels(list);
      if (!list.length) setStatus({ ok: false, msg: 'No chat models found for this key.' });
      else if (!ai.openaiModel || !list.includes(ai.openaiModel)) update({ openaiModel: list[0] });
    } catch (e) {
      setStatus({ ok: false, msg: e instanceof AiCoachError ? e.message : 'Couldn’t load models.' });
    } finally {
      setLoadingModels(false);
    }
  }

  useEffect(() => {
    if (provider === 'openai' && keys.openai && gptModels === null) loadGptModels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, keys.openai]);

  async function test() {
    setTesting(true);
    setStatus(null);
    try {
      await testAiKey({ provider, model });
      setStatus({ ok: true, msg: 'Key works — the AI coach is ready.' });
    } catch (e) {
      setStatus({ ok: false, msg: e instanceof AiCoachError ? e.message : 'Test failed.' });
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="card settings">
      <div className="card-title">✨ AI coach</div>
      <p className="muted small">
        In training, practice and sparring games, an AI explains each move in plain English: what it does, whether it was good or bad, and how it may affect the game.
        Stockfish still decides the verdict; the AI only explains it, and any comment that mentions a move outside the engine’s analysis is hidden.
      </p>
      <Toggle label="Turn on the AI coach" on={ai.enabled} set={(v) => update({ enabled: v })} />
      <div className="form-row">
        <label>Provider</label>
        <div className="seg">
          {AI_PROVIDERS.map((p) => (
            <button
              key={p.id}
              className={provider === p.id ? 'on' : ''}
              onClick={() => {
                update({ provider: p.id });
                setStatus(null);
                setKeyDraft('');
              }}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>
      <div className="form-row">
        <label>{provider === 'openai' ? 'OpenAI' : 'Anthropic'} API key</label>
        {hasKey ? (
          <div className="row gap">
            <span className="chip chip-mint">Saved in this browser</span>
            <button
              className="btn sm danger"
              onClick={() => {
                setApiKey(provider, '');
                setKeys({ ...keys, [provider]: false });
                if (provider === 'openai') setGptModels(null);
                setStatus(null);
              }}
            >
              Remove
            </button>
          </div>
        ) : (
          <div className="row gap">
            <input type="password" placeholder={prov.keyHint} value={keyDraft} onChange={(e) => setKeyDraft(e.target.value)} autoComplete="off" spellCheck={false} />
            <button
              className="btn sm btn-primary"
              disabled={!keyDraft.trim()}
              onClick={() => {
                setApiKey(provider, keyDraft);
                setKeyDraft('');
                setKeys({ ...keys, [provider]: true });
                if (!ai.enabled) update({ enabled: true });
              }}
            >
              Save
            </button>
          </div>
        )}
      </div>
      <p className="muted small">
        Get a key at {prov.console}. It is stored only in this browser (not in backups) and sent only to {provider === 'openai' ? 'OpenAI' : 'Anthropic'}. Usage is billed to
        your account there. Don’t save it on a shared computer.
      </p>

      {provider === 'anthropic' ? (
        <div className="theme-picker">
          <label className="muted small">Model</label>
          <div className="theme-grid">
            {AI_MODELS.map((m) => (
              <div key={m.id} className={`theme-card ${ai.model === m.id ? 'on' : ''}`} onClick={() => update({ model: m.id })}>
                <div className="row gap" style={{ justifyContent: 'space-between' }}>
                  <b>{m.name}</b>
                  {ai.model === m.id && <span className="chip chip-mint">Selected</span>}
                </div>
                <span className="muted small">{m.note}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="form-row">
          <label>GPT model</label>
          {hasKey ? (
            <div className="row gap">
              {gptModels && gptModels.length > 0 ? (
                <select className="select" value={ai.openaiModel ?? ''} onChange={(e) => update({ openaiModel: e.target.value })}>
                  {gptModels.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="muted small">{loadingModels ? 'Loading models…' : 'No models loaded'}</span>
              )}
              <button className="btn sm" disabled={loadingModels} onClick={loadGptModels}>
                ↻ Refresh
              </button>
            </div>
          ) : (
            <span className="muted small">Save your OpenAI key to load the models it can use.</span>
          )}
        </div>
      )}
      {provider === 'openai' && <p className="muted small">The list shows the chat models your key can use, newest first. Larger models explain better; “mini”/“nano” models cost less.</p>}

      <div className="form-row">
        <label>Comment on</label>
        <div className="seg">
          <button className={ai.mode === 'every' ? 'on' : ''} onClick={() => update({ mode: 'every' })}>
            Every move
          </button>
          <button className={ai.mode === 'key' ? 'on' : ''} onClick={() => update({ mode: 'key' })}>
            Key moves only
          </button>
        </div>
      </div>
      <p className="muted small">“Key moves only” comments automatically on great moves and mistakes; other moves get an “Ask the AI coach” button.</p>
      <div className="row gap">
        <button className="btn sm" disabled={!hasKey || testing || !model} onClick={test}>
          {testing ? 'Testing…' : 'Test key & model'}
        </button>
        {status && <span className={status.ok ? 'mint small' : 'red small'}>{status.msg}</span>}
      </div>
    </div>
  );
}
