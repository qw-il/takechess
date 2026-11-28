const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export const Icon = {
  dashboard: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </svg>
  ),
  bot: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <rect x="4.5" y="7.5" width="15" height="11" rx="3" />
      <path d="M12 7.5V4.5M9 12.5h.01M15 12.5h.01M9.5 15.5h5M2.5 12v2M21.5 12v2" />
    </svg>
  ),
  hourglass: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M6 3.5h12M6 20.5h12M7.5 3.5c0 5 9 5 9 8.5s-9 3.5-9 8.5M16.5 3.5c0 5-9 5-9 8.5s9 3.5 9 8.5" />
    </svg>
  ),
  book: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M12 6.5c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13" />
    </svg>
  ),
  review: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <path d="M7 15l3-3 2.5 2.5L17 10M7 8.5h4" />
    </svg>
  ),
  stats: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M3.5 17l5-5 4 3 7.5-8M15 7h5v5" />
    </svg>
  ),
  pulse: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M3 12h4l2-5 4 10 2-5h6" />
    </svg>
  ),
  target: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" />
    </svg>
  ),
  chat: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M4.5 5.5h15v10h-9l-4 3.5v-3.5h-2z" />
    </svg>
  ),
  undo: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M9 7L4.5 11.5 9 16M5 11.5h9.5a5 5 0 010 10H12" />
    </svg>
  ),
  settings: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
    </svg>
  ),
  panel: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <path d="M9 4.5v15" />
    </svg>
  ),
  puzzle: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M5 8.5h3.5a2 2 0 114 0H16v3.5a2 2 0 110 4V19.5H5z" />
    </svg>
  ),
  cap: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M2.5 9.5L12 5l9.5 4.5L12 14z" />
      <path d="M6.5 11.5v4c1.5 1.5 3.5 2.2 5.5 2.2s4-.7 5.5-2.2v-4M21.5 9.5v5" />
    </svg>
  ),
  knight: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M7 20.5h11M8.5 20.5c-.5-3 1-5 3-6.5-2 0-3.5.5-4.5 1.5-1-1-1-2.5 0-4 1.5-2.5 3.5-5 6-5.5L14 4l1 1.5c3 1 4.5 4.5 4 9-.2 2.5-1 4.5-1.5 6" />
      <circle cx="12.5" cy="8.5" r=".6" fill="currentColor" />
    </svg>
  ),
  swords: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M4 4l9 9M20 4l-9 9M7 16l-3 3M17 16l3 3M6 13l5 5M18 13l-5 5" />
    </svg>
  ),
};

export function Logo() {
  return (
    <svg viewBox="0 0 40 48" width="30" height="36" aria-hidden>
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5eead4" />
          <stop offset="1" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      <rect x="17" y="1" width="6" height="12" rx="2" fill="url(#logo-g)" />
      <rect x="13" y="4" width="14" height="5" rx="2" fill="url(#logo-g)" />
      <path d="M11 15c-2 5 4 7 4 11l-3 12h16l-3-12c0-4 6-6 4-11z" fill="url(#logo-g)" />
      <rect x="7" y="38" width="26" height="8" rx="3" fill="#38bdf8" />
    </svg>
  );
}
