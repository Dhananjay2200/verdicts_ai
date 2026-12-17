import React, {useState} from 'react';
import {Layers, Target, Clock, Repeat, RefreshCw, Plus, Pencil, Trash2, Tags} from 'lucide-react';
import {apiUrl} from '../../config';

function IndiaDesk({group, data, token, refreshTracker}) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const courts = group === 'courts';
  const label = name => courts ? name + ' High Court' : name;
  const total = key => data.rows.reduce((sum, row) => sum + row[key], 0);
  async function toggle(row) {
    setBusy(row.name);
    setError('');
    try {
      const response = await fetch(apiUrl('/api/v1/admin-ops/categories/india'), {
        method:'PUT', headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
        body:JSON.stringify({group, name:row.name, enabled:!row.enabled}),
      });
      if (!response.ok) throw new Error(response.status === 403 ? 'Only owners can change coverage.' : 'Unable to save coverage.');
      await refreshTracker();
    } catch (err) {setError(err.message);}
    finally {setBusy('');}
  }
  return <details className="vd-card p-5">
    <summary className="cursor-pointer font-semibold">
      {courts ? 'Indian High Courts' : 'Indian State Laws'}
      <span className="ml-3 text-xs text-[var(--desk-accent)]">{data.enabled} / {data.rows.length} enabled</span>
    </summary>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 my-4">
      {[['Published today',total('today')],['All time',total('total')],['Completed search cycles',data.cycles],['Next search',data.next ? label(data.next) : 'Paused']].map(([key,value]) =>
        <div key={key} className="rounded-xl border border-[var(--divider)] p-3"><div className="text-xs opacity-75">{key}</div><strong>{value}</strong></div>)}
    </div>
    <p className="text-xs mb-3 opacity-80">Current cycle: {data.progress} / {data.enabled} searched. A search may yield no published article. Changes apply to future searches.</p>
    {error && <p role="alert" className="text-red-400">{error}</p>}
    <div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead><tr>{[courts ? 'High Court' : 'State or union territory','Today','All time','Rotation'].map(h=><th key={h} className="p-2 text-xs opacity-80">{h}</th>)}</tr></thead>
      <tbody>{data.rows.map(row=><tr key={row.name} className="border-t border-[var(--divider)]">
        <td className="p-2">{label(row.name)} {row.name===data.next && <span className="text-xs text-[var(--desk-accent)]">Next</span>}</td>
        <td className="p-2">{row.today}</td><td className="p-2">{row.total}</td>
        <td className="p-2"><button type="button" role="switch" aria-checked={row.enabled} aria-label={label(row.name)} disabled={!!busy}
          onClick={()=>toggle(row)} className={'rounded-full px-3 py-1 text-xs font-semibold '+(row.enabled ? 'bg-emerald-500/15 text-emerald-500':'bg-slate-500/15')}>
          {busy===row.name ? 'Saving...' : row.enabled ? 'Enabled' : 'Paused'}</button></td>
      </tr>)}</tbody>
    </table></div>
  </details>;
}

export default function CategoriesPage({tracker, refreshTracker, token, articles = []}) {
  const [editor,setEditor] = useState(false);
  const [editing,setEditing] = useState('');
  const [draft,setDraft] = useState('');
  const rows = tracker?.rows ?? [];
  const [name,setName] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  async function load(names) {
    setBusy(true);
    setError('');
    const url = apiUrl('/api/v1/admin-ops/categories');
    const headers = {Authorization: 'Bearer ' + token, 'Content-Type':'application/json'};
    try {
      if (names) {
        const saved = await fetch(url, {method:'PUT',headers,body:JSON.stringify(names)});
        if (!saved.ok) throw new Error('Check for duplicate or empty category names.');
      }
      await refreshTracker();
      if (names) setName('');
    } catch(e) {setError(e.message);}
    finally {setBusy(false);}
  }
  async function saveTopics(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(apiUrl('/api/v1/admin-ops/categories/subtopics'), {
        method:'PUT',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
        body:JSON.stringify({name:editing,subtopics:draft.split(',').map(t=>t.trim()).filter(Boolean)}),
      });
      if (!res.ok) throw new Error((await res.json()).detail || 'Unable to save topics.');
      setEditing('');
      await load();
    } catch(e) {setError(e.message);setBusy(false);}
  }
  const names = rows.map(row=>row.name);
  const tags = [...new Set(articles.flatMap(a=>String(a.tags || '').split(',')).map(t=>t.trim()).filter(Boolean))];
  const next = rows.find(r => r.next);
  const sum = key => rows.reduce((n,r) => n + Number(r[key] || 0), 0);
  const reached = r => r.target > 0 && r.today >= r.target;
  // A shorter final cycle only needs categories with an outstanding slot.
  const totalCycles = Math.max(0, ...rows.map(row => row.target));
  const completedCycles = rows.reduce((completed, row) =>
    row.today < row.target ? Math.min(completed, row.today) : completed, totalCycles);
  const currentCycle = Math.min(completedCycles + 1, totalCycles);
  const stats = [
    ['Published / Target', tracker ? tracker.publishedToday + ' / ' + tracker.dailyTarget : '-', Target],
    ['Active categories', rows.length, Layers],
    ['Next category', next?.name || 'No category scheduled', Clock],
    ['Cycles completed', rows.length ? completedCycles + ' / ' + totalCycles : '-', Repeat],
  ];
  const primary = 'desk-action h-10 px-4 text-xs inline-flex items-center justify-center gap-2';
  const secondary = 'desk-tool text-xs font-semibold';
  const muted = 'text-xs text-[var(--vd-text-muted)]';

  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1>Categories &amp; Tags</h1>
        <p className={muted}>Daily publishing targets and topic rotation in India time (IST).</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button className={primary} aria-expanded={editor} aria-controls="category-editor"
          onClick={()=>{setEditor(!editor);setEditing('');}}>
          <Pencil size={14}/>{editor ? 'Hide editor' : 'Add or edit categories'}
        </button>
        <button className={secondary} disabled={busy} onClick={()=>load()}>
          <RefreshCw size={14} className={busy ? 'animate-spin' : ''}/> Refresh
        </button>
      </div>
    </div>
    {error && <p role="alert" className="vd-card p-4 text-sm">{error}</p>}
    <div hidden={!editor} id="category-editor" className="vd-card p-5">
      <form className="flex flex-wrap gap-3" onSubmit={e=>{e.preventDefault();load([...names,name.trim()]);}}>
        <input required maxLength={100} value={name} onChange={e=>setName(e.target.value)}
          aria-label="New legal category" className="flex-1 min-w-0 basis-60 h-10 px-3 text-sm" placeholder="New legal category"/>
        <button className={primary} disabled={busy || !name.trim() || !rows.length}><Plus size={16}/>Add category</button>
      </form>
      <p className={muted + ' my-4'}>Removing a category stops future rotation and keeps its published articles.</p>
      {editor && rows.map(row=><div key={row.name} className="py-3 border-t border-[var(--divider)]">
        <div className="flex items-center flex-wrap gap-2">
          <strong className="text-sm flex-1 min-w-36">{row.name}</strong>
          <button className={secondary} disabled={busy} onClick={()=>{setEditing(row.name);setDraft((row.subtopics || []).join(', '));}}>
            <Pencil size={14}/>Edit topics
          </button>
          <button className={secondary} aria-label={'Remove ' + row.name + ' from cycle'} title="Remove from cycle"
            disabled={busy || rows.length===1} onClick={()=>{
              if(window.confirm('Remove ' + row.name + ' from rotation? Published articles will stay online.')){
                load(names.filter(n=>n!==row.name));
              }
            }}><Trash2 className="text-rose-400" size={16}/></button>
        </div>
        {editing === row.name && <form className="mt-4 space-y-3" onSubmit={saveTopics}>
          <label className="block text-sm">Topics for {row.name}
            <textarea className="block mt-2 w-full p-3" value={draft} placeholder="Privacy, Free speech, Equal protection"
              onChange={e=>setDraft(e.target.value)}/>
          </label>
          <p className={muted}>Separate topics with commas. One topic runs per turn. Clear the field to use the category alone.</p>
          <div className="flex gap-2"><button disabled={busy} className={primary}>Save topics</button>
            <button className={secondary} type="button" onClick={()=>setEditing('')}>Cancel</button></div>
        </form>}
      </div>)}
    </div>

    <h2>Publishing tracker</h2>
    {tracker?.publishedToday > sum('today') && <p className={muted}>
      The total includes {tracker.publishedToday - sum('today')} published outside the active categories.
    </p>}
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {stats.map(([label,value,Icon])=><div key={label} className="vd-card desk-stat">
        <div><span>{label}</span><Icon size={16}/></div>
        <strong className={Icon===Clock ? 'text-base' : ''}>{!rows.length && busy ? '...' : value}</strong>
        {Icon === Repeat && totalCycles > 0 && <p className={muted + ' mt-1'}>
          {completedCycles === totalCycles ? 'All cycles complete' : 'Current cycle ' + currentCycle}
        </p>}
      </div>)}
    </div>
    <div className="vd-card overflow-hidden">
      <table className="vd-cycle w-full text-left text-sm">
        <thead><tr><th>#</th><th>Category</th><th>Today / Target</th><th>Progress</th><th>All time</th><th>Status</th></tr></thead>
        <tbody>{rows.map((row,i)=>{
          const pct = row.target ? Math.min(100,Math.round(100*row.today/row.target)) : 0;
          const color = reached(row) ? '#20bb91' : row.next ? '#dca746' : '#829af5';
          return <tr key={row.name}>
            <td className={muted}>{i+1}</td>
            <td><strong>{row.name}</strong>
              {row.nextSubtopic && <p className={muted + ' mt-1'}>Next topic: {row.nextSubtopic} &middot; {row.subtopics?.length} in rotation</p>}
            </td>
            <td data-label="Today"><b>{row.today}</b> / {row.target}</td>
            <td><div className="flex items-center gap-2">
              <div className="h-1.5 flex-1 rounded-full bg-[var(--divider)] overflow-hidden">
                <div className="h-full rounded-full" style={{width:pct+'%',background:color}}/>
              </div>
              <span className={muted + ' w-9 text-right'}>{pct}%</span>
            </div></td>
            <td data-label="All time">{row.total.toLocaleString()}</td>
            <td><span className="inline-flex items-center gap-2 text-xs font-semibold rounded-full px-3 py-1 whitespace-nowrap"
              style={{background:color+'20'}}><span className="rounded-full size-1.5" style={{background:color}}/>
              {row.next ? 'Up next' : reached(row) ? 'Target met' : row.today ? 'In progress' : 'Pending'}
            </span></td>
          </tr>;
        })}</tbody>
      </table>
      {!rows.length && <p className="p-5 text-sm">{busy ? 'Loading categories...' : 'No categories available.'}</p>}
    </div>
    {tracker?.india && ['courts','laws'].map(group =>
      <IndiaDesk key={group} group={group} data={tracker.india[group]} token={token} refreshTracker={refreshTracker}/>)}
    <div className="vd-card p-5 space-y-4">
      <h2 className="flex gap-2 items-center"><Tags size={17} className="text-[var(--desk-accent)]"/>Tags in loaded articles</h2>
      <div className="flex flex-wrap gap-2">{tags.length ? tags.map(tag=>
        <span key={tag} className="rounded-full border border-[var(--divider)] bg-[var(--input-bg)] px-3 py-1 text-xs">{tag}</span>) : 'No tags yet'}</div>
    </div>
  </section>;
}
