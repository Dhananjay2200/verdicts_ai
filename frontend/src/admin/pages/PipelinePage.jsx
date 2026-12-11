import React, { useState } from 'react';
import { Pause, Play, RefreshCw } from 'lucide-react';
import { adminMockService } from '../api/adminMockService';
import BrandLoader from '../../components/BrandLoader';

const TABS = [
  { id: 'live', label: 'Live' },
  { id: 'runs', label: 'Runs' },
  { id: 'sources', label: 'Sources' },
  { id: 'matrix', label: 'Topic matrix' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'dedup', label: 'De-dup report' },
  { id: 'workflow', label: 'Workflow' },
];

export default function PipelinePage({
  automationStatus,
  onToggleAutopilot,
  onStartAutomation,
  onStopAutomation,
  onTriggerSingle,
  onRunWorkflow,
  toggling = false,
}) {
  const [tab, setTab] = useState('live');
  const [data] = useState(() => adminMockService.getPipelineData());
  const [sources, setSources] = useState(data.sources);
  const [notice, setNotice] = useState('');
  const isRunning = Boolean(automationStatus?.is_running);
  const handleTrigger = onTriggerSingle || onRunWorkflow;
  const handleToggle = onToggleAutopilot || (isRunning ? onStopAutomation : onStartAutomation);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b-2 border-[#C9A227]">
        <div>
          <span className="vd-label-sc block">Automation</span>
          <h1 className="font-editorial text-2xl font-bold">Pipeline &amp; Workflow Studio</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={toggling}
            onClick={handleTrigger}
            className="h-10 rounded-[8px] border border-[var(--divider)] bg-[var(--vd-surface)] px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[#C9A227] disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#C9A227] ${toggling ? 'animate-spin' : ''}`} /> Trigger 1 Run
          </button>
          <button
            type="button"
            disabled={toggling}
            onClick={handleToggle}
            className={`h-10 rounded-[8px] px-4 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              isRunning ? 'bg-[#7A1F2B] text-[#FBF8F1]' : 'bg-[#14213D] text-[#C9A227]'
            }`}
          >
            {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isRunning ? 'Pause Engine' : 'Resume Engine'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[var(--divider)] pb-3">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`h-9 rounded-[8px] px-4 text-xs font-semibold cursor-pointer ${
              tab === t.id ? 'bg-[#14213D] text-[#C9A227] border border-[#C9A227]' : 'bg-[var(--vd-surface)] border border-[var(--divider)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice && <div className="rounded-[8px] border border-[#C9A227] bg-[#C9A227]/12 px-4 py-2 text-xs font-semibold">{notice}</div>}

      {tab === 'live' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.live.map((item) => (
            <div key={item.attemptId} className="vd-card p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img src="/brand/loader.svg" alt="" className="w-8 h-8" />
                <div>
                  <p className="text-sm font-bold">{item.topic}</p>
                  <p className="text-xs text-[var(--text-muted)]">{item.stage} · {item.provider}</p>
                </div>
              </div>
              <span className="text-xs font-mono font-bold text-[#C9A227]">{item.elapsedSec}s</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'runs' && (
        <div className="vd-card overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[var(--divider)] text-left text-[var(--text-muted)]">
                <th className="p-3">Run</th><th className="p-3">Stage</th><th className="p-3">Model</th><th className="p-3">Tokens</th><th className="p-3">Latency</th><th className="p-3">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--divider)]">
              {data.runs.map((r) => (
                <tr key={r.id}>
                  <td className="p-3 font-mono">{r.id}</td><td className="p-3">{r.stage}</td><td className="p-3">{r.model}</td><td className="p-3 tabular-nums">{r.tokens}</td><td className="p-3 tabular-nums">{r.latencyMs}ms</td>
                  <td className="p-3"><span className="px-2 py-0.5 rounded-[4px] bg-[#14213D] text-[#C9A227] font-bold">{r.result}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'sources' && (
        <div className="vd-card divide-y divide-[var(--divider)] text-xs">
          {sources.map((s, idx) => (
            <div key={s.name} className="p-4 flex items-center justify-between gap-3">
              <div><p className="font-bold">{s.name}</p><p className="text-[var(--text-muted)]">{s.type} · {s.items24h} items/24h</p></div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setNotice(`Tested ${s.name}: OK`)} className="h-8 px-3 rounded-[8px] border border-[var(--divider)] font-semibold cursor-pointer">Test now</button>
                <button
                  type="button"
                  onClick={() => setSources((prev) => prev.map((x, i) => (i === idx ? { ...x, active: !x.active } : x)))}
                  className={`h-8 px-3 rounded-[8px] font-semibold cursor-pointer ${s.active ? 'bg-[#14213D] text-[#C9A227]' : 'border border-[var(--divider)]'}`}
                >
                  {s.active ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'matrix' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {data.topicMatrix.map((m) => (
            <div key={m.angle} className="vd-card p-4 space-y-1 text-xs">
              <p className="font-bold">{m.angle}</p>
              <p className="text-[var(--text-muted)]">Open: <strong className="text-[var(--text-primary)]">{m.open}</strong> · Used: <strong>{m.used}</strong></p>
            </div>
          ))}
        </div>
      )}

      {tab === 'schedule' && (
        <div className="vd-card p-5 text-xs space-y-2">
          <p className="font-bold text-sm">Cadence: Every ~5 min (200+/day target)</p>
          <p className="text-[var(--text-muted)]">
            Status: {isRunning ? 'Running' : 'Paused'} · Next slot:{' '}
            {automationStatus?.quota_reached ||
            (automationStatus?.articles_generated_today ?? 0) >= (automationStatus?.daily_target ?? 200)
              ? 'Daily quota reached'
              : automationStatus?.seconds_until_next_run
              ? `${automationStatus.seconds_until_next_run}s`
              : 'Active'}
          </p>
        </div>
      )}

      {tab === 'dedup' && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          {[
            { label: 'L1 Source Dropped', value: data.dedupReport.l1Dropped },
            { label: 'L2 Story Dropped', value: data.dedupReport.l2Dropped },
            { label: 'L3 Rewritten', value: data.dedupReport.l3Rewritten },
            { label: 'L4 Slug Fixed', value: data.dedupReport.l4SlugFixed },
            { label: 'Near-Dupes Live', value: data.dedupReport.publishedPairsAboveThreshold },
          ].map((st) => (
            <div key={st.label} className="vd-card p-4">
              <p className="text-xs text-[var(--text-muted)]">{st.label}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{st.value}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'workflow' && (
        <div className="vd-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-editorial text-lg font-bold">Manual Workflow Studio</h2>
              <p className="text-xs text-[var(--text-muted)]">Trigger a full 10-stage LangGraph legal research &amp; quality-gate run immediately.</p>
            </div>
            <button type="button" disabled={toggling} onClick={handleTrigger} className="h-10 px-5 rounded-[8px] bg-[#14213D] text-[#C9A227] text-xs font-bold cursor-pointer disabled:opacity-60">
              Run Full Pipeline
            </button>
          </div>
          {toggling && <BrandLoader label="Running pipeline…" className="py-4" />}
        </div>
      )}
    </div>
  );
}
