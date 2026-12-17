import { Cpu, HardDrive, MemoryStick } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  ComposedChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Sparkles, Activity, CheckCircle2, Clock, Eye, FileText, Key, Layers } from 'lucide-react';
import { apiUrl } from '../../config';

const DONUT_COLORS = ['#e5b95f', '#68c8b4', '#889fff', '#c3a3fd', '#e98394'];

const NextPublishCountdown = React.memo(function NextPublishCountdown({ automationStatus, publishedToday = 0 }) {
  const [countdown, setCountdown] = useState(null);
  const dailyLimit = Number(automationStatus?.daily_target ?? automationStatus?.daily_limit ?? 200) || 200;
  const todayTotal = Math.max(
    Number(publishedToday || 0),
    Number(automationStatus?.articles_generated_today ?? automationStatus?.articles_today ?? 0)
  );
  const quotaReached = dailyLimit > 0 && todayTotal >= dailyLimit;

  useEffect(() => {
    if (!automationStatus?.is_running || quotaReached) {
      setCountdown(null);
      return;
    }
    const computeRemaining = () => {
      if (automationStatus?.next_run_at) {
        const targetMs = new Date(automationStatus.next_run_at).getTime();
        if (!Number.isNaN(targetMs)) {
          return Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
        }
      }
      return Math.max(0, Number(automationStatus?.seconds_until_next_run ?? 300));
    };
    setCountdown(computeRemaining());
    const id = setInterval(() => {
      setCountdown((prev) => (prev !== null && prev > 0 ? prev - 1 : computeRemaining()));
    }, 1000);
    return () => clearInterval(id);
  }, [automationStatus?.is_running, automationStatus?.next_run_at, automationStatus?.seconds_until_next_run, quotaReached]);

  if (quotaReached) return <span className="text-base sm:text-lg leading-tight font-bold">Daily quota reached</span>;
  if (!automationStatus?.is_running) return <>Paused</>;
  if (countdown == null) return <>5m 00s</>;
  const m = Math.floor(countdown / 60);
  const s = countdown % 60;
  return <>{`${m}m ${String(s).padStart(2, '0')}s`}</>;
});

export default React.memo(function DashboardPage({ publishedToday, dailyTarget, articles = [], totalArticlesCount = 0, automationStatus = null, onNavigate, token = '' }) {
  const [extra, setExtra] = useState({ publishTimeline: [], failReasons: [] });
  const [envProviders, setEnvProviders] = useState([]);
  const [checking, setChecking] = useState(true);
  const [checkedAt, setCheckedAt] = useState('');
  const [healthError, setHealthError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    async function load(path) {
      const res = await fetch(apiUrl('/api/v1/admin-ops/' + path), {
        signal: abort.signal, cache: 'no-store', headers: { Authorization: 'Bearer ' + token }
      });
      if (!res.ok) throw new Error();
      return res.json();
    }
    const ga = () => {
      if (document.hidden) return;
      load('ga4?days=1&detailed=true').catch(() => null).then(report => {
        if (!abort.signal.aborted) setExtra(old => ({ ...old, report }));
      });
    };
    ga();
    const gaTimer = setInterval(ga, 120000);
    const activity = async () => {
      if (document.hidden) return;
      try {
        const data = await load('desk-report');
        if (!abort.signal.aborted) setExtra(old => ({ ...old, ...data, activityError: false }));
      } catch {
        if (!abort.signal.aborted) setExtra(old => ({ ...old, activityError: true }));
      }
    };
    activity();
    const timer = setInterval(activity, 30000);
    return () => { abort.abort(); clearInterval(gaTimer); clearInterval(timer); };
  }, [token]);

  useEffect(() => {
    const abort = new AbortController();
    const interval = 300000;
    let lastAttempt = -Infinity;
    let timer;
    async function check() {
      if (document.hidden || Date.now() - lastAttempt < interval) return;
      lastAttempt = Date.now();
      setChecking(true);
      const request = new AbortController();
      const cancel = () => request.abort();
      abort.signal.addEventListener("abort", cancel);
      const timeout = setTimeout(cancel, 30000);
      try {
        const response = await fetch(apiUrl('/api/v1/admin-ops/provider-health'), {
          headers: { Authorization: 'Bearer ' + token }, cache: 'no-store', signal: request.signal,
        });
        if (!response.ok) throw new Error();
        const result = await response.json();
        if (!Array.isArray(result.providers)) throw new Error();
        if (abort.signal.aborted) return;
        setEnvProviders(result.providers);
        setCheckedAt(new Date(result.checked_at || Date.now()).toLocaleTimeString());
        setHealthError(false);
      } catch {
        if (!abort.signal.aborted) setHealthError(true);
      } finally {
        clearTimeout(timeout);
        abort.signal.removeEventListener("abort", cancel);
        if (!abort.signal.aborted) {
          setChecking(false);
          clearTimeout(timer);
          timer = setTimeout(check, interval);
        }
      }
    }
    timer = setTimeout(check, 0);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearTimeout(timer);
      abort.abort();
      document.removeEventListener('visibilitychange', check);
    };
  }, [token, refresh]);
  const healthyCount = envProviders.filter(p => p.status === 'Healthy').length;

  const notSet = envProviders.filter(p => p.status === 'Not set').length;
  const unsupported = envProviders.filter(p => p.status === 'No check available').length;
  const failed = envProviders.length - healthyCount - notSet - unsupported;
  const healthValue = healthError ? 'Unavailable' : checkedAt
    ? healthyCount + ' / ' + envProviders.length : 'Checking...';

  const readyBuffer = articles.filter((a) => a.status === 'READY').length;
  const totalPublished = articles.filter((a) => a.status === 'PUBLISHED').length;
  const ga = extra.report;
  const avgReadSec = Math.round(ga?.averageSessionDuration || 0);

  const totalWritten = Math.max(articles.length, Number(totalArticlesCount || 0));

  const publishingMetrics = [
    { label: 'Total articles', value: totalWritten.toLocaleString(), icon: FileText, tone: 'text-[#C9A227]' },
    { label: 'Published today', value: `${publishedToday ?? '-'} / ${dailyTarget}`, icon: CheckCircle2, tone: 'text-[#C9A227]' },
    { label: 'Ready to publish', value: readyBuffer, icon: Layers, tone: 'text-[var(--text-primary)]' },
    { label: 'Pass rate · 24h', value: extra.passRate == null ? '—' : extra.passRate + '%', icon: Activity, tone: 'text-emerald-600' },
    { label: 'Next run', value: <NextPublishCountdown automationStatus={automationStatus} publishedToday={publishedToday} />, icon: Clock, tone: 'text-[#C9A227]' },
  ];
  const readerMetrics = [
    { label: 'GA4 users today', value: ga?.activeUsers ?? '—', icon: Eye, tone: 'text-[var(--text-primary)]' },
    { label: 'Sessions today', value: ga?.sessions ?? '—', icon: Eye, tone: 'text-[#C9A227]' },
    { label: 'Active in 30 min', value: ga?.liveUsers ?? '—', icon: Activity, tone: 'text-emerald-600' },
    { label: 'Average session', value: ga ? Math.floor(avgReadSec / 60) + 'm ' + avgReadSec % 60 + 's' : '—', icon: Clock, tone: 'text-[var(--text-primary)]' },
  ];

  const sourcesDonut = (ga?.sessionSourceMedium || []).slice(0,5);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-4 items-center justify-between">
        <div>
          <h1>Dashboard</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">Publishing and reader activity for the legal desk</p>
        </div>
        <button className="desk-primary" onClick={() => onNavigate('generate')}>
          <Sparkles size={16}/> Generate article
        </button>
      </div>
      <div className="desk-stats">
        {[publishingMetrics[1],publishingMetrics[0],...publishingMetrics.slice(2)].map(k => (
          <section key={k.label} className="vd-card desk-stat">
            <div><span>{k.label}</span><k.icon size={16} /></div>
            <strong>{k.value}</strong>
          </section>
        ))}
        <button type="button" onClick={() => document.getElementById('api-health')?.scrollIntoView()} className="vd-card desk-stat text-left hover:ring-1 hover:ring-[var(--desk-accent)]">
          <div><span>API checks passed</span><Key size={16}/></div>
          <strong aria-live="polite" className={!checkedAt || healthError ? 'text-base' : ''}>{healthValue}</strong>
        </button>
      </div>

      {/* 24h Publish Timeline (Navy bars, Gold target line, Oxblood failures) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 vd-card p-5">
          <h2 className="font-editorial text-base font-bold mb-3">Publishing activity</h2>
          {extra.activityError && <p role="alert" className="text-sm">Activity refresh failed. Retrying automatically.</p>}
          <div className="desk-legend">
            <span>Published</span><span>Failed</span><span>Hourly target</span><small>Last 24 hours · IST</small>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%" debounce={150}>
              <ComposedChart data={extra.publishTimeline}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--divider)" />
                <XAxis minTickGap={16} axisLine={false} tickLine={false} dataKey="hour" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
                <YAxis width={32} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <Tooltip contentStyle={{ backgroundColor: 'var(--vd-surface)', borderColor: 'var(--divider)', color: 'var(--text-primary)' }} />
                <Bar isAnimationActive={false} dataKey="published" fill="#e6b960" radius={[4, 4, 0, 0]} name="Published" />
                <Bar isAnimationActive={false} dataKey="failed" fill="#ec818c" radius={[4, 4, 0, 0]} name="Failed" />
                <Line isAnimationActive={false} type="monotone" dataKey="target" stroke="#63c8b4" strokeDasharray="5 4" strokeWidth={2} dot={false} name="Target" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="vd-card p-5">
          <h2 className="font-editorial text-base font-bold mb-3">GA4 traffic sources today</h2>
          {!sourcesDonut.length && <p className="text-sm">{ga === undefined ? 'Loading Google Analytics…' : ga ? 'No sessions reported yet.' : 'GA4 unavailable. Open Analytics to check the connection.'}</p>}
          {sourcesDonut.length > 0 && <div className="h-40">
            <ResponsiveContainer width="100%" height="100%" debounce={150}>
              <PieChart>
                <Pie isAnimationActive={false} data={sourcesDonut} dataKey="value" nameKey="name" stroke="none" innerRadius={49} outerRadius={71} paddingAngle={2}>
                  {sourcesDonut.map((_, i) => (
                    <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>}
          <div className="space-y-1 text-xs">
            {sourcesDonut.map((s, i) => (
              <div key={s.name} className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: DONUT_COLORS[i % DONUT_COLORS.length] }} />
                  {s.name}
                </span>
                <span className="font-semibold tabular-nums">{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <section className="vd-card desk-readers">
        {readerMetrics.map(k => <div key={k.label}><span>{k.label}</span><strong>{k.value}</strong></div>)}
      </section>
      <ServerUsage token={token} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="vd-card p-5 space-y-3">
          <h2 className="font-editorial text-base font-bold">Publishing issues · 24h</h2>
          <div className="space-y-2 text-xs">
            {extra.passRate !== undefined && !extra.failReasons.length && <p className="text-[var(--text-muted)]">No failed quality checks recorded.</p>}
            {extra.failReasons.map((f) => (
              <div key={f.reason} className="flex items-center justify-between py-1.5 border-b border-[var(--divider)] last:border-0">
                <span>{f.reason}</span>
                <span className="px-2 py-0.5 rounded-[4px] bg-[#7A1F2B]/15 text-[#7A1F2B] dark:text-rose-300 font-bold tabular-nums">{f.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div id="api-health" className="vd-card p-5 space-y-3 scroll-mt-24">
          <div className="flex flex-wrap items-center gap-2">
            <h2>API key health</h2>
            <button disabled={checking} className="ml-auto rounded-lg border border-[var(--divider)] px-3 py-1 text-xs disabled:opacity-60"
              onClick={() => setRefresh(n => n + 1)}>{checking ? 'Checking...' : 'Refresh'}</button>
          </div>
          <p role="status" className="text-xs text-[var(--text-muted)]">
            {healthError && 'Could not refresh. '}
            {checkedAt && (healthError ? 'Last successful check ' : 'Checked ') + checkedAt + ' ? '}
            Updates every 5 minutes while visible
          </p>
          {checkedAt && <div className="flex flex-wrap gap-2 text-xs font-semibold">
            {[[healthyCount,'Healthy'],[failed,'Failed'],[notSet,'Not set'],[unsupported,'No check']].map(([count,label]) =>
              <span key={label} className="bg-[var(--input-bg)] px-2 py-1 rounded-md">{count} {label}</span>)}
          </div>}
          <div className="space-y-2 text-xs">
            {envProviders.map((k) => (
              <div key={k.name} className="flex gap-3 items-center justify-between py-1.5 border-b border-[var(--divider)] last:border-0">
                <p className="min-w-0 font-semibold">{k.name.split(' · ')[0]}
                  {k.name.includes(' · ') && <span className="block text-[var(--text-muted)] font-normal">{k.name.split(' · ').slice(1).join(' · ')}</span>}
                </p>
                <span className={`shrink-0 whitespace-nowrap font-semibold px-2.5 py-1 rounded-full text-[11px] ${k.status === 'Healthy' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-amber-500/15 text-amber-600'}`}>
                  {k.status || 'Checking'}
                </span>
              </div>
            ))}
          </div>
        </div>


      </div>
    </div>
  );
});

const resources = [['cpu', 'CPU', Cpu], ['ram', 'RAM', MemoryStick], ['disk', 'Disk', HardDrive]];
const gib = bytes => (bytes / 1024 ** 3).toFixed(2);

function ServerUsage({ token }) {
  const [sample, setSample] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let timer;
    let current;
    async function poll() {
      clearTimeout(timer);
      current?.abort();
      current = null;
      if (document.hidden) return;
      const controller = new AbortController();
      current = controller;
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(apiUrl('/api/v1/admin-ops/server-usage'), {
          headers: { Authorization: 'Bearer ' + token },
          signal: controller.signal, cache: 'no-store',
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (current === controller) {
          if (!resources.every(([key]) => Number.isFinite(data[key]?.percent)) || !data.sampledAt) throw new Error();
          setSample(data);
          setFailed(false);
        }
      } catch {
        if (current === controller) setFailed(true);
      } finally {
        clearTimeout(timeout);
        if (current === controller && !document.hidden) timer = setTimeout(poll, 5000);
      }
    }
    poll();
    document.addEventListener('visibilitychange', poll);
    return () => {
      document.removeEventListener('visibilitychange', poll);
      clearTimeout(timer);
      current?.abort();
      current = null;
    };
  }, [token]);

  return (
    <section className="vd-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-editorial text-base font-bold">Live server health</h2>
        <span className={failed ? 'text-xs text-amber-500' : 'text-xs text-[var(--text-muted)]'}>
          {failed ? 'Unavailable. Retrying...' : sample ? 'Every 5s' : 'Measuring...'}
          {sample && ' · Updated ' + new Date(sample.sampledAt).toLocaleTimeString()}
        </span>
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        {resources.map(([key, label, Icon]) => {
          const item = sample?.[key];
          const pct = item?.percent;
          const color = pct >= 90 ? 'bg-rose-500' : pct >= 75 ? 'bg-amber-500' : 'bg-emerald-500';
          return (
            <div key={key} className="space-y-2">
              <div className="flex items-center gap-2 text-sm">
                <Icon size={16} /><span>{label}</span>
                <strong className="ml-auto tabular-nums">{item ? pct.toFixed(1) + '%' : '—'}</strong>
              </div>
              <div className="h-2 rounded-full bg-[var(--divider)] overflow-hidden">
                {item && <div className={'h-full rounded-full ' + color} style={{ width: pct + '%' }} />}
              </div>
              <p className="text-xs text-[var(--text-muted)] tabular-nums">
                {!item ? '—' : key === 'cpu' ? (item.cores ? item.cores + ' logical CPUs' : 'All CPUs')
                  : gib(item.used) + ' / ' + gib(item.total) + ' GiB used'}
              </p>
            </div>
          );
        })}
      </div>
      {sample?.dbConnections != null && <p className="border-t border-[var(--divider)] pt-3 text-xs text-[var(--text-muted)]">DB pool · {sample.dbConnections} connections in use</p>}
    </section>
  );
}
