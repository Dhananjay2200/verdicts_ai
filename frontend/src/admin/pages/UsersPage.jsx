import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Trash2, UserPlus } from 'lucide-react';

export default function UsersPage({ token = '', onShowToast }) {
  const [users, setUsers] = useState([]);
  const [passwordStatus, setPasswordStatus] = useState(null);
  const [history, setHistory] = useState([]);
  const [email, setEmail] = useState('');
  const [username,setUsername] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('Editor');
  const [editingEmail, setEditingEmail] = useState(null);

  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const request = useCallback(async (path, method='GET', body) => {
    const response = await fetch('/api/v1/admin-ops/users' + path, {
      method, cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(typeof data?.detail === 'string'
      ? data.detail : 'Team request failed (HTTP ' + response.status + ').');
    return data;
  }, [token]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await request('');
      if (!Array.isArray(data?.users)) throw new Error('Invalid team response.');
      setPasswordStatus(data.team_password_status);
      setUsers(data.users);
      setHistory(data.login_history || []);
      setLoadError('');
    } catch (error) {
      setLoadError(error.message || 'Could not load team members.');
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => { loadUsers(); }, [loadUsers]);

  async function change(path, method, body, message) {
    if (saving) return;
    setSaving(true);
    try {
      await request(path, method, body);
      if (method === 'POST') {
        setEmail('');
        setName('');
        setUsername('');
      }
      onShowToast?.(message);
      await loadUsers();
    } catch (error) {
      onShowToast?.(error.message || 'Could not save changes.', 'error');
    } finally {
      setSaving(false);
    }
  }

  function handleInvite(event) {
    event.preventDefault();
    if (email.trim()) change('/invite', 'POST',
      { username: username.trim(), email: email.trim(), name: name.trim(), role }, 'Team member added.');
  }
  const handleRoleChange = (id, nextRole) => change('/' + id + '/role', 'PATCH', { role: nextRole }, 'Role updated.');
  const removeUser = id => change('/' + id, 'DELETE', undefined, 'User removed.');
  async function saveEditingEmail(event) {
    event.preventDefault();
    if (!editingEmail?.value?.trim()) return;
    await change('/' + editingEmail.id + '/email', 'PATCH', { email: editingEmail.value.trim() }, 'Login email saved.');
    setEditingEmail(null);
  }

  if (loading) return <p role="status">Loading team members...</p>;
  if (loadError) return <section className="vd-card p-5 space-y-3">
    <p role="alert">{loadError}</p><button className="desk-tool" onClick={loadUsers}>Retry</button>
  </section>;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: '#C9A227' }}>Access Control</p>
        <h1 className="text-2xl font-bold mt-1" style={{ fontFamily: 'var(--vd-font-display)', color: 'var(--vd-text)' }}>
          Editorial Team, Roles & 2FA
        </h1>
        <p className="text-xs mt-1" style={{ color: 'var(--vd-text-muted)' }}>
          Team members sign in with their assigned username, the team password and a code sent to their saved email.
        </p>
      </div>

      {passwordStatus && passwordStatus !== 'configured' && (
        <div role="alert" className="vd-card p-4 text-sm space-y-1">
          <strong className="text-[var(--desk-accent)]">Team sign-in unavailable</strong>
          <p>{passwordStatus === 'missing' ? 'TEAM_PASSWORD is missing.' : 'TEAM_PASSWORD matches ADMIN_PASSWORD.'}
            {' '}Set a separate TEAM_PASSWORD in the VPS .env file and restart verdicts-ai.
            Existing users can then sign in without a new invitation.</p>
        </div>
      )}
      {passwordStatus === 'configured' && <p className="text-sm">Team password configured. Use the assigned username and TEAM_PASSWORD for invited accounts.</p>}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleInvite} className="vd-card p-5 space-y-4 h-fit">
          <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--vd-text)' }}>
            <UserPlus size={16} style={{ color: '#C9A227' }} /> Invite Team Member
          </h2>
          <input type="text" value={username} required minLength={3} maxLength={80}
            className="w-full px-3 py-2 rounded-lg border bg-[var(--input-bg)]" placeholder="Login username"
            onChange={e=>setUsername(e.target.value)} />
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
            <option value="Owner">Owner</option>
            <option value="Editor">Editor</option>
            <option value="Viewer">Viewer</option>
          </select>
          <button disabled={saving} type="submit" className="desk-action w-full py-2.5 rounded-lg text-xs font-bold cursor-pointer" style={{ background: '#14213D', color: '#FBF8F1' }}>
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
                  <th className="py-3 px-4 font-bold uppercase tracking-wider">Verification</th>
                  <th className="py-3 px-4 font-bold uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--vd-border)' }}>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold" style={{ color: 'var(--vd-text)' }}>{u.name}{u.username && ' (' + u.username + ')'}</p>
                      <p className="text-[11px]" style={{ color: 'var(--vd-text-muted)' }}>{u.email}</p>
                      {editingEmail?.id !== u.id ? (
                        <button
                          type="button"
                          onClick={() => setEditingEmail({ id: u.id, value: u.email || '' })}
                          className="mt-1.5 text-[11px] underline cursor-pointer"
                          style={{ color: '#C9A227' }}
                        >
                          Edit email
                        </button>
                      ) : (
                        <form onSubmit={saveEditingEmail} className="mt-2 space-y-2 min-w-52">
                          <input
                            type="email"
                            aria-label="Login email"
                            autoFocus
                            required
                            maxLength={255}
                            value={editingEmail.value}
                            onChange={(e) => setEditingEmail({ ...editingEmail, value: e.target.value })}
                            className="w-full rounded border px-2.5 py-1.5 text-xs outline-none"
                            style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="submit"
                              disabled={saving}
                              className="rounded px-3 py-1.5 text-[11px] font-bold cursor-pointer"
                              style={{ background: '#C9A227', color: '#14213D' }}
                            >
                              Save email
                            </button>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => setEditingEmail(null)}
                              className="text-[11px] cursor-pointer"
                              style={{ color: 'var(--vd-text-muted)' }}
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        disabled={saving} value={u.role}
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
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <ShieldCheck size={14} /> Email code
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        disabled={saving} onClick={() => removeUser(u.id)}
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

    </div>
  );
}
