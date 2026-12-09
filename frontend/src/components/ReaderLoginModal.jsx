import React, { useEffect, useRef, useState } from 'react';
import { X, Mail, ArrowLeft, LoaderCircle } from 'lucide-react';
import { getGoogleAuthConfig, loginReaderWithGoogle, sendReaderLoginCode, verifyReaderLoginCode } from '../services/api';

const ENV_GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

export default function ReaderLoginModal({ open, onClose, onSuccess }) {
  const [googleClientId, setGoogleClientId] = useState(ENV_GOOGLE_CLIENT_ID);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const googleButton = useRef(null);

  useEffect(() => {
    if (!open || googleClientId) return undefined;
    let active = true;
    getGoogleAuthConfig()
      .then((cfg) => {
        if (active && cfg?.client_id) setGoogleClientId(cfg.client_id);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [open, googleClientId]);

  useEffect(() => {
    if (!open || !googleClientId || !googleButton.current) return undefined;
    let cancelled = false;
    const render = () => {
      if (cancelled || !window.google?.accounts?.id || !googleButton.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async ({ credential }) => {
          setBusy(true); setError('');
          try { const result = await loginReaderWithGoogle(credential); onSuccess(result.user); }
          catch (err) { setError(err.message || 'Google sign-in failed.'); }
          finally { setBusy(false); }
        },
      });
      googleButton.current.replaceChildren();
      window.google.accounts.id.renderButton(googleButton.current, {
        theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', width: 340,
      });
    };
    if (window.google?.accounts?.id) render();
    else {
      let script = document.querySelector('script[data-google-identity]');
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true; script.defer = true; script.dataset.googleIdentity = 'true';
        document.head.appendChild(script);
      }
      script.addEventListener('load', render);
    }
    return () => { cancelled = true; };
  }, [open, googleClientId, onSuccess]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const sendCode = async (event) => {
    event.preventDefault(); setBusy(true); setError('');
    try { await sendReaderLoginCode(email.trim()); setStep('code'); }
    catch (err) { setError(err.message || 'Could not send the code.'); }
    finally { setBusy(false); }
  };

  const verifyCode = async (event) => {
    event.preventDefault(); setBusy(true); setError('');
    try { const result = await verifyReaderLoginCode(email.trim(), code.trim()); onSuccess(result.user); }
    catch (err) { setError(err.message || 'That code could not be verified.'); }
    finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="reader-login-title" className="w-full max-w-md spatial-glass-elevated rounded-[28px] border border-[var(--glass-border)] p-6 sm:p-8 shadow-2xl">
        <div className="flex justify-between items-start mb-6">
          <div>
            <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--accent-brass)]">Verdict Desk</span>
            <h2 id="reader-login-title" className="font-editorial text-3xl font-semibold mt-1">Sign in</h2>
            <p className="text-sm text-[var(--text-secondary)] mt-1">Save rulings and join the conversation.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close sign in" className="w-9 h-9 rounded-full spatial-pill flex items-center justify-center"><X className="w-4 h-4" /></button>
        </div>

        <div ref={googleButton} className="flex justify-center min-h-10" />
        {!googleClientId && (
          <>
            <button type="button" disabled className="w-full h-11 rounded-full border border-[var(--pill-border)] flex items-center justify-center gap-2 text-sm opacity-60 cursor-not-allowed" title="Google sign-in needs GOOGLE_CLIENT_ID"><GoogleMark /> Continue with Google</button>
            <p className="mt-2 text-center text-[11px] text-[var(--text-muted)]">Set <code>GOOGLE_CLIENT_ID</code> in <code>.env</code> to enable Google sign-in.</p>
          </>
        )}

        <div className="flex items-center gap-3 my-5 text-[10px] uppercase tracking-[0.15em] text-[var(--text-muted)]"><span className="h-px flex-1 bg-[var(--divider)]" /> or use email <span className="h-px flex-1 bg-[var(--divider)]" /></div>

        {step === 'email' ? (
          <form onSubmit={sendCode} className="space-y-3">
            <label htmlFor="reader-email" className="block text-xs font-semibold text-[var(--text-secondary)]">Email address</label>
            <div className="flex items-center gap-2 px-3.5 rounded-2xl border border-[var(--pill-border)] bg-[var(--input-bg)]"><Mail className="w-4 h-4 text-[var(--accent-brass)]" /><input id="reader-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="w-full h-12 bg-transparent text-sm text-[var(--text-primary)] outline-none" /></div>
            <button disabled={busy} className="w-full h-11 rounded-full bg-[var(--accent-brass)] text-[#0E1730] font-semibold text-sm flex justify-center items-center gap-2 disabled:opacity-60">{busy && <LoaderCircle className="w-4 h-4 animate-spin" />} Send sign-in code</button>
          </form>
        ) : (
          <form onSubmit={verifyCode} className="space-y-3">
            <button type="button" onClick={() => { setStep('email'); setError(''); }} className="text-xs text-[var(--text-secondary)] inline-flex items-center gap-1 hover:text-[var(--accent-brass)]"><ArrowLeft className="w-3 h-3" /> Change email</button>
            <p className="text-xs text-[var(--text-secondary)]">Enter the six-digit code sent to <strong>{email}</strong>.</p>
            <input aria-label="Email sign-in code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" className="w-full h-12 px-4 rounded-2xl border border-[var(--pill-border)] bg-[var(--input-bg)] text-center text-xl tracking-[0.4em] text-[var(--text-primary)] outline-none" />
            <button disabled={busy} className="w-full h-11 rounded-full bg-[var(--accent-brass)] text-[#0E1730] font-semibold text-sm flex justify-center items-center gap-2 disabled:opacity-60">{busy && <LoaderCircle className="w-4 h-4 animate-spin" />} Verify and sign in</button>
          </form>
        )}
        {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}
        <p className="mt-5 text-center text-[10px] leading-relaxed text-[var(--text-muted)]">By continuing, you agree to use Verdict Desk responsibly.</p>
      </section>
    </div>
  );
}

function GoogleMark() {
  return <svg aria-hidden="true" viewBox="0 0 48 48" className="w-4 h-4"><path fill="#FFC107" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z"/><path fill="#FF3D00" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z"/><path fill="#4CAF50" d="M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 18l6.8-5.3Z"/><path fill="#1976D2" d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8A19.4 19.4 0 0 0 24 4 20 20 0 0 0 5.8 15l6.8 5.3C14.2 15.6 18.7 12 24 12Z"/></svg>;
}
