import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, Trash2, UserPlus } from 'lucide-react';

export default function UsersPage({ token = '', onShowToast }) {
  const [users, setUsers] = useState([]);
  const [history, setHistory] = useState([]);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('Editor');
  const [totpModal, setTotpModal] = useState(null);
  const [totpCode, setTotpCode] = useState('');

  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const loadUsers = useCallback(async () => {
    const res = await fetch('/api/v1/admin-ops/users', { headers });
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users || []);
      setHistory(data.login_history || []);
    }
  }, [token]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    const res = await fetch('/api/v1/admin-ops/users/invite', {
      method: 'POST',
      headers,
      body: JSON.stringify({ email: email.trim(), name: name.trim(), role }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setEmail('');
      setName('');
      onShowToast?.(`Invited ${data.user?.email} (${role}).`);
      await loadUsers();
    } else {
      onShowToast?.(data.detail || 'Could not invite user.');
    }
  };

  const handleRoleChange = async (userId, nextRole) => {
    const res = await fetch(`/api/v1/admin-ops/users/${userId}/role`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ role: nextRole }),
    });
    if (res.ok) {
      onShowToast?.(`Role updated to ${nextRole}.`);
      await loadUsers();
    }
  };

  const openTotpSetup = async (user) => {
    const res = await fetch(`/api/v1/admin-ops/users/${user.id}/totp/setup`, { method: 'POST', headers });
    if (res.ok) {
      const data = await res.json();
      setTotpModal({ user, ...data });
      setTotpCode(data.current_code_hint || '');
    }
  };

  const verifyTotp = async () => {
    if (!totpModal) return;
    const res = await fetch(`/api/v1/admin-ops/users/${totpModal.user.id}/totp/verify`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ code: totpCode }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      onShowToast?.(`TOTP 2FA enabled for ${totpModal.user.email}.`);
      setTotpModal(null);
      await loadUsers();
    } else {
      onShowToast?.(data.detail || 'Invalid TOTP code.');
    }
  };

  const removeUser = async (userId) => {
    const res = await fetch(`/api/v1/admin-ops/users/${userId}`, { method: 'DELETE', headers });
    if (res.ok) {
      onShowToast?.('User removed.');
      await loadUsers();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: '#C9A227' }}>Access Control</p>
        <h1 className="text-2xl font-bold mt-1" style={{ fontFamily: 'var(--vd-font-display)', color: 'var(--vd-text)' }}>
          Editorial Team, Roles & 2FA
        </h1>
        <p className="text-xs mt-1" style={{ color: 'var(--vd-text-muted)' }}>
          Invite team members, assign Owner / Editor / Viewer roles, enforce TOTP 2FA for Owner & Editor, and inspect login history.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleInvite} className="vd-card p-5 space-y-4 h-fit">
          <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--vd-text)' }}>
            <UserPlus size={16} style={{ color: '#C9A227' }} /> Invite Team Member
          </h2>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full name (optional)"
            className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
            style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="editor@verdicts.in"
            className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
            style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
            style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
          >
            <option value="Owner">Owner (TOTP Required)</option>
            <option value="Editor">Editor (TOTP Required)</option>
            <option value="Viewer">Viewer</option>
          </select>
          <button type="submit" className="w-full py-2.5 rounded-lg text-xs font-bold cursor-pointer" style={{ background: '#14213D', color: '#FBF8F1' }}>
            Send Invite
          </button>
        </form>

        <div className="lg:col-span-2 space-y-6">
          <div className="vd-card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--vd-border)', color: 'var(--vd-text-muted)' }}>
                  <th className="py-3 px-4 font-bold uppercase tracking-wider">Member</th>
                  <th className="py-3 px-4 font-bold uppercase tracking-wider">Role</th>
                  <th className="py-3 px-4 font-bold uppercase tracking-wider">2FA (TOTP)</th>
                  <th className="py-3 px-4 font-bold uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--vd-border)' }}>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold" style={{ color: 'var(--vd-text)' }}>{u.name}</p>
                      <p className="text-[11px]" style={{ color: 'var(--vd-text-muted)' }}>{u.email}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        className="px-2 py-1 rounded border text-xs"
                        style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
                      >
                        <option value="Owner">Owner</option>
                        <option value="Editor">Editor</option>
                        <option value="Viewer">Viewer</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-4">
                      {u.totp_enabled ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                          <ShieldCheck size={14} /> Active
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openTotpSetup(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer"
                          style={{ background: 'rgba(201,162,39,0.16)', color: '#9a740e' }}
                        >
                          <KeyRound size={12} /> {u.totp_required ? 'Setup Required' : 'Enable TOTP'}
                        </button>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => removeUser(u.id)}
                        aria-label={`Remove ${u.email}`}
                        className="p-1.5 rounded hover:bg-rose-500/10 text-rose-500 cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="vd-card overflow-x-auto">
            <div className="px-4 py-3 border-b" style={{ borderColor: 'var(--vd-border)' }}>
              <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: '#C9A227' }}>Login & Access History</h2>
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--vd-border)', color: 'var(--vd-text-muted)' }}>
                  <th className="py-2.5 px-4">Email</th>
                  <th className="py-2.5 px-4">Role</th>
                  <th className="py-2.5 px-4">Method</th>
                  <th className="py-2.5 px-4">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--vd-border)' }}>
                {history.map((h) => (
                  <tr key={h.id}>
                    <td className="py-2.5 px-4 font-medium" style={{ color: 'var(--vd-text)' }}>{h.user_email}</td>
                    <td className="py-2.5 px-4" style={{ color: 'var(--vd-text-muted)' }}>{h.role}</td>
                    <td className="py-2.5 px-4" style={{ color: 'var(--vd-text-muted)' }}>{h.method}</td>
                    <td className="py-2.5 px-4" style={{ color: 'var(--vd-text-muted)' }}>{h.created_at ? new Date(h.created_at).toLocaleString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {totpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60" onClick={() => setTotpModal(null)}>
          <div className="vd-card max-w-md w-full p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-bold" style={{ color: 'var(--vd-text)' }}>Enable 2FA (TOTP) for {totpModal.user.email}</h3>
            <p className="text-xs" style={{ color: 'var(--vd-text-muted)' }}>
              Add this secret key in Google Authenticator / Authy, then enter the 6-digit code to activate:
            </p>
            <div className="p-3 rounded-lg border font-mono text-xs break-all" style={{ borderColor: 'var(--vd-border)', color: '#C9A227' }}>
              {totpModal.secret}
            </div>
            <input
              type="text"
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value)}
              placeholder="6-digit TOTP code"
              className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
              style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setTotpModal(null)} className="px-3 py-2 rounded-lg text-xs border cursor-pointer" style={{ borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}>
                Cancel
              </button>
              <button type="button" onClick={verifyTotp} className="px-4 py-2 rounded-lg text-xs font-bold cursor-pointer" style={{ background: '#14213D', color: '#FBF8F1' }}>
                Verify & Activate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
