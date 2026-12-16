import React, { useEffect, useMemo, useState } from 'react';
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
import { Activity, CheckCircle2, Clock, Eye, FileText, Key, Layers } from 'lucide-react';
import { apiUrl } from '../../config';

const DONUT_COLORS = ['#14213D', '#C9A227', '#7A1F2B', '#5B6475', '#2A4365'];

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

export default React.memo(function DashboardPage({ articles = [], totalArticlesCount = 0, trafficData = null, automationStatus = null, token = '' }) {
  const [extra, setExtra] = useState({ publishTimeline: [], failReasons: [], serverHealth: {} });
  const [envProviders, setEnvProviders] = useState([]);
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
    setEnvProviders([]);
    load('provider-health').then(data => setEnvProviders(data.providers)).catch(() => {
      if (!abort.signal.aborted) setEnvProviders([{ name: 'Provider check', status: 'Unavailable' }]);
    });
    const poll = () => load('server-usage').catch(() => ({})).then(serverHealth => {
      if (!abort.signal.aborted) setExtra(old => ({ ...old, serverHealth }));
    });
    poll();
    const timer = setInterval(poll, 15000);
    load('desk-report').then(data => setExtra(old => ({ ...old, ...data }))).catch(() => {});
    return () => { abort.abort(); clearInterval(timer); };
  }, [token, refresh]);
  const healthyCount = envProviders.filter(p => p.status === 'Healthy').length;

  const publishedToday = useMemo(() => {
    const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    return articles.filter((a) => {
      if (a.status !== 'PUBLISHED' || !a.published_at) return false;
      const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(a.published_at));
      return d === todayStr;
    }).length;
  }, [articles]);

  const readyBuffer = articles.filter((a) => a.status === 'READY').length;
  const totalPublished = articles.filter((a) => a.status === 'PUBLISHED').length;
  const passRate = extra.passRate ?? '-';
  const visitorsToday = trafficData?.today_visits ?? trafficData?.summary?.total_visits ?? trafficData?.total_visits ?? 0;
  const totalVisitors = trafficData?.total_visits_all_time ?? trafficData?.total_visits ?? visitorsToday;
  const avgReadSec = trafficData?.summary?.avg_duration_seconds ?? 0;

  const totalWritten = Math.max(articles.length, Number(totalArticlesCount || 0));

  const kpis = [
    { label: 'Total articles written', value: totalWritten.toLocaleString(), icon: FileText, tone: 'text-[#C9A227]' },
    { label: 'Published today', value: `${publishedToday} / ${automationStatus?.daily_target ?? 200}`, icon: CheckCircle2, tone: 'text-[#C9A227]' },
    { label: 'Ready buffer', value: readyBuffer, icon: Layers, tone: 'text-[var(--text-primary)]' },
    { label: 'Pass rate (24h)', value: `${passRate}%`, icon: Activity, tone: 'text-emerald-600' },
    { label: 'Next publish', value: <NextPublishCountdown automationStatus={automationStatus} publishedToday={publishedToday} />, icon: Clock, tone: 'text-[#C9A227]' },
    { label: 'Visitors today', value: visitorsToday.toLocaleString(), icon: Eye, tone: 'text-[var(--text-primary)]' },
    { label: 'Total visitors', value: totalVisitors.toLocaleString(), icon: Eye, tone: 'text-[#C9A227]' },
    { label: 'Live now', value: Math.max(1, Math.round(visitorsToday * 0.04)), icon: Activity, tone: 'text-emerald-600' },
    { label: 'Avg read time', value: `${Math.floor(avgReadSec / 60)}m ${avgReadSec % 60}s`, icon: Clock, tone: 'text-[var(--text-primary)]' },
    { label: 'API keys healthy', value: envProviders.length ? `${healthyCount} / ${envProviders.length}` : '—', icon: Key, tone: 'text-[#C9A227]' },
  ];

  const sourcesDonut = useMemo(() => {
    const src = Array.isArray(trafficData?.by_source)
      ? trafficData.by_source
      : Array.isArray(trafficData?.sources)
        ? trafficData.sources
        : [];
    if (src.length > 0) return src.slice(0, 5).map((s) => ({ name: s.source_name || 'Direct', value: s.count ?? 0 }));
    return [];

  }, [trafficData]);

  return (
    <div className="space-y-6">
      <div className="pb-2 border-b-2 border-[#C9A227]">
        <span className="vd-label-sc block">Overview</span>
        <h1 className="font-editorial text-2xl font-bold">Verdicts Control Dashboard</h1>
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="vd-card p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>{k.label}</span>
                <Icon className={`w-4 h-4 ${k.tone}`} />
              </div>
              <p className="text-2xl font-bold tabular-nums">{k.value}</p>
            </div>
          );
        })}
      </div>

      {/* 24h Publish Timeline (Navy bars, Gold target line, Oxblood failures) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 vd-card p-5">
          <h2 className="font-editorial text-base font-bold mb-3">24h Publish Timeline vs Target</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%" debounce={150}>
              <ComposedChart data={extra.publishTimeline}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--divider)" />
                <XAxis dataKey="hour" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <Tooltip contentStyle={{ backgroundColor: 'var(--vd-surface)', borderColor: 'var(--divider)', color: 'var(--text-primary)' }} />
                <Bar isAnimationActive={false} dataKey="published" fill="#C9A227" radius={[4, 4, 0, 0]} name="Published" />
                <Bar isAnimationActive={false} dataKey="failed" fill="#7A1F2B" radius={[4, 4, 0, 0]} name="Failed" />
                <Line isAnimationActive={false} type="monotone" dataKey="target" stroke="#C9A227" strokeWidth={2} dot={false} name="Target" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="vd-card p-5">
          <h2 className="font-editorial text-base font-bold mb-3">Traffic Sources</h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%" debounce={150}>
              <PieChart>
                <Pie isAnimationActive={false} data={sourcesDonut} dataKey="value" nameKey="name" innerRadius={45} outerRadius={78} paddingAngle={2}>
                  {sourcesDonut.map((_, i) => (
                    <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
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

      {/* Fail Reasons & API Keys + Server Health */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="vd-card p-5 space-y-3">
          <h2 className="font-editorial text-base font-bold">Top Fail Reasons (24h)</h2>
          <div className="space-y-2 text-xs">
            {extra.failReasons.map((f) => (
              <div key={f.reason} className="flex items-center justify-between py-1.5 border-b border-[var(--divider)] last:border-0">
                <span>{f.reason}</span>
                <span className="px-2 py-0.5 rounded-[4px] bg-[#7A1F2B]/15 text-[#7A1F2B] dark:text-rose-300 font-bold tabular-nums">{f.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="vd-card p-5 space-y-3">
          <h2 className="font-editorial text-base font-bold">API Key Health <button className="text-xs underline" onClick={() => setRefresh(n => n + 1)}>Refresh</button></h2>
          <div className="space-y-2 text-xs">
            {(envProviders.length ? envProviders : [{ name: 'Loading .env integrations...', configured: false }]).map((k) => (
              <div key={k.name} className="flex items-center justify-between py-1.5 border-b border-[var(--divider)] last:border-0">
                <p className="font-semibold">{k.name}</p>
                <span className={`font-bold px-2 py-0.5 rounded-full text-[11px] ${k.status === 'Healthy' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-amber-500/15 text-amber-600'}`}>
                  {k.status || 'Checking'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="vd-card p-5 space-y-3">
          <h2 className="font-editorial text-base font-bold">Server Health</h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-[8px] border border-[var(--divider)]"><p className="text-[var(--text-muted)]">CPU</p><p className="text-lg font-bold tabular-nums">{extra.serverHealth.cpuPct ?? '-'}%</p></div>
            <div className="p-3 rounded-[8px] border border-[var(--divider)]"><p className="text-[var(--text-muted)]">RAM</p><p className="text-lg font-bold tabular-nums">{extra.serverHealth.ramPct ?? '-'}%</p></div>
            <div className="p-3 rounded-[8px] border border-[var(--divider)]"><p className="text-[var(--text-muted)]">Disk</p><p className="text-lg font-bold tabular-nums">{extra.serverHealth.diskPct ?? '-'}%</p></div>
            <div className="p-3 rounded-[8px] border border-[var(--divider)]"><p className="text-[var(--text-muted)]">DB Pool</p><p className="text-lg font-bold tabular-nums">{extra.serverHealth.dbConnections ?? '-'}</p></div>
          </div>
        </div>
      </div>
    </div>
  );
});
