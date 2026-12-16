import React, {useState, useEffect} from 'react';
import {apiUrl} from '../../config';

export default function CategoriesPage({token, articles}) {
  const [editing,setEditing] = useState('');
  const [draft,setDraft] = useState('');
  const [rows,setRows] = useState([]);
  const [name,setName] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(true);
  async function load(names, silent=false) {
    if (!silent) setBusy(true);
    setError('');
    const url = apiUrl('/api/v1/admin-ops/categories');
    const headers = {Authorization: 'Bearer ' + token, 'Content-Type':'application/json'};
    try {
      if (names) {
        const saved = await fetch(url, {method:'PUT',headers,body:JSON.stringify(names)});
        if (!saved.ok) throw new Error('Check for duplicate or empty category names.');
      }
      const result = await fetch(url,{headers,cache:'no-store'});
      if (!result.ok) throw new Error('Unable to load categories.');
      setRows(await result.json());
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
  useEffect(() => {load();},[token]);
  useEffect(() => {
    if (busy) return;
    const timer = setInterval(() => { if (!document.hidden) load(null,true); }, 30000);
    return () => clearInterval(timer);
  },[token,busy]);
  const names = rows.map(row=>row.name);
  const tags = [...new Set(articles.flatMap(a=>String(a.tags || '').split(',')).map(t=>t.trim()).filter(Boolean))];
  return <section className="vd-card p-5 space-y-4">
    <h1 className="font-editorial text-2xl font-bold">Categories &amp; Tags</h1>
    <p>Daily publishing targets in India time. Removing a category stops future rotation and preserves published articles.</p>
    <form className="flex gap-3" onSubmit={e=>{e.preventDefault();load([...names,name]);}}>
      <input required maxLength={100} value={name} onChange={e=>setName(e.target.value)} className="p-2 bg-[var(--input-bg)] border rounded" placeholder="New legal category"/>
      <button disabled={busy || !rows.length}>Add category</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {rows.map(row=><div className="flex flex-wrap justify-between gap-2 border-b border-[var(--divider)] py-2" key={row.name}>
      <div className="flex-1 min-w-48">
        <strong>{row.name}</strong>
        {row.next && <span className="ml-2 text-xs font-bold text-[#C9A227]">Next in cycle</span>}
        <progress className="block mt-2 w-full h-2 accent-[#C9A227]" aria-label={row.name}
          value={row.today} max={Math.max(row.target,1)} />
      </div>
      <span>{row.today} / {row.target} today · {row.total} published</span>
      <button disabled={busy} onClick={()=>{setEditing(row.name);setDraft((row.subtopics || []).join(', '));}}>Edit topics</button>
      <button disabled={busy || rows.length===1} onClick={()=>load(names.filter(n=>n!==row.name))}>Remove from cycle</button>
      {row.nextSubtopic && <p className="w-full text-sm">Next topic: {row.nextSubtopic} · {row.subtopics.length} in rotation</p>}
      {editing === row.name && <form className="w-full space-y-2" onSubmit={saveTopics}>
        <label>Topics for {row.name}, separated by commas
          <input className="block w-full p-2 rounded border border-[var(--divider)] bg-[var(--vd-surface)]"
            value={draft} placeholder="Privacy, Free speech, Equal protection" onChange={e=>setDraft(e.target.value)} />
        </label>
        <p className="text-xs">One topic per turn. Clear the list to use the category alone.</p>
        <button disabled={busy} className="mr-4 font-semibold">Save topics</button>
        <button type="button" onClick={()=>setEditing('')}>Cancel</button>
      </form>}
    </div>)}
    <button disabled={busy} onClick={()=>load()}>Refresh</button>
    <h2>Tags in loaded articles</h2><p>{tags.join(', ') || 'No tags yet'}</p>
  </section>;
}
