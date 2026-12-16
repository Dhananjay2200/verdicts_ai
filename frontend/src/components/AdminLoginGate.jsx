import '../admin/desk.css';
import React, { useEffect, useState } from 'react';
import { Lock, ArrowLeft, AlertTriangle, Clock, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { getAuthLockoutStatus, loginAdmin } from '../services/api';

function formatCountdown(totalSec) {
  const s = Math.max(0, Number(totalSec) || 0);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function AdminLoginGate({ onSuccess, onBackToSite }) {
  const [mailbox, setMailbox] = useState('');
  const [code, setCode] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [lockoutSeconds, setLockoutSeconds] = useState(0);

  useEffect(() => {
    let active = true;
    getAuthLockoutStatus()
      .then((res) => {
        if (!active) return;
        if (res?.locked && res?.retry_after > 0) {
          setLockoutSeconds(res.retry_after);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (lockoutSeconds <= 0) return undefined;
    const timer = setInterval(() => {
      setLockoutSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutSeconds > 0]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (lockoutSeconds > 0 || submitting) return;

    const cleanUser = username.trim();
    const cleanPass = password.trim();
    if (!cleanUser || !cleanPass) {
      setErrorMsg('Please enter both administrator username and password.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    try {
      const data = await loginAdmin(cleanUser, cleanPass, code);
      if (data.status === 'otp_required') {
        setMailbox(data.masked_email);
        setCode('');
        return;
      }
      setPassword('');
      onSuccess?.(data);
    } catch (err) {
      if (err.status === 429 && err.retryAfter > 0) {
        setLockoutSeconds(err.retryAfter);
      }
      setErrorMsg(err.message || 'Authentication failed. Check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const isLocked = lockoutSeconds > 0;

  return (
    <div data-theme="dark" className="vd-desk vd-login min-h-screen flex flex-col items-center justify-center p-4">
      <div className="vd-card w-full max-w-md p-7 sm:p-9 shadow-lg space-y-6">
        <div className="text-center space-y-3 pb-1">
          <div className="flex justify-center">
            <img src="/brand/logo-dark-transparent.svg" alt="Verdicts" className="h-9 w-auto object-contain" />
          </div>
          <h1 className="font-editorial text-2xl font-bold text-[#14213D]">
            Verdicts Admin
          </h1>
          <p className="text-xs text-[#5B6475]">
             {mailbox ? 'Check your inbox to finish signing in.' : 'Enter your credentials to receive a sign-in code.'}
          </p>
        </div>

        {isLocked && (
          <div role="alert" className="p-3.5 rounded-[8px] bg-[#7A1F2B]/10 border border-[#7A1F2B]/35 text-[#7A1F2B] text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 shrink-0" />
              <span>Too many failed attempts. Login locked.</span>
            </div>
            <span className="font-bold tabular-nums bg-white px-2 py-1 rounded-[4px] border border-[#7A1F2B]/25">
              {formatCountdown(lockoutSeconds)}
            </span>
          </div>
        )}

        {errorMsg && !isLocked && (
          <div role="alert" className="p-3.5 rounded-[8px] bg-[#7A1F2B]/10 border border-[#7A1F2B]/35 text-[#7A1F2B] text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" autoComplete="off">
          <div>
            <label className="block text-xs font-semibold text-[#14213D] mb-1.5" htmlFor="admin-username">
              Username
            </label>
            <input
              id="admin-username"
              type="text"
              autoComplete="off"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={isLocked || submitting || Boolean(mailbox)}
              placeholder="Enter admin username"
              className="w-full h-11 px-3.5 rounded-[8px] bg-[#FBF8F1] border border-[#14213D]/20 text-sm text-[#1B1B1B] placeholder-[#5B6475] focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#14213D] mb-1.5" htmlFor="admin-password">
              Password
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLocked || submitting || Boolean(mailbox)}
                placeholder="Enter admin password"
                className="w-full h-11 px-3.5 pr-10 rounded-[8px] bg-[#FBF8F1] border border-[#14213D]/20 text-sm text-[#1B1B1B] placeholder-[#5B6475] focus:outline-none focus:border-[#C9A227]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5B6475] hover:text-[#14213D] cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {mailbox && (
            <div>
              <label className="block text-sm font-semibold">
                Enter the six-digit code sent to {mailbox}
                <input autoFocus required pattern="[0-9]{6}" inputMode="numeric"
                  autoComplete="one-time-code" maxLength={6} disabled={submitting || isLocked}
                  className="mt-2 w-full h-11 rounded-lg px-3 border tracking-widest" value={code}
                  onChange={e => setCode(e.target.value.replace(/[^0-9]/g, ''))} />
              </label>
              <p className="mt-2 text-xs">The code expires in 10 minutes.</p>
              <button type="button" disabled={submitting} className="text-xs underline mt-2"
                onClick={() => { setMailbox(''); setCode(''); setErrorMsg(''); }}>
                Back to sign in or request a new code
              </button>
            </div>
          )}
          <button
            type="submit"
            disabled={submitting || isLocked}
            className="w-full h-11 px-4 rounded-[8px] bg-[#14213D] hover:opacity-95 disabled:opacity-60 text-[#FBF8F1] font-semibold text-sm flex items-center justify-center gap-2 transition-opacity cursor-pointer disabled:cursor-not-allowed"
          >
            {isLocked ? (
              <>
                <Clock className="w-4 h-4 text-[#C9A227]" />
                <span>Locked ({formatCountdown(lockoutSeconds)})</span>
              </>
            ) : submitting ? (
              <>
                <ShieldCheck className="w-4 h-4 text-[#C9A227] animate-pulse" />
                <span>{mailbox ? 'Verifying code…' : 'Sending code…'}</span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4 text-[#C9A227]" />
                <span>{mailbox ? 'Verify and sign in' : 'Send sign-in code'}</span>
              </>
            )}
          </button>
        </form>

        <div className="pt-3 border-t border-[#14213D]/12 flex justify-center">
          <button
            type="button"
            onClick={onBackToSite}
            className="text-xs font-medium text-[#5B6475] hover:text-[#14213D] flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#C9A227]" />
            <span>Back to Public Site</span>
          </button>
        </div>
      </div>
    </div>
  );
}
