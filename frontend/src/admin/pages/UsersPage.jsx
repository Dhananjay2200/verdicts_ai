import React, { useState } from 'react';
import { ShieldCheck, UserPlus, KeyRound } from 'lucide-react';
import { getAdminUsers } from '../api/adminMockService';

export default function UsersPage({ onShowToast }) {
  const [users, setUsers] = useState(() => getAdminUsers());
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Editor');

  const handleInvite = (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setUsers((prev) => [
      { id: Date.now(), name: email.split('@')[0], email: email.trim(), role, totp: false, lastActive: 'Invited' },
      ...prev,
    ]);
    setEmail('');
    onShowToast?.(`Invitation queued for ${email.trim()}`);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: '#C9A227' }}>Access Control</p>
        <h1 className="text-2xl font-bold mt-1" style={{ fontFamily: 'var(--vd-font-display)', color: 'var(--vd-text)' }}>
          Editorial Team & Roles
        </h1>
        <p className="text-xs mt-1" style={{ color: 'var(--vd-text-muted)' }}>
          Manage Owner, Editor, and Viewer permissions and TOTP two-factor enforcement.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleInvite} className="vd-card p-5 space-y-4 h-fit">
          <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--vd-text)' }}>
            <UserPlus size={16} style={{ color: '#C9A227' }} /> Invite Team Member
          </h2>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--vd-text-muted)' }}>
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="editor@verdicts.in"
              className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
              style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--vd-text-muted)' }}>
              Role
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
              style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
            >
              <option value="Owner">Owner</option>
              <option value="Editor">Editor</option>
              <option value="Viewer">Viewer</option>
            </select>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg text-xs font-bold cursor-pointer"
            style={{ background: '#14213D', color: '#FBF8F1' }}
          >
            Send Invite
          </button>
        </form>

        <div className="lg:col-span-2 vd-card overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--vd-border)', color: 'var(--vd-text-muted)' }}>
                <th className="py-3 px-4 font-bold uppercase tracking-wider">Member</th>
                <th className="py-3 px-4 font-bold uppercase tracking-wider">Role</th>
                <th className="py-3 px-4 font-bold uppercase tracking-wider">TOTP</th>
                <th className="py-3 px-4 font-bold uppercase tracking-wider">Last Active</th>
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
                    <span
                      className="px-2 py-0.5 rounded text-[11px] font-bold"
                      style={{
                        background: u.role === 'Owner' ? 'rgba(201,162,39,0.16)' : 'rgba(20,33,61,0.08)',
                        color: u.role === 'Owner' ? '#9a740e' : 'var(--vd-text)',
                      }}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    {u.totp ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                        <ShieldCheck size={13} /> Enabled
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1" style={{ color: 'var(--vd-text-muted)' }}>
                        <KeyRound size={13} /> Pending
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4" style={{ color: 'var(--vd-text-muted)' }}>{u.lastActive}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
