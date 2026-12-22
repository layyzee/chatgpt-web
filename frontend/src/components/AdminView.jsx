import React, { useState, useEffect } from 'react';
import {
  Menu,
  Laptop,
  Smartphone,
  Monitor,
  Lock,
  Loader2,
  LogOut,
  Check,
  AlertTriangle,
  ExternalLink
} from 'lucide-react';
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
  const [revokingOthers, setRevokingOthers] = useState(false);

  const [stats, setStats] = useState(null);
  const [loadingStats, setLoadingStats] = useState(true);

  const [autoLock, setAutoLock] = useState(() => localStorage.getItem('balagpt_autolock') !== 'false');

  // Feedback banners
  const [actionMsg, setActionMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Change Master Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwLoading, setPwLoading] = useState(false);

  // Groq API Key state
  const [groqKey, setGroqKey] = useState('');
  const [groqLoading, setGroqLoading] = useState(false);
  const [backupLoading, setBackupLoading] = useState(false);

  const instanceHost = typeof window !== 'undefined' ? window.location.host : 'localhost';
  const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
  const transportLabel = isHttps ? 'HTTPS' : 'HTTP';

  const showSuccess = (msg) => {
    setErrorMsg('');
    setActionMsg(msg);
  };

  const showError = (msg) => {
    setActionMsg('');
    setErrorMsg(msg);
  };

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

  const fetchStats = async () => {
    setLoadingStats(true);
    try {
      const res = await authFetch('/api/admin/stats');
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch {}
    finally {
      setLoadingStats(false);
    }
  };

  useEffect(() => {
    fetchSessions();
    fetchStats();
  }, []);

  const handleRevoke = async (sessionToken) => {
    try {
      const res = await authFetch(`/api/admin/sessions/${sessionToken}`, { method: 'DELETE' });
      if (res.ok) {
        setSessions((prev) => prev.filter((s) => s.token !== sessionToken));
        fetchStats();
        showSuccess('Device session revoked.');
      } else {
        const data = await res.json().catch(() => ({}));
        showError(data.error || 'Failed to revoke device.');
      }
    } catch (err) {
      showError(err.message || 'Failed to revoke device.');
    }
  };

  const handleRevokeOthers = async () => {
    setRevokingOthers(true);
    try {
      const res = await authFetch('/api/admin/sessions/revoke-others', { method: 'POST' });
      if (res.ok) {
        setSessions((prev) => prev.filter((s) => s.isCurrent));
        fetchStats();
        showSuccess('All other devices have been disconnected.');
      } else {
        const data = await res.json().catch(() => ({}));
        showError(data.error || 'Failed to revoke other devices.');
      }
    } catch (err) {
      showError(err.message || 'Failed to revoke other devices.');
    } finally {
      setRevokingOthers(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setActionMsg('');

    if (newPassword.trim().length < 4) {
      showError('New password must be at least 4 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      showError('New passwords do not match.');
      return;
    }

    setPwLoading(true);
    try {
      const res = await authFetch('/api/admin/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword: newPassword.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to change password');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showSuccess('Master password updated.');
    } catch (err) {
      showError(err.message);
    } finally {
      setPwLoading(false);
    }
  };

  const handleSaveGroqKey = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setActionMsg('');

    setGroqLoading(true);
    try {
      const res = await authFetch('/api/admin/groq-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: groqKey.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save Groq API key');
      setGroqKey('');
      await fetchStats();
      showSuccess('Groq Cloud API key saved.');
    } catch (err) {
      showError(err.message);
    } finally {
      setGroqLoading(false);
    }
  };

  const toggleAutoLock = () => {
    const next = !autoLock;
    setAutoLock(next);
    localStorage.setItem('balagpt_autolock', String(next));
  };

  const handleExportBackup = async () => {
    setErrorMsg('');
    setActionMsg('');
    setBackupLoading(true);
    try {
      const res = await authFetch('/api/admin/backup');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to export backup');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `balagpt-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showSuccess(`Exported ${data.conversations?.length || 0} conversations.`);
    } catch (err) {
      showError(err.message);
    } finally {
      setBackupLoading(false);
    }
  };

  const handleRestoreBackup = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setActionMsg('');
    setBackupLoading(true);
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      const res = await authFetch('/api/admin/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to restore backup');
      await fetchStats();
      showSuccess(
        `Restored ${data.importedConversations || 0} conversations and ${data.importedMessages || 0} messages.`
      );
    } catch (err) {
      showError(err.message || 'Invalid backup JSON file');
    } finally {
      setBackupLoading(false);
    }
  };

  // Match engine list with any live backend model IDs
  const availableIds = new Set((models || []).map((m) => m.id));
  const engineCards = ENGINES.map((e) => ({
    ...e,
    active: selectedModel === e.id,
    available: availableIds.size === 0 || availableIds.has(e.id)
  }));

  const otherSessionCount = sessions.filter((s) => !s.isCurrent).length;
  const groqConfigured = stats?.hasGroqKey;

  return (
    <div className="flex-1 flex flex-col h-full mint-ambient-bg overflow-hidden min-w-0">
      <header className="px-4 sm:px-8 py-4 border-b border-mint-border flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5 shrink-0">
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
            <h1 className="font-display text-base font-semibold text-mint-ink whitespace-nowrap">
              Admin &amp; Devices
            </h1>
            <span className="text-xs text-mint-muted hidden sm:inline font-mono truncate">
              Private Instance · {instanceHost}
            </span>
          </div>
        </div>

        <ThemeSwitcher theme={theme} onChangeTheme={onChangeTheme} />
      </header>

      <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-8">
        <div className="max-w-4xl mx-auto w-full flex flex-col gap-8">
          {(actionMsg || errorMsg) && (
            <div
              role={errorMsg ? 'alert' : 'status'}
              className={`px-4 py-3 rounded-xl border text-xs flex items-center gap-2 ${
                errorMsg
                  ? 'bg-mint-danger-bg border-mint-danger/40 text-mint-danger'
                  : 'bg-mint-wash border-mint-emerald/40 text-mint-emerald'
              }`}
            >
              {errorMsg ? (
                <AlertTriangle size={14} className="shrink-0" aria-hidden="true" />
              ) : (
                <Check size={14} className="shrink-0" aria-hidden="true" />
              )}
              <span>{errorMsg || actionMsg}</span>
            </div>
          )}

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
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-mint-wash text-xs font-medium ${
                  groqConfigured === false ? 'text-mint-muted' : 'text-mint-emerald'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    groqConfigured === false ? 'bg-mint-muted' : 'bg-mint-emerald'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {groqConfigured === false ? 'Groq Key Not Configured' : 'Groq Cloud Connected'}
                </span>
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
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="devices-heading" className="font-display text-sm font-semibold text-mint-ink">
                  Authorized Devices
                </h2>
                <p className="text-xs text-mint-muted mt-0.5">
                  Active SQLite-backed sessions unlocked on this instance.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs text-mint-muted tabular-nums">
                  {sessions.length} active {sessions.length === 1 ? 'session' : 'sessions'}
                </span>
                {otherSessionCount > 0 && (
                  <button
                    type="button"
                    onClick={handleRevokeOthers}
                    disabled={revokingOthers}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-mint-danger-bg text-xs font-medium text-mint-danger hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    <LogOut size={13} aria-hidden="true" />
                    <span>{revokingOthers ? 'Revoking...' : 'Revoke All Other Devices'}</span>
                  </button>
                )}
              </div>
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
                        <span className="font-mono text-xs text-mint-muted shrink-0">
                          {transportLabel}
                        </span>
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

          {/* SQLite Database Stats */}
          <section aria-labelledby="db-stats-heading" className="flex flex-col gap-3">
            <div>
              <h2 id="db-stats-heading" className="font-display text-sm font-semibold text-mint-ink">
                SQLite Database &amp; Storage
              </h2>
              <p className="text-xs text-mint-muted mt-0.5">
                Live counts and storage location for your local SQLite database.
              </p>
            </div>

            {loadingStats ? (
              <div className="theme-glass rounded-2xl bg-mint-surface border border-mint-border shadow-sm p-6 flex items-center justify-center gap-2 text-xs text-mint-muted">
                <Loader2 size={14} className="animate-spin text-mint-emerald" />
                <span>Loading database stats...</span>
              </div>
            ) : stats ? (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="theme-glass rounded-2xl bg-mint-surface border border-mint-border shadow-sm p-4">
                    <div className="font-display text-xl font-semibold text-mint-ink tabular-nums">
                      {stats.conversations}
                    </div>
                    <div className="text-xs text-mint-muted mt-1">Conversations</div>
                  </div>
                  <div className="theme-glass rounded-2xl bg-mint-surface border border-mint-border shadow-sm p-4">
                    <div className="font-display text-xl font-semibold text-mint-emerald tabular-nums">
                      {stats.messages}
                    </div>
                    <div className="text-xs text-mint-muted mt-1">Saved Messages</div>
                  </div>
                  <div className="theme-glass rounded-2xl bg-mint-surface border border-mint-border shadow-sm p-4">
                    <div className="font-display text-xl font-semibold text-mint-ink tabular-nums">
                      {stats.activeSessions}
                    </div>
                    <div className="text-xs text-mint-muted mt-1">Active Sessions</div>
                  </div>
                  <div className="theme-glass rounded-2xl bg-mint-surface border border-mint-border shadow-sm p-4">
                    <div className="font-display text-xl font-semibold text-mint-ink tabular-nums">
                      {stats.databaseSizeKB} KB
                    </div>
                    <div className="text-xs text-mint-muted mt-1">Database Size</div>
                  </div>
                </div>

                <div className="theme-glass rounded-2xl bg-mint-surface border border-mint-border shadow-sm p-4 flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-mint-ink">Database File Path</span>
                  <code className="font-mono text-xs text-mint-muted bg-mint-wash px-3 py-2 rounded-lg break-all select-all">
                    {stats.databasePath}
                  </code>
                  <span className="text-xs text-mint-muted">
                    Copy this single SQLite file to back up your conversations.
                  </span>
                </div>
              </div>
            ) : (
              <div className="theme-glass rounded-2xl bg-mint-surface border border-mint-border shadow-sm p-6 text-center text-xs text-mint-muted">
                Database stats unavailable.
              </div>
            )}
          </section>

          {/* Cloud API Key & Master Password */}
          <section aria-labelledby="credentials-heading" className="flex flex-col gap-3">
            <div>
              <h2 id="credentials-heading" className="font-display text-sm font-semibold text-mint-ink">
                Cloud Engine &amp; Access Credentials
              </h2>
              <p className="text-xs text-mint-muted mt-0.5">
                Configure your Groq API key or rotate the workspace master password.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              {/* Groq API Key Config */}
              <form
                onSubmit={handleSaveGroqKey}
                className="theme-glass rounded-2xl bg-mint-surface border border-mint-border shadow-sm p-5 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-mint-ink">Groq Cloud API Key</h3>
                  <a
                    href="https://console.groq.com/keys"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-mint-emerald hover:underline shrink-0"
                  >
                    <span>Get Free Key ($0)</span>
                    <ExternalLink size={11} aria-hidden="true" />
                  </a>
                </div>
                <p className="text-xs text-mint-muted leading-relaxed">
                  Used for cloud inference when local Ollama is offline.
                </p>
                <div className="flex flex-col gap-2">
                  <label htmlFor="admin-groq-key" className="text-xs font-medium text-mint-ink">
                    API Key
                  </label>
                  <input
                    id="admin-groq-key"
                    type="password"
                    value={groqKey}
                    onChange={(e) => setGroqKey(e.target.value)}
                    placeholder={
                      stats?.hasGroqKey ? '•••••••••••••••• (Key Configured)' : 'Paste gsk_... key'
                    }
                    className="w-full rounded-xl border border-mint-border bg-mint-wash px-3.5 py-2 text-sm text-mint-ink placeholder:text-mint-muted focus:border-mint-emerald focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={groqLoading || !groqKey.trim()}
                  className="self-start px-4 py-2 rounded-xl bg-mint-emerald text-xs font-medium text-mint-on-emerald hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  {groqLoading ? 'Saving...' : 'Save Groq Key'}
                </button>
              </form>

              {/* Change Master Password */}
              <form
                onSubmit={handleChangePassword}
                className="theme-glass rounded-2xl bg-mint-surface border border-mint-border shadow-sm p-5 flex flex-col gap-3"
              >
                <h3 className="font-display text-sm font-semibold text-mint-ink">
                  Change Master Password
                </h3>
                {stats?.envPasswordSet === false && (
                  <div
                    role="note"
                    className="rounded-xl border border-mint-border bg-mint-wash px-3 py-2 text-xs text-mint-muted leading-relaxed flex items-start gap-2"
                  >
                    <AlertTriangle size={14} className="text-mint-emerald shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Set <code className="font-mono text-mint-ink">ADMIN_PASSWORD</code> in Render Environment Variables so redeploys keep your custom password.
                    </span>
                  </div>
                )}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="admin-current-pw" className="text-xs font-medium text-mint-ink">
                    Current Password
                  </label>
                  <input
                    id="admin-current-pw"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                    placeholder="Enter current password"
                    className="w-full rounded-xl border border-mint-border bg-mint-wash px-3.5 py-2 text-sm text-mint-ink placeholder:text-mint-muted focus:border-mint-emerald focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="admin-new-pw" className="text-xs font-medium text-mint-ink">
                    New Password
                  </label>
                  <input
                    id="admin-new-pw"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    placeholder="Minimum 4 characters"
                    className="w-full rounded-xl border border-mint-border bg-mint-wash px-3.5 py-2 text-sm text-mint-ink placeholder:text-mint-muted focus:border-mint-emerald focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="admin-confirm-pw" className="text-xs font-medium text-mint-ink">
                    Confirm New Password
                  </label>
                  <input
                    id="admin-confirm-pw"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    placeholder="Re-enter new password"
                    className="w-full rounded-xl border border-mint-border bg-mint-wash px-3.5 py-2 text-sm text-mint-ink placeholder:text-mint-muted focus:border-mint-emerald focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={pwLoading}
                  className="self-start px-4 py-2 rounded-xl bg-mint-emerald text-xs font-medium text-mint-on-emerald hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  {pwLoading ? 'Updating...' : 'Update Master Password'}
                </button>
              </form>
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

              <div className="p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-col">
                  <span className="text-sm font-medium text-mint-ink">Backup &amp; Restore Chats (.json)</span>
                  <span className="text-xs text-mint-muted">
                    Save conversations before Render redeploys or restore from a JSON backup.
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    disabled={backupLoading}
                    className="px-3.5 py-2 rounded-xl border border-mint-border bg-mint-wash text-xs font-medium text-mint-ink hover:border-mint-emerald transition-colors disabled:opacity-50"
                  >
                    Export JSON
                  </button>
                  <label className="px-3.5 py-2 rounded-xl bg-mint-emerald text-xs font-medium text-mint-on-emerald hover:opacity-90 transition-opacity cursor-pointer">
                    <span>Restore JSON</span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={handleRestoreBackup}
                      disabled={backupLoading}
                      className="sr-only"
                    />
                  </label>
                </div>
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
