import { sfx, SOUND_THEMES, previewTheme } from '../lib/sound';
import { useRef, useState } from 'react';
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
