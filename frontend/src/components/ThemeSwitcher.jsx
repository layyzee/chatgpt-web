import React from 'react';

const THEMES = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'night', label: 'Night' },
  { id: 'pastel', label: 'Pastel' },
  { id: 'glass', label: 'Glass' }
];

export default function ThemeSwitcher({ theme, onChangeTheme }) {
  return (
    <div
      role="group"
      aria-label="Theme mode"
      className="theme-glass inline-flex items-center gap-0.5 sm:gap-1 p-1 rounded-full bg-mint-surface border border-mint-border shrink-0 max-w-full overflow-x-auto"
    >
      {THEMES.map((t) => {
        const active = theme === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onChangeTheme(t.id)}
            aria-pressed={active}
            className={`px-2 sm:px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-medium whitespace-nowrap transition-colors ${
              active
                ? 'bg-mint-emerald text-mint-on-emerald'
                : 'text-mint-muted hover:text-mint-ink'
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
