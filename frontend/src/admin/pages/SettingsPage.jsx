import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Globe, KeyRound, Layout, Megaphone, Save, Send, Shield, Sliders } from 'lucide-react';

const TABS = [
  { id: 'general', label: 'General', icon: Sliders },
  { id: 'publishing', label: 'Publishing', icon: Shield },
  { id: 'hero', label: 'Hero', icon: Layout },
  { id: 'languages', label: 'Languages', icon: Globe },
  { id: 'integrations', label: 'Integrations', icon: KeyRound },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'ads', label: 'Ads', icon: Megaphone },
];

export default function SettingsPage({ token = '', onShowToast, onAuthExpired }) {
  const [tab, setTab] = useState('general');
  const [settings, setSettings] = useState(null);
  const [integrationsStatus, setIntegrationsStatus] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [testEmail, setTestEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const authExpiredRef = useRef(onAuthExpired);
  authExpiredRef.current = onAuthExpired;

  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    try {
      const res = await fetch('/api/v1/admin-ops/settings', { headers, signal: ctrl.signal });
      if (res.ok) {
        const data = await res.json();
        setSettings(data.settings);
        setIntegrationsStatus(data.integrations_status || []);
      } else {
        if (res.status === 401 && authExpiredRef.current) {
          authExpiredRef.current();
          return;
        }
        const errData = await res.json().catch(() => ({}));
        setLoadError(errData.detail || `Failed to load settings (HTTP ${res.status}). Make sure backend is updated & restarted.`);
      }
    } catch (err) {
      setLoadError(err?.name === 'AbortError' ? 'Settings request timed out. Please retry.' : (err?.message || 'Network error loading settings.'));
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const update = (section, key, value) => {
    setSettings((prev) => ({
      ...prev,
      [section]: { ...prev[section], [key]: value },
    }));
  };

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const res = await fetch('/api/v1/admin-ops/settings', {
        method: 'PUT',
        headers,
        body: JSON.stringify({ settings }),
      });
      if (res.ok) {
        const data = await res.json();
        setSettings(data.settings);
        setIntegrationsStatus(data.integrations_status || []);
        onShowToast?.('Settings saved to database.');
      } else {
        onShowToast?.('Failed to save settings.', 'error');
      }
    } catch {
      onShowToast?.('Could not confirm the save. Reload settings before retrying.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSmtpTest = async () => {
    try {
      const res = await fetch('/api/v1/admin-ops/settings/smtp-test', {
        method: 'POST', headers, body: JSON.stringify({ email: testEmail }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onShowToast?.(data.message || 'SMTP test failed.', 'error');
        return;
      }
      onShowToast?.(data.message || 'Test email sent.');
    } catch {
      onShowToast?.('Could not confirm email delivery.', 'error');
    }
  };

  const handleAdImageUpload = async (slotKey, file) => {
    if (!file) return;
    try {
      const res = await fetch('/api/v1/admin-ops/settings/ad-image', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': file.type || 'image/png' },
        body: file,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.detail || 'Upload failed.');
      setSettings((prev) => ({
        ...prev,
        ads: {
          ...prev.ads,
          [`${slotKey}Slot`]: true,
          [`${slotKey}ImageUrl`]: data.url,
        },
      }));
      onShowToast?.('Ad photo uploaded & slot enabled. Click Save Changes to publish it.');
    } catch (err) {
      onShowToast?.(err?.message || 'Could not upload ad photo.', 'error');
    }
  };

  const handleDeleteAdSlot = async (slotKey, slotLabel) => {
    if (!settings) return;
    const oldImg = settings.ads?.[`${slotKey}ImageUrl`] || '';
    const nextSettings = {
      ...settings,
      ads: {
        ...settings.ads,
        [`${slotKey}Slot`]: false,
        [`${slotKey}ImageUrl`]: '',
        [`${slotKey}TargetUrl`]: '',
      },
    };
    try {
      const res = await fetch('/api/v1/admin-ops/settings', {
        method: 'PUT',
        headers,
        body: JSON.stringify({ settings: nextSettings }),
      });
      if (res.ok) {
        const data = await res.json();
        setSettings(data.settings);
        const stillUsed = Object.values(data.settings.ads || {}).includes(oldImg);
        if (oldImg.startsWith('/api/v1/admin-ops/public/ad-image/') && !stillUsed) {
          const removed = await fetch('/api/v1/admin-ops/settings/ad-image?url=' + encodeURIComponent(oldImg), {
            method: 'DELETE', headers: { Authorization: 'Bearer ' + token },
          }).catch(() => null);
          if (!removed?.ok) {
            onShowToast?.('Slot cleared. The server could not confirm image removal.', 'error');
            return;
          }
        }
        onShowToast?.(`${slotLabel} deleted.`);
      } else {
        onShowToast?.('Failed to delete ad slot.', 'error');
      }
    } catch {
      onShowToast?.('Failed to delete ad slot.', 'error');
    }
  };

  const handleSendNewsletterDigest = async () => {
    try {
      const res = await fetch('/api/v1/auth/newsletter/send-digest', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Could not send newsletter.');
      onShowToast?.(data.total_subscribers ? `Queued latest headlines to ${data.total_subscribers} subscriber(s).` : 'No active subscribers yet.');
    } catch (err) {
      onShowToast?.(err?.message || 'Failed to queue newsletter digest.', 'error');
    }
  };

  if (loading && !settings) {
    return <p className="text-xs p-4" style={{ color: 'var(--vd-text-muted)' }}>Loading platform settings...</p>;
  }
  if (!settings) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 space-y-3 text-xs">
        <p className="font-semibold text-rose-400">{loadError || 'Unable to load settings.'}</p>
        <button
          type="button"
          onClick={loadSettings}
          className="px-4 py-2 rounded-lg text-xs font-bold cursor-pointer"
          style={{ background: '#14213D', color: '#FBF8F1' }}
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: '#C9A227' }}>Configuration</p>
          <h1 className="text-2xl font-bold mt-1" style={{ fontFamily: 'var(--vd-font-display)', color: 'var(--vd-text)' }}>
            Platform Settings
          </h1>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="desk-action inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-60"
          style={{ background: '#14213D', color: '#FBF8F1' }}
        >
          <Save size={14} style={{ color: '#C9A227' }} /> {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>

      <div className="desk-tabs flex flex-wrap gap-2 border-b pb-3" style={{ borderColor: 'var(--vd-border)' }}>
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              aria-pressed={active}
              type="button"
              onClick={() => setTab(t.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
              style={{
                background: active ? '#14213D' : 'transparent',
                color: active ? '#FBF8F1' : 'var(--vd-text-muted)',
              }}
            >
              <Icon size={13} style={{ color: active ? '#C9A227' : 'currentColor' }} />
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="vd-card p-6 max-w-3xl space-y-4">
        {tab === 'general' && (
          <>
            <Field label="Site Name" value={settings.general.siteName} onChange={(v) => update('general', 'siteName', v)} />
            <Field label="Canonical Domain" value={settings.general.domain} onChange={(v) => update('general', 'domain', v)} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Light Logo Path" value={settings.general.logoLightUrl} onChange={(v) => update('general', 'logoLightUrl', v)} />
              <Field label="Dark Logo Path" value={settings.general.logoDarkUrl} onChange={(v) => update('general', 'logoDarkUrl', v)} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="YouTube URL" value={settings.general.socialYoutube} onChange={(v) => update('general', 'socialYoutube', v)} />
              <Field label="Instagram URL" value={settings.general.socialInstagram} onChange={(v) => update('general', 'socialInstagram', v)} />
              <Field label="Facebook URL" value={settings.general.socialFacebook} onChange={(v) => update('general', 'socialFacebook', v)} />
              <Field label="X (Twitter) URL" value={settings.general.socialX} onChange={(v) => update('general', 'socialX', v)} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Grievance Officer Name" value={settings.general.grievanceOfficerName} onChange={(v) => update('general', 'grievanceOfficerName', v)} />
              <Field label="Grievance Officer Email" value={settings.general.grievanceOfficerEmail} onChange={(v) => update('general', 'grievanceOfficerEmail', v)} />
            </div>
            <Field label="Legal Disclaimer" value={settings.general.disclaimer} onChange={(v) => update('general', 'disclaimer', v)} />
          </>
        )}

        {tab === 'publishing' && (
          <>
            <Field label="Daily Target (min 200)" type="number" min={200} value={settings.publishing.dailyTarget} onChange={(v) => update('publishing', 'dailyTarget', Math.max(200, Number(v) || 200))} />
            <Field label="Cadence Interval (minutes)" type="number" min={1} value={settings.publishing.cadenceMinutes} onChange={(v) => update('publishing', 'cadenceMinutes', Number(v) || 5)} />
            <Field label="Cadence Mode" value={settings.publishing.cadenceMode} onChange={(v) => update('publishing', 'cadenceMode', v)} />
            <Field label="Category Mix" value={settings.publishing.categoryMix} onChange={(v) => update('publishing', 'categoryMix', v)} />
            <Toggle label="Hold sensitive cases in Review" checked={settings.publishing.autoHoldSensitive} onChange={(v) => update('publishing', 'autoHoldSensitive', v)} />
          </>
        )}

        {tab === 'hero' && (
          <>
            <Field label="Hero Half-Life (hours)" type="number" value={settings.hero.halfLifeHours} onChange={(v) => update('hero', 'halfLifeHours', Number(v) || 12)} />
            <Field label="Max Hero Time (hours)" type="number" value={settings.hero.maxHeroHours} onChange={(v) => update('hero', 'maxHeroHours', Number(v) || 48)} />
            <Field label="Layout Mode" value={settings.hero.layoutMode} onChange={(v) => update('hero', 'layoutMode', v)} />
            <Toggle label="Show Supreme Court Today Strip" checked={settings.hero.showSupremeCourtStrip} onChange={(v) => update('hero', 'showSupremeCourtStrip', v)} />
          </>
        )}

        {tab === 'languages' && (
          <>
            <Toggle label="Limit public languages" checked={Boolean(settings.languages.limitMenu)}
              onChange={v => update('languages', 'limitMenu', v)} />
            <p className="text-sm">When off, all 15 languages appear. English is always available.</p>
            {settings.languages.limitMenu && <div className="grid sm:grid-cols-2 gap-3">
              {['hi','gu','mr','bn','ta','te','kn','ml','pa','ur','es','fr','de','ar'].map(code => {
                const codes = settings.languages.enabledLanguages || ['en'];
                return <Toggle key={code} label={new Intl.DisplayNames(['en'], {type:'language'}).of(code)}
                  checked={codes.includes(code)} onChange={on => update('languages','enabledLanguages',
                    on ? [...codes,code] : codes.filter(c => c !== code))} />;
              })}
            </div>}
            <p className="text-xs">Recognized AI crawlers are blocked. This switch allows Googlebot, Bingbot, DuckDuckBot, Applebot and YandexBot on public pages.</p>
            <Toggle label="Allow Search Engine Indexing" checked={settings.languages.indexingEnabled} onChange={(v) => update('languages', 'indexingEnabled', v)} />
          </>
        )}

        {tab === 'integrations' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: '#C9A227' }}>Environment API Keys</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {integrationsStatus.map((item) => (
                  <div key={item.name} className="p-3 rounded-lg border flex items-center justify-between gap-2 text-xs" style={{ borderColor: 'var(--vd-border)' }}>
                    <div>
                      <p className="font-semibold" style={{ color: 'var(--vd-text)' }}>{item.name}</p>
                      <p className="font-mono text-[11px]" style={{ color: 'var(--vd-text-muted)' }}>{item.masked || 'Not set'}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${item.configured ? 'bg-emerald-500/15 text-emerald-600' : 'bg-amber-500/15 text-amber-600'}`}>
                      {item.configured ? 'Configured' : 'Missing'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="GA4 Measurement ID" value={settings.integrations.ga4Id} onChange={(v) => update('integrations', 'ga4Id', v)} />
              <Field label="Microsoft Clarity ID" value={settings.integrations.clarityId} onChange={(v) => update('integrations', 'clarityId', v)} />
            </div>
            <div className="pt-2 border-t flex flex-col sm:flex-row gap-2" style={{ borderColor: 'var(--vd-border)' }}>
              <input
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="Test recipient email (for SMTP test)"
                className="flex-1 px-3 py-2 rounded-lg border text-xs outline-none"
                style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
              />
              <button
                type="button"
                onClick={handleSmtpTest}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer"
                style={{ background: '#14213D', color: '#FBF8F1' }}
              >
                <Send size={13} style={{ color: '#C9A227' }} /> SMTP Test
              </button>
            </div>
          </div>
        )}

        {tab === 'notifications' && (
          <>
            <Field label="Recipient Emails (comma-separated)" value={settings.notifications.recipientEmails} onChange={(v) => update('notifications', 'recipientEmails', v)} />
            <Field label="Failure Alert Threshold" type="number" value={settings.notifications.failureThreshold} onChange={(v) => update('notifications', 'failureThreshold', Number(v) || 3)} />
            <Toggle label="Email on pipeline failures" checked={settings.notifications.notifyOnFailure} onChange={(v) => update('notifications', 'notifyOnFailure', v)} />
            <Toggle label="Email when daily 200 quota reached" checked={settings.notifications.notifyOnQuota} onChange={(v) => update('notifications', 'notifyOnQuota', v)} />
            <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--vd-border)' }}>
              <div>
                <p className="text-xs font-bold">Subscriber Newsletter Digest</p>
                <p className="text-[11px]" style={{ color: 'var(--vd-text-muted)' }}>Manually send the latest published headlines to all active subscribers.</p>
              </div>
              <button type="button" onClick={handleSendNewsletterDigest} className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-bold cursor-pointer" style={{ background: '#14213D', color: '#FBF8F1' }}>
                <Send className="w-3.5 h-3.5" style={{ color: '#C9A227' }} /> Send Latest Headlines Now
              </button>
            </div>
          </>
        )}

        {tab === 'ads' && (
          <>
            <div className="space-y-4">
              {[
                { key: 'header', label: 'Header Ad Slot' },
                { key: 'inArticle', label: 'In-Article Ad Slot' },
                { key: 'sidebar', label: 'Sidebar Ad Slot' },
                { key: 'footer', label: 'Footer Ad Slot' },
              ].map((slot) => {
                const imgUrl = settings.ads[`${slot.key}ImageUrl`] || '';
                const targetUrl = settings.ads[`${slot.key}TargetUrl`] || '';
                return (
                  <div key={slot.key} className="rounded-lg border p-4 space-y-3" style={{ borderColor: 'var(--vd-border)' }}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Toggle label={slot.label} checked={settings.ads[`${slot.key}Slot`]} onChange={(v) => update('ads', `${slot.key}Slot`, v)} />
                      <div className="flex items-center gap-2">
                        <label className="px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer" style={{ background: '#14213D', color: '#FBF8F1' }}>
                          Upload Photo
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleAdImageUpload(slot.key, f);
                              e.target.value = '';
                            }}
                          />
                        </label>
                        {(settings.ads[`${slot.key}Slot`] || imgUrl || targetUrl) && (
                          <button
                            type="button"
                            onClick={() => handleDeleteAdSlot(slot.key, slot.label)}
                            className="px-3 py-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-400 text-[11px] font-bold cursor-pointer"
                          >
                            Delete Ad
                          </button>
                        )}
                      </div>
                    </div>
                    <div
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const f = e.dataTransfer?.files?.[0];
                        if (f) handleAdImageUpload(slot.key, f);
                      }}
                      className="rounded-lg border-2 border-dashed p-3 flex flex-col sm:flex-row items-center justify-between gap-3"
                      style={{ borderColor: 'var(--vd-border)' }}
                    >
                      {imgUrl ? (
                        <div className="flex items-center gap-3 w-full justify-between">
                          <img src={imgUrl} alt={`${slot.label} preview`} className="max-h-20 rounded border object-contain" style={{ borderColor: 'var(--vd-border)' }} />
                          <div className="flex items-center gap-2 shrink-0">
                            <label className="px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer" style={{ background: '#14213D', color: '#FBF8F1' }}>
                              Change Photo
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleAdImageUpload(slot.key, f);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => update('ads', `${slot.key}ImageUrl`, '')}
                              className="px-3 py-1.5 rounded-lg border text-[11px] font-semibold text-rose-400 cursor-pointer"
                              style={{ borderColor: 'var(--vd-border)' }}
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ) : (
                        <label className="w-full py-4 text-center text-xs cursor-pointer" style={{ color: 'var(--vd-text-muted)' }}>
                          <span className="font-semibold" style={{ color: '#C9A227' }}>Click to add photo</span> or drag &amp; drop here (PNG, JPG, WEBP, GIF)
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleAdImageUpload(slot.key, f);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Field label="Ad Photo URL" value={imgUrl} onChange={(v) => update('ads', `${slot.key}ImageUrl`, v)} />
                      <Field label="Click Link URL (optional)" value={targetUrl} onChange={(v) => update('ads', `${slot.key}TargetUrl`, v)} />
                    </div>
                  </div>
                );
              })}
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--vd-text-muted)' }}>ads.txt Content</label>
              <textarea
                rows={5}
                value={settings.ads.adsTxt}
                onChange={(e) => update('ads', 'adsTxt', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border text-xs font-mono outline-none"
                style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', min }) {
  return (
    <div>
      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--vd-text-muted)' }}>
        {label}
      </label>
      <input
        type={type}
        min={min}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
        style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
      />
    </div>
  );
}

function Toggle({ label, checked, onChange }) {
  return (
    <label className="flex items-center justify-between gap-4 py-1.5 cursor-pointer">
      <span className="text-xs font-medium" style={{ color: 'var(--vd-text)' }}>{label}</span>
      <input type="checkbox" checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} className="w-4 h-4 accent-[#C9A227]" />
    </label>
  );
}
