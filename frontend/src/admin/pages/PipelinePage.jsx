import React, { useState } from 'react';
import { Pause, Play, RefreshCw } from 'lucide-react';
import { apiUrl } from '../../config';

export default function PipelinePage({ token,
  automationStatus,
  onToggleAutopilot,
  onStartAutomation,
  onStopAutomation,
  onTriggerSingle,
  onRunWorkflow,
  toggling = false,
}) {
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState('');
  React.useEffect(() => {
    const abort = new AbortController();
    async function load() {
      try {
        const res = await fetch(apiUrl('/api/v1/admin-ops/desk-report'), {
          signal: abort.signal, headers: { Authorization: 'Bearer ' + token }
        });
        if (!res.ok) throw new Error();
        setData(await res.json());
        setNotice('');
      } catch { if (!abort.signal.aborted) setNotice('Unable to refresh pipeline data.'); }
    }
    load();
    const timer = setInterval(load, 30000);
    return () => { abort.abort(); clearInterval(timer); };
  }, [token]);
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

      {notice && <p role="alert">{notice}</p>}
      {data && <>
        <section className="vd-card p-5">
          <h2 className="font-bold">Published articles by category</h2>
          {Object.entries(data.categories).map(([name,count]) => <p key={name}>{name} - {count}</p>)}
        </section>
        <section className="vd-card p-5">
          <h2 className="font-bold">Duplicate attempts blocked in the last 24 hours</h2>
          {['Source URL','Topic or story','Body overlap (latest 500)','Title or slug'].map((label,index) =>
            <p key={label}>L{index+1} {label} - {data.blocks?.[index+1] ?? 0}</p>)}
          <h2 className="font-bold mt-4">Repeated values in published articles</h2>
          {Object.entries(data.repeats).map(([name,count]) => <p key={name}>{name} - {count}</p>)}
        </section>
        <section className="vd-card p-5">
          <h2 className="font-bold">Latest legal topics</h2>
          {data.topics.map(row => <div key={row.id} className="py-3 border-b border-[var(--divider)]">
            <strong>{row.name}</strong><p>{row.category} - {row.status}</p>
          </div>)}
        </section>
      </>}
    </div>
  );
}
