import React, { useEffect, useState } from 'react';
import { ImageOff, LoaderCircle } from 'lucide-react';
import { apiUrl } from '../../config';

export default function MediaPage({token, onReplace}) {
  const [rows, setRows] = useState(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [limit, setLimit] = useState(24);
  const [working, setWorking] = useState(null);
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState('');
  const [broken, setBroken] = useState(new Set());

  useEffect(() => {
    const abort = new AbortController();
    fetch(apiUrl('/api/v1/admin-ops/image-usage'), {
      signal:abort.signal, headers:{Authorization:'Bearer ' + token}, cache:'no-store',
    }).then(res => {
      if (!res.ok) throw new Error('Unable to load published images.');
      return res.json();
    }).then(items => {
      if (!abort.signal.aborted) setRows(items);
    }).catch(e => {
      if (!abort.signal.aborted) { setNotice(e.message); setRows([]); }
    });
    return () => abort.abort();
  }, [token, revision]);

  async function replace(id) {
    setWorking(id);
    setNotice('');
    try {
      await onReplace(id);
      setNotice('Image saved for VD-' + id);
      setRevision(n => n + 1);
    } catch (e) { setNotice(e.message); }
    finally { setWorking(null); }
  }

  const missing = item => !item.url || broken.has(item.url);
  const match = query.trim().toLowerCase();
  const items = (rows || []).filter(item =>
    (filter === 'all' || (filter === 'missing' ? missing(item) : item.uses > 1)) &&
    [item.title, 'VD-' + item.id, item.caption, item.credit].join(' ').toLowerCase().includes(match)
  );
  const field = 'p-2 rounded border border-[var(--divider)] bg-[var(--vd-surface)] text-sm';
  return <section className="space-y-4">
    <h1 className="font-editorial text-2xl font-bold">Published images</h1>
    <div className="flex flex-wrap gap-3 items-center">
      <input className={field} type="search" aria-label="Search published images" placeholder="Title, VD ID or credit"
        value={query} onChange={e=>{ setQuery(e.target.value); setLimit(24); }} />
      <select aria-label="Image filter" className={field} value={filter}
        onChange={e=>{ setFilter(e.target.value); setLimit(24); }}>
        <option value="all">All articles</option><option value="duplicates">Repeated images</option>
        <option value="missing">Missing or failed to load</option>
      </select>
      <button className={field} onClick={()=>{ setBroken(new Set()); setNotice(''); setRevision(n=>n+1); }}>Refresh</button>
      <span>{rows ? items.length + ' matches' : 'Loading images…'}</span>
    </div>
    {notice && <p role="status">{notice}</p>}
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {items.slice(0,limit).map(item => <article key={item.id} className="vd-card overflow-hidden">
        <div className="aspect-[16/10] grid place-items-center bg-slate-500/10">
          {missing(item) ? <ImageOff aria-label="Missing image" /> :
            <img className="object-cover w-full h-full aspect-[16/10]" src={item.url} alt={item.caption || item.title}
              loading="lazy" onError={()=>setBroken(prev=>new Set(prev).add(item.url))} />}
        </div>
        <div className="p-4 space-y-2 text-sm">
          <p>VD-{item.id} · {item.uses} uses</p><h2 className="font-semibold">{item.title}</h2>
          {item.credit && <p className="text-xs break-words">{item.credit}</p>}
          <button disabled={working !== null} aria-busy={working === item.id}
            className="flex items-center gap-2 px-3 py-2 rounded bg-[#14213D] text-[#FBF8F1] disabled:opacity-60"
            onClick={()=>replace(item.id)}>
            {working === item.id ? <><LoaderCircle size={16} className="animate-spin"/>Finding image…</> :
              missing(item) ? 'Find image' : 'Replace image'}
          </button>
        </div>
      </article>)}
    </div>
    {items.length > limit && <button className={field} onClick={()=>setLimit(n=>n+24)}>Show more</button>}
  </section>;
}
