import type { Bot } from '../lib/bots';

export function BotAvatar({ bot, size = 44 }: { bot: Pick<Bot, 'avatar' | 'name'>; size?: number }) {
  const a = bot.avatar;
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className="avatar" aria-label={bot.name}>
      <circle cx="32" cy="32" r="32" fill={a.bg} />
      <circle cx="32" cy="32" r="32" fill="url(#avatar-sheen)" />
      {a.robot ? (
        <g>
          <rect x="29" y="6" width="6" height="8" rx="2" fill="#94a3b8" />
          <circle cx="32" cy="6" r="3.5" fill="#5eead4" />
          <rect x="14" y="14" width="36" height="30" rx="11" fill="#e2e8f0" />
          <rect x="18" y="20" width="28" height="16" rx="7" fill="#1e293b" />
          <circle cx="26" cy="28" r="3.2" fill="#5eead4" />
          <circle cx="38" cy="28" r="3.2" fill="#5eead4" />
          <rect x="18" y="46" width="28" height="18" rx="8" fill="#cbd5e1" />
          <rect x="27" y="50" width="10" height="4" rx="2" fill="#38bdf8" />
        </g>
      ) : (
        <g>
          <rect x="16" y="46" width="32" height="22" rx="12" fill="#334155" />
          <rect x="27" y="38" width="10" height="10" rx="3" fill={a.skin} />
          <ellipse cx="32" cy="28" rx="13" ry="14.5" fill={a.skin} />
          {a.hairStyle === 0 && <path d="M18,27 C17,13 26,9 33,9 C42,9 48,15 46,27 C43,20 36,17 30,18 C25,19 21,22 18,27 Z" fill={a.hair} />}
          {a.hairStyle === 1 && <path d="M17,34 C14,16 24,8 33,9 C44,9 50,18 47,35 C46,26 44,21 40,19 C34,22 26,22 21,20 C18,24 18,29 17,34 Z" fill={a.hair} />}
          {a.hairStyle === 2 && <path d="M18,25 C19,14 27,10 32,10 C40,10 46,15 46,25 C40,23 34,19 32,15 C29,20 24,23 18,25 Z" fill={a.hair} />}
          <circle cx="27" cy="29" r="1.8" fill="#1e293b" />
          <circle cx="37" cy="29" r="1.8" fill="#1e293b" />
          <path d="M28,35 Q32,38.5 36,35" stroke="#1e293b" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          {a.glasses && (
            <g stroke="#1e293b" strokeWidth="1.5" fill="none">
              <circle cx="27" cy="29" r="4.5" />
              <circle cx="37" cy="29" r="4.5" />
              <path d="M31.5,29 H32.5" />
            </g>
          )}
        </g>
      )}
    </svg>
  );
}

export function UserAvatar({ size = 44 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className="avatar" aria-label="You">
      <circle cx="32" cy="32" r="32" fill="#2b3844" />
      <rect x="16" y="46" width="32" height="22" rx="12" fill="#38bdf8" />
      <rect x="27" y="38" width="10" height="10" rx="3" fill="#e9b98f" />
      <ellipse cx="32" cy="28" rx="13" ry="14.5" fill="#e9b98f" />
      <path d="M18,26 C18,13 27,9 33,9 C42,9 47,15 46,26 C42,20 35,18 31,16 C27,20 22,23 18,26 Z" fill="#4a3424" />
      <circle cx="27" cy="29" r="1.8" fill="#1e293b" />
      <circle cx="37" cy="29" r="1.8" fill="#1e293b" />
      <path d="M28,35 Q32,38.5 36,35" stroke="#1e293b" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function AvatarDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
      <defs>
        <radialGradient id="avatar-sheen" cx="30%" cy="25%" r="80%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#000" stopOpacity="0.15" />
        </radialGradient>
      </defs>
    </svg>
  );
}
