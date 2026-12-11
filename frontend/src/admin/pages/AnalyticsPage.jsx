import React, { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Bot, Download, RefreshCw } from 'lucide-react';

const VIEWS = ['Overview', 'Search Engines', 'AI Tools & Bots', 'Per Article', 'Per Page Type', 'Per Category', 'Sources', 'Devices', 'Countries', 'Search Keywords', 'Real-time'];

function countBy(items, getKey, limit = 10) {
  const map = {};
  items.forEach((item) => {
    const key = String(getKey(item) || 'Unknown').trim() || 'Unknown';
    map[key] = (map[key] || 0) + 1;
  });
  return Object.entries(map)
    .map(([name, count]) => ({ name: name.slice(0, 22), fullName: name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export default function AnalyticsPage({
  trafficData = null,
  trafficLoading = false,
  days: propDays = 30,
  startDate = '',
  endDate = '',
  articles = [],
  onDaysChange,
  onDateRangeChange,
  onRefresh,
}) {
  const [view, setView] = useState('Overview');
  const [days, setDays] = useState(propDays);
  const [dateFilter, setDateFilter] = useState('');
  const [fromDate, setFromDate] = useState(startDate);
  const [toDate, setToDate] = useState(endDate);

  const summary = trafficData?.summary || {};
  const bySource = Array.isArray(trafficData?.by_source)
    ? trafficData.by_source
    : Array.isArray(trafficData?.sources)
      ? trafficData.sources
      : [];
  const allRecent = Array.isArray(trafficData?.recent_events)
    ? trafficData.recent_events
    : Array.isArray(trafficData?.recent_visits)
      ? trafficData.recent_visits
      : [];

  const totalVisits = summary.total_visits ?? trafficData?.total_visits ?? allRecent.length;
  const aiReferrals =
    summary.ai_referrals ??
    bySource.filter((s) => (s.source_type || '').toLowerCase() === 'ai_search').reduce((sum, s) => sum + (s.count || 0), 0);
  const aiBots =
    summary.ai_crawlers ??
    bySource.filter((s) => (s.source_type || '').toLowerCase() === 'ai_crawler').reduce((sum, s) => sum + (s.count || 0), 0);
  const searchVisits =
    trafficData?.search_visits ??
    bySource.filter((s) => ['search_engine', 'search_crawler'].includes((s.source_type || '').toLowerCase())).reduce((sum, s) => sum + (s.count || 0), 0);
  const searchEngineSources = useMemo(
    () =>
      bySource.filter(
        (s) =>
          ['search_engine', 'search_crawler'].includes((s.source_type || '').toLowerCase()) ||
          /google|bing|duckduckgo|yahoo|brave|yandex|baidu/i.test(s.source_name || '')
      ),
    [bySource]
  );
  const avgDurationSec = useMemo(() => {
    if (summary.avg_duration_seconds != null) return summary.avg_duration_seconds;
    const withDur = allRecent.filter((r) => Number(r.duration_seconds || 0) > 0);
    if (!withDur.length) return 0;
    return Math.round(withDur.reduce((sum, r) => sum + Number(r.duration_seconds || 0), 0) / withDur.length);
  }, [summary.avg_duration_seconds, allRecent]);

  const recent = useMemo(() => {
    if (!dateFilter) return allRecent;
    return allRecent.filter((r) => {
      const raw = r.created_at_ist || r.created_at;
      if (!raw) return false;
      const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(raw));
      return ymd === dateFilter;
    });
  }, [allRecent, dateFilter]);

  const aiSources = useMemo(
    () =>
      bySource.filter(
        (s) =>
          ['ai_search', 'ai_crawler'].includes((s.source_type || '').toLowerCase()) ||
          /chatgpt|openai|perplexity|gemini|claude|copilot|gptbot|anthropic/i.test(s.source_name || '')
      ),
    [bySource]
  );

  const catData = useMemo(
    () => countBy(articles, (a) => a.category || 'Constitutional', 8),
    [articles]
  );

  const activeChartData = useMemo(() => {
    switch (view) {
      case 'Search Engines':
        return searchEngineSources.slice(0, 8).map((s) => ({
          name: (s.source_name || 'Search').slice(0, 18),
          count: s.count ?? 0,
        }));
      case 'AI Tools & Bots':
        return aiSources.slice(0, 8).map((s) => ({
          name: (s.source_name || 'AI').slice(0, 18),
          count: s.count ?? 0,
        }));
      case 'Sources':
        return bySource.slice(0, 10).map((s) => ({
          name: (s.source_name || 'Direct').slice(0, 18),
          count: s.count ?? 0,
        }));
      case 'Per Article': {
        const fromEvents = countBy(
          recent.filter((r) => r.article_slug || (r.path || '').includes('/article') || (r.path || '').includes('/verdicts')),
          (r) => r.article_slug || r.path,
          8
        );
        if (fromEvents.length) return fromEvents;
        return [...articles]
          .sort((a, b) => (b.views_count || 0) - (a.views_count || 0))
          .slice(0, 8)
          .map((a) => ({ name: (a.title || a.slug || 'Ruling').slice(0, 18), count: a.views_count || 0 }));
      }
      case 'Per Page Type':
        return countBy(recent, (r) => {
          const p = (r.path || '/').toLowerCase();
          if (p === '/' || p === '/app' || p === '/app/') return 'Home';
          if (p.includes('/rulings')) return 'Archive';
          if (p.includes('/verdicts') || p.includes('/article')) return 'Article';
          if (p.includes('/admin')) return 'Admin';
          return 'Other';
        });
      case 'Devices':
        return countBy(recent, (r) => r.device_name || r.device_type || 'Desktop');
      case 'Countries':
        return countBy(recent, (r) => r.location || r.country || 'Unknown');
      case 'Search Keywords':
        return countBy(
          recent.filter((r) => (r.path || '').includes('?') || r.search_query),
          (r) => r.search_query || r.path?.split('?')[1] || 'Query'
        );
      case 'Real-time':
        return countBy(recent.slice(0, 25), (r) => r.source_name || 'Direct');
      case 'Per Category':
      case 'Overview':
      default:
        return catData;
    }
  }, [view, aiSources, bySource, recent, articles, catData]);

  const filteredRecent = useMemo(() => {
    if (view === 'AI Tools & Bots') {
      return recent.filter((r) =>
        ['ai_search', 'ai_crawler'].includes((r.source_type || '').toLowerCase()) ||
        /chatgpt|openai|perplexity|gemini|claude|copilot|gptbot|anthropic/i.test(r.source_name || '')
      );
    }
    if (view === 'Real-time') return recent.slice(0, 20);
    return recent;
  }, [view, recent]);

  const exportCsv = () => {
    const csv = `Metric,Value\nTotal Visits,${totalVisits}\nAI Referrals,${aiReferrals}\nSearch Engine Visits,${searchVisits}\nAI Crawlers,${aiBots}\nAvg Duration,${avgDurationSec}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `verdicts-analytics-${days}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b-2 border-[#C9A227]">
        <div>
          <span className="vd-label-sc block">Telemetry</span>
          <h1 className="font-editorial text-2xl font-bold">Analytics &amp; AI Tracking</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[var(--text-muted)] font-semibold">From</span>
            <input
              type="date"
              aria-label="Analytics from date"
              value={fromDate}
              onChange={(e) => {
                const v = e.target.value;
                setFromDate(v);
                onDateRangeChange?.(v, toDate);
              }}
              className="h-10 rounded-[8px] border border-[var(--divider)] bg-[var(--vd-surface)] text-[var(--text-primary)] px-2.5 text-xs font-semibold"
            />
            <span className="text-[var(--text-muted)] font-semibold">To</span>
            <input
              type="date"
              aria-label="Analytics to date"
              value={toDate}
              onChange={(e) => {
                const v = e.target.value;
                setToDate(v);
                onDateRangeChange?.(fromDate, v);
              }}
              className="h-10 rounded-[8px] border border-[var(--divider)] bg-[var(--vd-surface)] text-[var(--text-primary)] px-2.5 text-xs font-semibold"
            />
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                  onDateRangeChange?.('', '');
                }}
                className="h-10 px-2.5 rounded-[8px] border border-[var(--divider)] text-[var(--text-primary)] text-xs font-semibold cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
          <select
            value={days}
            onChange={(e) => {
              const next = Number(e.target.value);
              setDays(next);
              setFromDate('');
              setToDate('');
              onDaysChange?.(next);
            }}
            className="h-10 rounded-[8px] border border-[var(--divider)] bg-[var(--vd-surface)] text-[var(--text-primary)] px-3 text-xs font-semibold"
          >
            <option value={1}>Today / 24h</option>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
            <option value={365}>Last 1 year</option>
          </select>
          {onRefresh && (
            <button type="button" onClick={onRefresh} className="h-10 rounded-[8px] border border-[var(--divider)] bg-[var(--vd-surface)] px-3 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <RefreshCw className={`w-3.5 h-3.5 ${trafficLoading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          )}
          <button type="button" onClick={exportCsv} className="h-10 rounded-[8px] bg-[#14213D] text-[#C9A227] px-4 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {VIEWS.map((v) => (
          <button key={v} type="button" onClick={() => setView(v)} className={`h-9 rounded-[8px] px-3.5 text-xs font-semibold cursor-pointer ${view === v ? 'bg-[#14213D] text-[#C9A227] border border-[#C9A227]' : 'bg-[var(--vd-surface)] border border-[var(--divider)]'}`}>
            {v}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="vd-card p-4"><p className="text-xs text-[var(--text-muted)]">Total Visits</p><p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">{totalVisits}</p></div>
        <div className="vd-card p-4"><p className="text-xs text-[var(--text-muted)]">Search Engines (Google/Bing)</p><p className="mt-1 text-2xl font-bold text-[#C9A227] tabular-nums">{searchVisits}</p></div>
        <div className="vd-card p-4"><p className="text-xs text-[var(--text-muted)]">AI Referrals &amp; Bots</p><p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">{aiReferrals + aiBots}</p></div>
        <div className="vd-card p-4"><p className="text-xs text-[var(--text-muted)]">Avg Duration</p><p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">{avgDurationSec}s</p></div>
      </div>

      <div className="vd-card p-5">
        <h2 className="font-editorial text-base font-bold mb-3 inline-flex items-center gap-2">
          <Bot className="w-4 h-4 text-[#C9A227]" /> AI Tools &amp; Bot Fetches
        </h2>
        {aiSources.length === 0 && bySource.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No AI or referral traffic recorded yet.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {(aiSources.length > 0 ? aiSources : bySource).slice(0, 8).map((s, idx) => (
              <div key={idx} className="rounded-[8px] border border-[var(--divider)] p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold truncate">{s.source_name || 'Direct'}</p>
                  <p className="text-[10px] text-[var(--text-muted)]">{s.source_type || 'visit'}</p>
                </div>
                <span className="font-mono font-bold text-[#C9A227] tabular-nums">{s.count ?? 0}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="vd-card p-5">
          <h2 className="font-editorial text-base font-bold mb-3">{view} Breakdown</h2>
          {activeChartData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[var(--text-muted)]">
              No {view.toLowerCase()} data recorded for this range yet.
            </div>
          ) : (
            <div className="h-64 min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activeChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--divider)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--vd-surface)',
                      borderColor: 'var(--divider)',
                      color: 'var(--text-primary)',
                    }}
                    labelStyle={{ color: 'var(--text-primary)' }}
                  />
                  <Bar dataKey="count" fill="#C9A227" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="vd-card p-5">
          <h2 className="font-editorial text-base font-bold mb-3">
            Recent Traffic {dateFilter ? `(${dateFilter})` : ''} · {filteredRecent.length} events
          </h2>
          <div className="max-h-64 overflow-y-auto divide-y divide-[var(--divider)] text-xs">
            {filteredRecent.length === 0 ? (
              <p className="py-6 text-center text-[var(--text-muted)]">No matching traffic events.</p>
            ) : (
              filteredRecent.slice(0, 30).map((r, i) => (
                <div key={i} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{r.source_name || 'Direct'} · {r.path}</p>
                    <p className="text-[10px] text-[var(--text-muted)] truncate">
                      {r.device_name || 'Web'} {r.location ? `· ${r.location}` : ''} {r.duration_seconds ? `· ${r.duration_seconds}s` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] px-2 py-0.5 rounded-[4px] border border-[var(--divider)] text-[var(--text-muted)]">
                    {r.source_type}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
