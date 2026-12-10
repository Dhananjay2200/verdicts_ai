import React, { useState } from 'react';
import { Save, Shield, Bell, Sliders, Layout, Megaphone, KeyRound } from 'lucide-react';
import { getAdminSettings, saveAdminSettings } from '../api/adminMockService';

const TABS = [
  { id: 'general', label: 'General', icon: Sliders },
  { id: 'publishing', label: 'Publishing', icon: Shield },
  { id: 'hero', label: 'Hero', icon: Layout },
  { id: 'integrations', label: 'Integrations', icon: KeyRound },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'ads', label: 'Ads', icon: Megaphone },
];

export default function SettingsPage({ onShowToast }) {
  const [tab, setTab] = useState('general');
  const [settings, setSettings] = useState(() => getAdminSettings());

  const update = (section, key, value) => {
    setSettings((prev) => ({
      ...prev,
      [section]: { ...prev[section], [key]: value },
    }));
  };

  const handleSave = () => {
    saveAdminSettings(settings);
    onShowToast?.('Settings saved.');
  };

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
          onClick={handleSave}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold cursor-pointer transition-opacity hover:opacity-90"
          style={{ background: '#14213D', color: '#FBF8F1' }}
        >
          <Save size={14} style={{ color: '#C9A227' }} /> Save Changes
        </button>
      </div>

      <div className="flex flex-wrap gap-2 border-b pb-3" style={{ borderColor: 'var(--vd-border)' }}>
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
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

      <div className="vd-card p-6 max-w-3xl space-y-5">
        {tab === 'general' && (
          <>
            <Field label="Publication Name" value={settings.general.siteName} onChange={(v) => update('general', 'siteName', v)} />
            <Field label="Canonical Domain" value={settings.general.domain} onChange={(v) => update('general', 'domain', v)} />
            <Field label="Mandatory Legal Disclaimer" value={settings.general.disclaimer} onChange={(v) => update('general', 'disclaimer', v)} />
          </>
        )}

        {tab === 'publishing' && (
          <>
            <Field label="Daily Publish Target" type="number" value={settings.publishing.dailyTarget} onChange={(v) => update('publishing', 'dailyTarget', Number(v))} />
            <Field label="Publish Cadence (minutes)" type="number" value={settings.publishing.cadenceMinutes} onChange={(v) => update('publishing', 'cadenceMinutes', Number(v))} />
            <Toggle label="Hold sensitive criminal/minor cases in Review" checked={settings.publishing.autoHoldSensitive} onChange={(v) => update('publishing', 'autoHoldSensitive', v)} />
          </>
        )}

        {tab === 'hero' && (
          <>
            <Field label="Lead Story Layout" value={settings.hero.layoutMode} onChange={(v) => update('hero', 'layoutMode', v)} />
            <Toggle label="Show Supreme Court Today Strip" checked={settings.hero.showSupremeCourtStrip} onChange={(v) => update('hero', 'showSupremeCourtStrip', v)} />
          </>
        )}

        {tab === 'integrations' && (
          <div className="space-y-4">
            <p className="text-xs" style={{ color: 'var(--vd-text-muted)' }}>
              API keys are managed via server environment variables and masked in the UI.
            </p>
            <MaskedField label="Gemini / LLM Key" value="AIza••••••••••••••••••••••••9F2Q" />
            <MaskedField label="Google OAuth Client ID" value="7849••••••••••••apps.googleusercontent.com" />
            <MaskedField label="SMTP Relay Secret" value="smtp_••••••••••••••••••••81a" />
          </div>
        )}

        {tab === 'notifications' && (
          <>
            <Field label="Alert Email" value={settings.notifications.alertEmail} onChange={(v) => update('notifications', 'alertEmail', v)} />
            <Toggle label="Notify on Held Sensitivity Flags" checked={settings.notifications.notifyOnHold} onChange={(v) => update('notifications', 'notifyOnHold', v)} />
          </>
        )}

        {tab === 'ads' && (
          <>
            <Toggle label="Enable Editorial Sponsorship Slots" checked={settings.ads.enabled} onChange={(v) => update('ads', 'enabled', v)} />
            <Field label="ads.txt Publisher ID" value={settings.ads.publisherId} onChange={(v) => update('ads', 'publisherId', v)} />
          </>
        )}
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = 'text' }) {
  return (
    <div>
      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--vd-text-muted)' }}>
        {label}
      </label>
      <input
        type={type}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none"
        style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
      />
    </div>
  );
}

function MaskedField({ label, value }) {
  return (
    <div>
      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--vd-text-muted)' }}>
        {label}
      </label>
      <input
        type="text"
        readOnly
        value={value}
        className="w-full px-3.5 py-2.5 rounded-lg border text-xs font-mono opacity-80"
        style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text-muted)' }}
      />
    </div>
  );
}

function Toggle({ label, checked, onChange }) {
  return (
    <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
      <span className="text-sm font-medium" style={{ color: 'var(--vd-text)' }}>{label}</span>
      <input
        type="checkbox"
        checked={Boolean(checked)}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 accent-[#14213D] cursor-pointer"
      />
    </label>
  );
}
