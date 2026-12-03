import React, { useEffect, useState } from 'react';
import { ArrowLeft, Clock, Eye, EyeOff, Lock, Scale, ShieldCheck, AlertCircle } from 'lucide-react';
import { getAuthLockoutStatus, loginAdmin } from '../services/api';

const LOCKOUT_STORAGE_KEY = 'verdicts_admin_lockout_until';

function formatCountdown(totalSec) {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = String(Math.floor(safe / 60)).padStart(2, '0');
  const s = String(safe % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export default function AdminLoginGate({ onSuccess, onBackToSite }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [lockoutSeconds, setLockoutSeconds] = useState(() => {
    try {
      const until = Number(localStorage.getItem(LOCKOUT_STORAGE_KEY) || 0);
      const rem = Math.ceil((until - Date.now()) / 1000);
      return rem > 0 ? rem : 0;
    } catch {
      return 0;
    }
  });

  const applyLockout = (seconds) => {
    const cleanSec = Math.max(1, Math.ceil(Number(seconds) || 120));
    setLockoutSeconds(cleanSec);
    try {
      localStorage.setItem(LOCKOUT_STORAGE_KEY, String(Date.now() + cleanSec * 1000));
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    let active = true;
    getAuthLockoutStatus()
      .then((res) => {
        if (!active) return;
        if (res?.locked && res.retry_after > 0) {
          applyLockout(res.retry_after);
        } else {
          setLockoutSeconds(0);
          try {
            localStorage.removeItem(LOCKOUT_STORAGE_KEY);
          } catch {
            // Ignore
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (lockoutSeconds <= 0) return undefined;
    const timer = setInterval(() => {
      setLockoutSeconds((prev) => {
        if (prev <= 1) {
          try {
            localStorage.removeItem(LOCKOUT_STORAGE_KEY);
          } catch {
            // Ignore
          }
          setError(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutSeconds > 0]);

  const isLocked = lockoutSeconds > 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLocked) return;
    if (!username.trim() || !password) {
      setError('Please enter both username and password.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const session = await loginAdmin(username.trim(), password);
      try {
        localStorage.removeItem(LOCKOUT_STORAGE_KEY);
      } catch {
        // Ignore
      }
      onSuccess({
        token: session.access_token,
        username: session.username,
        role: session.role,
      });
    } catch (err) {
      if (err?.status === 429 || err?.retryAfter > 0) {
        applyLockout(err.retryAfter || 120);
        setError(err.message || 'Too many failed login attempts. Login locked for 2 minutes.');
      } else {
        setError(err?.message || 'Invalid administrative credentials.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070b19] text-slate-100 flex flex-col items-center justify-center px-4 py-10 font-sans">
      <div className="w-full max-w-md bg-[#0b132b] border border-amber-500/30 rounded-2xl shadow-2xl p-7 sm:p-8 space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-800">
          <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-500/50 flex items-center justify-center">
            <Scale className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-serif-title text-lg font-bold tracking-wider text-white">
                VERDICTS<span className="text-amber-400">.AI</span>
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-bold uppercase tracking-widest">
                ADMIN LOGIN
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Authentication required on every Admin Suite visit
            </p>
          </div>
        </div>

        {isLocked && (
          <div className="p-3.5 rounded-xl bg-amber-950/70 border border-amber-500/50 text-amber-200 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Too many failed attempts. Please wait 2 minutes before retrying.</span>
            </div>
            <span className="font-mono text-sm font-black text-amber-300 bg-slate-950/80 px-2.5 py-1 rounded-lg border border-amber-500/40 shrink-0">
              {formatCountdown(lockoutSeconds)}
            </span>
          </div>
        )}

        {error && !isLocked && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" autoComplete="off">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5" htmlFor="admin-username">
              Username
            </label>
            <input
              id="admin-username"
              type="text"
              autoComplete="off"
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={isLocked}
              placeholder="Enter admin username"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/90 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5" htmlFor="admin-password">
              Password
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLocked}
                placeholder="Enter admin password"
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-slate-900/90 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || isLocked}
            className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed"
          >
            {isLocked ? (
              <>
                <Clock className="w-4 h-4" />
                <span>Locked ({formatCountdown(lockoutSeconds)})</span>
              </>
            ) : submitting ? (
              <>
                <ShieldCheck className="w-4 h-4 animate-pulse" />
                <span>Verifying Credentials...</span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" />
                <span>Sign In to Admin Suite</span>
              </>
            )}
          </button>
        </form>

        <div className="pt-2 border-t border-slate-800/80 flex justify-center">
          <button
            type="button"
            onClick={onBackToSite}
            className="text-xs text-slate-400 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Public Site</span>
          </button>
        </div>
      </div>
    </div>
  );
}
