import React, {useState, useEffect} from 'react';
import {apiUrl} from '../../config';

export default function CategoriesPage({token, articles}) {
  const [rows,setRows] = useState([]);
  const [name,setName] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(true);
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
      const result = await fetch(url,{headers,cache:'no-store'});
      if (!result.ok) throw new Error('Unable to load categories.');
      setRows(await result.json());
      setName('');
    } catch(e) {setError(e.message);}
    finally {setBusy(false);}
  }
  useEffect(() => {load();},[token]);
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
      <strong>{row.name}</strong><span>{row.today} / {row.target} today</span>
      <button disabled={busy || rows.length===1} onClick={()=>load(names.filter(n=>n!==row.name))}>Remove from cycle</button>
    </div>)}
    <button disabled={busy} onClick={()=>load()}>Refresh</button>
    <h2>Tags in loaded articles</h2><p>{tags.join(', ') || 'No tags yet'}</p>
  </section>;
}
