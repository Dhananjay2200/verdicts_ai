import React, { useState } from 'react';
import { Pause, Play, LoaderCircle, Layers, ShieldCheck, Clock, Activity, Search, ListChecks, Link2, Files, ScanText, Type } from 'lucide-react';
import { apiUrl } from '../../config';

export default function PipelinePage({ token, publishedToday, dailyTarget,
  automationStatus,
  onToggleAutopilot,
  onStartAutomation,
  onStopAutomation,
  onTriggerSingle,
  onRunWorkflow,
  toggling = false,
}) {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [action, setAction] = useState('');
  async function perform(name, callback) {
    setAction(name);
    try { await callback(); } finally { setAction(''); }
  }
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState('');
  React.useEffect(() => {
    const abort = new AbortController();
    async function load() {
      try {
        const res = await fetch(apiUrl('/api/v1/admin-ops/desk-report'), {
          signal: abort.signal, cache: 'no-store', headers: { Authorization: 'Bearer ' + token }
        });
        if (!res.ok) throw new Error();
        const report = await res.json();
        if (!report.blocks || !report.repeats) throw new Error();
        setData(report);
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

  const pending = toggling || Boolean(action);
  const categories = Object.entries(data?.categories || {}).sort((a,b) => b[1] - a[1]);
  const total = categories.reduce((sum, [, count]) => sum + count, 0);
  const hours = data?.publishTimeline || [];
  const peak = Math.max(1, ...hours.map(h => h.published));
  const layers = [['Source URL', Link2], ['Topic or story', Files], ['Body overlap', ScanText], ['Title or slug', Type]];
  const blocked = layers.reduce((sum, _, i) => sum + Number(data?.blocks?.[i+1] || 0), 0);
  const topics = (data?.topics || []).filter(row =>
    [row.name,row.category,row.status].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const muted = 'text-xs text-[var(--vd-text-muted)]';
  const accent = 'text-[var(--desk-accent)]';
  const state = !automationStatus ? 'Unavailable' : isRunning ? 'Running' : 'Paused';

  return <div className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <div className="flex items-center gap-3">
          <h1>Publishing pipeline</h1>
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--divider)] px-3 py-1 text-xs font-semibold">
            <span className={'size-2 rounded-full ' + (isRunning ? 'bg-emerald-400' : 'bg-amber-400')}/>{state}
          </span>
        </div>
        <p className={muted + ' mt-1'}>Publishing activity and duplicate checks. Updates every 30 seconds.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button className="desk-action inline-flex items-center gap-2 h-10 px-4 disabled:opacity-60"
          disabled={pending || !handleTrigger} onClick={()=>perform('run',handleTrigger)}>
          {action === 'run' ? <LoaderCircle size={15} className="animate-spin"/> : <Play size={15}/>}Run once
        </button>
        <button className="desk-tool disabled:opacity-60" disabled={pending || !automationStatus || !handleToggle}
          onClick={()=>perform('toggle',handleToggle)}>
          {action === 'toggle' ? <LoaderCircle size={15} className="animate-spin"/> :
            isRunning ? <Pause size={15}/> : <Play size={15}/>}
          {isRunning ? 'Pause' : 'Resume'} engine
        </button>
      </div>
    </header>
    {notice && <p className="vd-card p-4 text-sm" role="alert">{notice}</p>}
    {!data && !notice && <p role="status" className={muted}>Loading pipeline activity...</p>}
    {data && <>
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="vd-card desk-stat">
          <div><span>Published today</span><ListChecks size={17}/></div>
          <strong>{publishedToday ?? '-'} / {dailyTarget}</strong>
          <div className="rounded-full h-1.5 overflow-hidden bg-[var(--divider)] mt-3">
            <i className="bg-[var(--desk-accent)] h-full rounded-full" style={{width:Math.min(100,100*publishedToday/dailyTarget)+'%'}}/>
          </div>
        </div>
        <div className="vd-card desk-stat">
          <div><span>Run interval</span><Clock size={16}/></div>
          <strong>{automationStatus?.interval_minutes != null ? automationStatus.interval_minutes + ' min' : '-'}</strong>
          <p className={muted + ' mt-1'}>{automationStatus?.total_runs?.toLocaleString() ?? '-'} total runs</p>
        </div>
        <div className="vd-card desk-stat">
          <div><span>Quality pass rate</span><ShieldCheck size={17}/></div>
          <strong>{data.passRate == null ? '-' : data.passRate + '%'}</strong>
          <p className={muted + ' mt-1'}>{data.passRate == null ? 'No recent audits' : 'Last 24 hours'}</p>
        </div>
        <div className="vd-card p-4">
          <div className={'flex items-center justify-between ' + muted}>Hourly output<Activity size={16} className={accent}/></div>
          <div className="flex items-end gap-0.5 h-10 mt-2" aria-label="Articles published per hour in IST">
            {hours.map(h=><div key={h.hour} title={h.hour+' IST - '+h.published+' published'}
              className={'flex-1 min-h-1 rounded-sm '+(h.published ? 'bg-[var(--desk-accent)]' : 'bg-[var(--divider)]')}
              style={{height:100*h.published/peak+'%'}}/>)}
          </div>
          <div className={'flex justify-between mt-1 '+muted}><span>24h ago</span><span>Now</span></div>
        </div>
      </section>
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr] items-start">
        <section className="vd-card p-4 sm:p-5">
          <h2 className="flex gap-2 items-center"><Layers size={17} className={accent}/>Published by category</h2>
          <p className={muted+' mt-1 mb-4'}>{total.toLocaleString()} articles across {categories.length} categories, all time</p>
          <ol className="space-y-3">
            {categories.map(([name,count],i)=><li key={name} className="flex items-center gap-3 text-sm">
              <span className={muted+' tabular-nums'}>{String(i+1).padStart(2,'0')}</span>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between gap-3 mb-1.5"><span>{name}</span><b className="tabular-nums">{count.toLocaleString()}</b></div>
                <div className="h-1 rounded-full bg-[var(--divider)]">
                  <div className={'rounded-full h-full '+(i===0 ? 'bg-[var(--desk-accent)]' : 'bg-[#849deb]')} style={{width:100*count/Math.max(1,categories[0][1])+'%'}}/>
                </div>
              </div>
            </li>)}
          </ol>
        </section>
        <div className="space-y-4">
          <section className="vd-card p-4 sm:p-5">
            <h2 className="flex items-center gap-2"><ShieldCheck size={18} className={accent}/>Duplicate checks</h2>
            <p className={muted+' mt-1 mb-3'}>{blocked} blocked in the last 24 hours</p>
            {data.lastBlockedAt && <p className={muted + ' mb-3'}>Last block at {new Date(data.lastBlockedAt).toLocaleTimeString('en-IN', {timeZone:'Asia/Kolkata'})} IST</p>}
            {layers.map(([label,Icon],i)=><div key={label} className="flex gap-3 items-center border-t border-[var(--divider)] py-3 text-sm">
              <span className="rounded-lg p-2 bg-[var(--input-bg)]"><Icon size={16} className={accent}/></span>
              <span className={muted}>L{i+1}</span>
              <div>{label}{i===2 && <p className={muted}>Latest 500 articles</p>}</div>
              <b className="ml-auto tabular-nums">{data.blocks?.[i+1] ?? 0}</b>
            </div>)}
            {data.discoverySkips != null && <div className="border-t border-[var(--divider)] pt-3">
              <div className="flex justify-between gap-3 text-sm"><span>Known headlines skipped</span><b>{data.discoverySkips}</b></div>
              <p className={muted + ' mt-1'}>Filtered during discovery in the last 24 hours. Excluded from blocked attempts.</p>
            </div>}
          </section>
          <section className="vd-card p-4 sm:p-5">
            <h2>Repeated values</h2>
            <p className={muted+' mt-1'}>Extra occurrences after the first across all published articles. Image URLs are compared exactly.</p>
            <div className="grid grid-cols-2 gap-2 mt-4">
              {Object.entries(data.repeats || {}).map(([label,count])=><div key={label} className="rounded-lg bg-[var(--input-bg)] p-3 flex flex-wrap justify-between items-center gap-2">
                <span className={muted}>{label}</span><b className="tabular-nums">{count.toLocaleString()}</b>
              </div>)}
            </div>
          </section>
        </div>
      </div>
      <section className="vd-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2>Latest legal topics</h2>
          <label className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-3 text-[var(--vd-text-muted)]" size={16}/>
            <input type="search" aria-label="Search latest topics" placeholder="Topic, category or status" value={query}
              onChange={e=>{setQuery(e.target.value);setExpanded(false);}} className="w-full pl-10 pr-3"/>
          </label>
        </div>
        {!topics.length && <p className={muted}>{query ? 'No matching topics.' : 'No recent topics.'}</p>}
        {topics.slice(0,expanded ? topics.length : 6).map(row=><div key={row.id} className="flex flex-wrap justify-between gap-3 items-center py-3 border-t border-[var(--divider)]">
          <div className="flex-1 basis-48"><strong className="text-sm">{row.name}</strong><p className={muted}>{row.category}</p></div>
          <span className={'rounded-full px-3 py-1 text-xs font-semibold '+(row.status==='FAILED' ? 'bg-rose-500/10 text-rose-600' : 'bg-[var(--input-bg)] '+accent)}>
            {row.status?.replaceAll('_',' ')}
          </span>
        </div>)}
        {topics.length>6 && <button className="desk-tool mx-auto mt-3" onClick={()=>setExpanded(!expanded)}>
          {expanded ? 'Show fewer' : 'Show all '+topics.length+' topics'}
        </button>}
      </section>
    </>}
  </div>;
}
