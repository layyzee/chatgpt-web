import React, { useState } from 'react';
import { Lock, KeyRound, ShieldCheck, Eye, EyeOff, ArrowRight, Loader2 } from 'lucide-react';
import ThemeSwitcher from './ThemeSwitcher.jsx';

export default function AuthScreen({ isSetup, onAuthSuccess, theme, onChangeTheme }) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRecruiterDemoLogin = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not start demo session');
      onAuthSuccess(data.token, true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!isSetup) {
      if (password.length < 4) {
        setError('Password must be at least 4 characters');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match');
        return;
      }

      setLoading(true);
      try {
        const res = await fetch('/api/auth/setup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to setup password');
        onAuthSuccess(data.token);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    } else {
      if (!password) {
        setError('Please enter your password');
        return;
      }

      setLoading(true);
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Incorrect password');
        onAuthSuccess(data.token);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
  };

  const hostLabel = typeof window !== 'undefined' && window.location?.host ? window.location.host : 'BalaGPT';

  return (
    <div className="min-h-[100dvh] w-full flex flex-col justify-between mint-ambient-bg px-4 sm:px-6 py-6 text-mint-ink overflow-y-auto">
      {/* Top Bar with Brand & 5-Mode Theme Switcher */}
      <header className="max-w-5xl mx-auto w-full flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-mint-emerald text-mint-on-emerald font-display text-xs font-bold" aria-hidden="true">
            B
          </span>
          <span className="font-display text-sm font-semibold text-mint-ink">BalaGPT</span>
        </div>

        <ThemeSwitcher theme={theme} onChangeTheme={onChangeTheme} />
      </header>

      {/* Centered Access Gate Card */}
      <main className="flex-1 flex items-center justify-center py-10">
        <section
          aria-labelledby="access-heading"
          className="theme-glass w-full max-w-md rounded-2xl bg-mint-surface border border-mint-border p-7 sm:p-8 shadow-sm flex flex-col gap-6"
        >
          <div className="flex flex-col items-center text-center gap-4">
            <div className="w-16 h-16 rounded-full bg-mint-wash border border-mint-border flex items-center justify-center">
              {isSetup ? (
                <Lock size={26} className="text-mint-emerald" aria-hidden="true" />
              ) : (
                <ShieldCheck size={28} className="text-mint-emerald" aria-hidden="true" />
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <h1 id="access-heading" className="font-display text-2xl font-bold tracking-tight text-mint-ink">
                {isSetup ? 'BalaGPT Access' : 'Create Master Password'}
              </h1>
              <p className="text-sm text-mint-muted leading-relaxed">
                {isSetup
                  ? 'This private instance is password protected. Enter your password to unlock BalaGPT.'
                  : 'Set a secret password to protect your private BalaGPT instance.'}
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-mint-danger/40 bg-mint-danger-bg px-3.5 py-2.5 text-xs text-mint-danger">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="access-password" className="text-xs font-medium text-mint-muted">
                {isSetup ? 'Password' : 'New Master Password'}
              </label>
              <div className="relative flex items-center">
                <input
                  id="access-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter instance password"
                  autoFocus
                  required
                  className="w-full rounded-xl bg-mint-wash border border-mint-border pl-4 pr-11 py-3 text-sm text-mint-ink placeholder:text-mint-muted focus:border-mint-emerald focus:outline-none focus:ring-1 focus:ring-mint-emerald"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute right-2.5 inline-flex items-center justify-center w-8 h-8 rounded-lg text-mint-muted hover:text-mint-ink transition-colors"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {!isSetup && (
              <div className="flex flex-col gap-2">
                <label htmlFor="confirm-password" className="text-xs font-medium text-mint-muted">
                  Confirm Master Password
                </label>
                <input
                  id="confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm your password"
                  required
                  className="w-full rounded-xl bg-mint-wash border border-mint-border px-4 py-3 text-sm text-mint-ink placeholder:text-mint-muted focus:border-mint-emerald focus:outline-none focus:ring-1 focus:ring-mint-emerald"
                />
              </div>
            )}

            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-mint-emerald hover:bg-mint-emerald-hover text-mint-on-emerald font-medium text-sm py-3 px-4 transition-colors disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <>
                    <span>{isSetup ? 'Unlock BalaGPT' : 'Secure & Continue'}</span>
                    <ArrowRight size={17} />
                  </>
                )}
              </button>

              {isSetup && (
                <button
                  type="button"
                  onClick={handleRecruiterDemoLogin}
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-mint-wash border border-mint-border hover:border-mint-emerald text-mint-ink font-medium text-sm py-2.5 px-4 transition-colors disabled:opacity-50"
                >
                  <span>Try recruiter demo</span>
                </button>
              )}
            </div>
          </form>

          <div className="border-t border-mint-border pt-4 text-center">
            <p className="text-xs text-mint-muted inline-flex items-center justify-center gap-1.5 font-mono">
              <KeyRound size={12} className="text-mint-emerald" />
              <span>SQLite session encryption</span>
            </p>
          </div>
        </section>
      </main>

      <footer className="max-w-5xl mx-auto w-full text-center text-xs text-mint-muted">
        {hostLabel} · Powered by Groq Cloud
      </footer>
    </div>
  );
}
