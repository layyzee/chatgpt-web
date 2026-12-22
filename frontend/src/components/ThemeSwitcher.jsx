import React, { useState, useRef, useEffect } from 'react';
import { Palette, ChevronDown, Check } from 'lucide-react';

export const THEMES = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'night', label: 'Night' },
  { id: 'pastel', label: 'Pastel' },
  { id: 'glass', label: 'Glass' }
];

export default function ThemeSwitcher({ theme, onChangeTheme }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const activeTheme = THEMES.find((t) => t.id === theme) || THEMES[0];

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <div className="relative shrink-0" ref={menuRef}>
      {/* Compact dropdown trigger for < sm viewports so mobile headers stay single-line */}
      <div className="sm:hidden">
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          aria-label={`Theme: ${activeTheme.label}`}
          className="theme-glass inline-flex items-center gap-1.5 h-9 px-2.5 rounded-full bg-mint-surface border border-mint-border text-xs font-medium text-mint-ink hover:border-mint-emerald transition-colors whitespace-nowrap"
        >
          <Palette size={14} className="text-mint-emerald shrink-0" aria-hidden="true" />
          <span>{activeTheme.label}</span>
          <ChevronDown
            size={13}
            className={`text-mint-muted transition-transform ${menuOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>

        {menuOpen && (
          <div
            role="menu"
            aria-label="Theme mode"
            className="theme-glass absolute right-0 top-full mt-1.5 z-50 w-36 rounded-xl bg-mint-surface border border-mint-border p-1 shadow-md flex flex-col gap-0.5"
          >
            {THEMES.map((t) => {
              const active = theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => {
                    onChangeTheme(t.id);
                    setMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                    active
                      ? 'bg-mint-emerald text-mint-on-emerald'
                      : 'text-mint-ink hover:bg-mint-wash'
                  }`}
                >
                  <span>{t.label}</span>
                  {active && <Check size={13} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Full 5-pill switcher on >= sm viewports */}
      <div
        role="group"
        aria-label="Theme mode"
        className="theme-glass hidden sm:inline-flex items-center gap-1 p-1 rounded-full bg-mint-surface border border-mint-border shrink-0"
      >
        {THEMES.map((t) => {
          const active = theme === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeTheme(t.id)}
              aria-pressed={active}
              className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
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
    </div>
  );
}
