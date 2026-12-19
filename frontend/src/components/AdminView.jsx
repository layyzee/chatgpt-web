import React, { useState, useEffect } from 'react';
import { Menu, Laptop, Smartphone, Monitor, Lock, Loader2 } from 'lucide-react';
import ThemeSwitcher from './ThemeSwitcher.jsx';

const ENGINES = [
  {
    id: 'openai/gpt-oss-120b',
    label: 'GPT-OSS 120B',
    speed: '800 t/s',
    description: 'Default for delivery audits, retros, and blocker summaries.'
  },
  {
    id: 'llama-3.3-70b-versatile',
    label: 'Llama 3.3 70B',
    speed: '420 t/s',
    description: 'Balanced reasoning and general workspace writing.'
  },
  {
    id: 'deepseek-r1-distill-llama-70b',
    label: 'DeepSeek R1 Distill',
    speed: '280 t/s',
    description: 'Step-by-step architecture and code debugging.'
  }
];

function formatRelative(ts) {
  if (!ts) return 'Active recently';
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'Active just now';
  if (diffMin < 60) return `Active ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Active ${diffHr}h ago`;
  return `Active ${Math.floor(diffHr / 24)}d ago`;
}

function getDeviceIcon(name = '') {
  const lower = name.toLowerCase();
  if (lower.includes('iphone') || lower.includes('android') || lower.includes('mobile')) return Smartphone;
  if (lower.includes('mac') || lower.includes('laptop')) return Laptop;
  return Monitor;
}

export default function AdminView({
  theme,
  onChangeTheme,
  onOpenSidebar,
  authFetch,
  selectedModel,
  onSelectModel,
  models,
  onLogout
}) {
  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [autoLock, setAutoLock] = useState(() => localStorage.getItem('balagpt_autolock') !== 'false');

  const fetchSessions = async () => {
    setLoadingSessions(true);
    try {
      const res = await authFetch('/api/admin/sessions');
      if (res.ok) {
        const data = await res.json();
        setSessions(Array.isArray(data) ? data : []);
      }
    } catch {}
    finally {
      setLoadingSessions(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, []);

  const handleRevoke = async (sessionToken) => {
    try {
      const res = await authFetch(`/api/admin/sessions/${sessionToken}`, { method: 'DELETE' });
      if (res.ok) {
        setSessions((prev) => prev.filter((s) => s.token !== sessionToken));
      }
    } catch {}
  };

  const toggleAutoLock = () => {
    const next = !autoLock;
    setAutoLock(next);
    localStorage.setItem('balagpt_autolock', String(next));
  };

  // Match engine list with any live backend model IDs
  const availableIds = new Set((models || []).map((m) => m.id));
  const engineCards = ENGINES.map((e) => ({
    ...e,
    active: selectedModel === e.id,
    available: availableIds.size === 0 || availableIds.has(e.id)
  }));

  return (
    <div className="flex-1 flex flex-col h-full mint-ambient-bg overflow-hidden min-w-0">
      <header className="px-4 sm:px-8 py-4 border-b border-mint-border flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="Open navigation menu"
            className="p-1.5 rounded-lg border border-mint-border bg-mint-surface text-mint-muted hover:text-mint-ink md:hidden shrink-0"
          >
            <Menu size={18} />
          </button>
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h1 className="font-display text-base font-semibold text-mint-ink">Admin &amp; Devices</h1>
            <span className="text-xs text-mint-muted hidden sm:inline font-mono">
              Private Instance · balagpt.onrender.com
            </span>
          </div>
        </div>

        <ThemeSwitcher theme={theme} onChangeTheme={onChangeTheme} />
      </header>

      <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-8">
        <div className="max-w-4xl mx-auto w-full flex flex-col gap-8">
          {/* Model & Inference Engine */}
          <section aria-labelledby="engine-heading" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="engine-heading" className="font-display text-sm font-semibold text-mint-ink">
                  Model &amp; Inference Engine
                </h2>
                <p className="text-xs text-mint-muted mt-0.5">
                  Select the default runtime powering new conversations.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-mint-wash text-mint-emerald text-xs font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-mint-emerald" aria-hidden="true" />
                <span>Groq Cloud Connected</span>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-stretch">
              {engineCards.map((eng) => (
                <button
                  key={eng.id}
                  type="button"
                  onClick={() => onSelectModel(eng.id)}
                  className={`theme-glass h-full text-left p-4 rounded-2xl bg-mint-surface border shadow-sm flex flex-col justify-between gap-3 transition-colors ${
                    eng.active ? 'border-mint-emerald' : 'border-mint-border hover:border-mint-emerald'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-mint-ink">{eng.label}</span>
                    <span
                      className={`px-2 py-0.5 rounded-md bg-mint-wash text-xs font-mono ${
                        eng.active ? 'text-mint-emerald' : 'text-mint-muted'
                      }`}
                    >
                      {eng.active ? 'Active' : 'Standby'}
                    </span>
                  </div>
                  <p className="text-xs text-mint-muted leading-relaxed">
                    <span className="font-mono">{eng.speed}</span> · {eng.description}
                  </p>
                </button>
              ))}
            </div>
          </section>

          {/* Authorized Devices (Real SQLite Sessions) */}
          <section aria-labelledby="devices-heading" className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 id="devices-heading" className="font-display text-sm font-semibold text-mint-ink">
                  Authorized Devices
                </h2>
                <p className="text-xs text-mint-muted mt-0.5">
                  Active SQLite-encrypted sessions unlocked on this instance.
                </p>
              </div>
              <span className="font-mono text-xs text-mint-muted tabular-nums">
                {sessions.length} active {sessions.length === 1 ? 'session' : 'sessions'}
              </span>
            </div>

            <div className="theme-glass rounded-2xl bg-mint-surface border border-mint-border shadow-sm divide-y divide-mint-border">
              {loadingSessions ? (
                <div className="p-6 flex items-center justify-center gap-2 text-xs text-mint-muted">
                  <Loader2 size={14} className="animate-spin text-mint-emerald" />
                  <span>Loading authorized sessions...</span>
                </div>
              ) : sessions.length === 0 ? (
                <div className="p-6 text-center text-xs text-mint-muted">
                  No active sessions found.
                </div>
              ) : (
                sessions.map((s) => {
                  const Icon = getDeviceIcon(s.device_name);
                  return (
                    <div key={s.token} className="p-4 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className={`inline-flex items-center justify-center w-9 h-9 rounded-lg bg-mint-wash border border-mint-border shrink-0 ${
                            s.isCurrent ? 'text-mint-emerald' : 'text-mint-muted'
                          }`}
                        >
                          <Icon size={17} aria-hidden="true" />
                        </span>
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-mint-ink truncate">
                              {s.device_name || 'Authorized Browser'}
                            </span>
                            {s.isCurrent && (
                              <span className="px-2 py-0.5 rounded-full bg-mint-wash text-mint-emerald text-xs font-medium shrink-0">
                                Current
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-mint-muted tabular-nums truncate">
                            {s.country || 'Web'} · {formatRelative(s.last_active)}
                          </span>
                        </div>
                      </div>

                      {s.isCurrent ? (
                        <span className="font-mono text-xs text-mint-muted shrink-0">TLS 1.3</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRevoke(s.token)}
                          className="px-3 py-1.5 rounded-lg bg-mint-wash border border-mint-border text-xs font-medium text-mint-ink hover:border-mint-emerald transition-colors shrink-0"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Security & Preferences */}
          <section aria-labelledby="security-heading" className="flex flex-col gap-3">
            <h2 id="security-heading" className="font-display text-sm font-semibold text-mint-ink">
              Security &amp; Preferences
            </h2>

            <div className="theme-glass rounded-2xl bg-mint-surface border border-mint-border shadow-sm divide-y divide-mint-border">
              <div className="p-4 flex items-center justify-between gap-4">
                <div className="flex flex-col">
                  <span className="text-sm font-medium text-mint-ink">Auto-lock after inactivity</span>
                  <span className="text-xs text-mint-muted">
                    Require password re-entry after 12 hours of idle time.
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoLock}
                  aria-label="Auto-lock after inactivity"
                  onClick={toggleAutoLock}
                  className={`w-11 h-6 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                    autoLock ? 'bg-mint-emerald justify-end' : 'bg-mint-wash border border-mint-border justify-start'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full block ${
                      autoLock ? 'bg-mint-on-emerald' : 'bg-mint-muted'
                    }`}
                  />
                </button>
              </div>

              <div className="p-4 flex items-center justify-between gap-4">
                <div className="flex flex-col">
                  <span className="text-sm font-medium text-mint-ink">
                    Lock workspace &amp; clear local cache
                  </span>
                  <span className="text-xs text-mint-muted">
                    End current browser session and return to the BalaGPT Access gate.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-mint-danger-bg text-xs font-medium text-mint-danger hover:opacity-90 transition-opacity shrink-0"
                >
                  <Lock size={14} aria-hidden="true" />
                  <span>Lock Instance</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
