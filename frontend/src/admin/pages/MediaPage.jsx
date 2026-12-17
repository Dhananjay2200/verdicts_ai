import React, { useEffect, useState } from 'react';
import { ImageOff, LoaderCircle, Images, Copy, Search, Maximize2, RefreshCw, Camera, X, ArrowDown, ImagePlus } from 'lucide-react';
import { apiUrl } from '../../config';

export default function MediaPage({token, onReplace}) {
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const dialog = React.useRef(null);
  useEffect(() => {
    if (preview) dialog.current.showModal();
  }, [preview]);
  const [rows, setRows] = useState(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [limit, setLimit] = useState(24);
  const [working, setWorking] = useState(null);
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState('');
  const [broken, setBroken] = useState(new Set());

  useEffect(() => {
    setLoading(true);
    const abort = new AbortController();
    fetch(apiUrl('/api/v1/admin-ops/image-usage'), {
      signal:abort.signal, headers:{Authorization:'Bearer ' + token}, cache:'no-store',
    }).then(res => {
      if (!res.ok) throw new Error('Unable to load published images.');
      return res.json();
    }).then(items => {
      if (!abort.signal.aborted) setRows(items);
    }).catch(e => {
      if (!abort.signal.aborted) { setNotice(e.message); }
    }).finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [token, revision]);

  async function replace(id) {
    setWorking(id);
    setNotice('');
    try {
      await onReplace(id);
      setLoading(true);
      setNotice('Image saved for VD-' + id);
      setRevision(n => n + 1);
    } catch (e) { setNotice(e.message); }
    finally { setWorking(null); }
  }

  const missing = item => !item.url?.trim() || broken.has(item.url);
  const match = query.trim().toLowerCase();
  const items = (rows || []).filter(item =>
    (filter === 'all' || (filter === 'missing' ? missing(item) : item.uses > 1)) &&
    [item.title, 'VD-' + item.id, item.caption, item.credit].join(' ').toLowerCase().includes(match)
  );
  const filters = [
    ['all', 'All covers', Images, rows?.length],
    ['missing', 'Missing', ImageOff, rows?.filter(missing).length],
    ['duplicates', 'Reused', Copy, rows?.filter(item => item.uses > 1).length],
  ];
  const muted = 'text-xs text-[var(--vd-text-muted)]';
  const reset = () => { setQuery(''); setFilter('all'); setLimit(24); };
  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1>Media library</h1>
        <p className={muted + ' mt-1'}>Review cover images and credits for published articles.</p>
      </div>
      <button className="desk-tool" disabled={loading || working !== null}
        onClick={()=>{ setBroken(new Set()); setNotice(''); setRevision(n=>n+1); }}>
        <RefreshCw size={15} className={loading ? 'animate-spin' : ''}/> Refresh
      </button>
    </div>
    <div className="vd-card flex flex-wrap items-center gap-3 p-3">
      <div className="flex flex-wrap gap-1" role="group" aria-label="Filter covers">
        {filters.map(([key,label,Icon,count])=>
          <button key={key} aria-pressed={filter === key} onClick={()=>{setFilter(key);setLimit(24);}}
            className="inline-flex items-center gap-2 rounded-lg px-3 h-10 text-xs font-semibold hover:bg-[var(--input-bg)]">
            <Icon size={15}/>{label}
            <span className="tabular-nums text-[11px] opacity-75">{count?.toLocaleString()}</span>
          </button>)}
      </div>
      <label className="relative ml-auto flex-1 min-w-0 basis-64 xl:max-w-sm">
        <Search size={16} className="absolute left-3 top-3 text-[var(--vd-text-muted)] pointer-events-none"/>
        <input className="w-full h-10 pl-10 pr-3 text-sm" type="search" aria-label="Search published images"
          placeholder="Search title, VD ID or credit" value={query}
          onChange={e=>{setQuery(e.target.value);setLimit(24);}}/>
      </label>
    </div>
    {notice && <p className="vd-card p-3 text-sm" role="status">{notice}</p>}
    {loading && !rows && <p role="status" className={muted}>Loading covers...</p>}
    {rows && <div className={'flex flex-wrap justify-between gap-2 ' + muted}>
      <span aria-live="polite">Showing {Math.min(items.length, limit)} of {items.length.toLocaleString()} articles</span>
      {filter === 'missing' && <span>Includes blank covers and images that failed to load here.</span>}
      {(filter !== 'all' || query) && <button onClick={reset} className="font-semibold text-[var(--desk-accent)]">Clear filters</button>}
    </div>}
    {rows && !items.length && <div className="vd-card p-10 text-center space-y-2">
      <Images className="mx-auto text-[var(--desk-accent)]"/><h2>No matching covers</h2>
      <p className={muted}>{rows.length ? 'Try another filter or search term.' : 'No articles published yet.'}</p>
    </div>}
    <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr))]">
      {items.slice(0,limit).map(item => {
        const absent = missing(item);
        const active = working === item.id;
        return <article key={item.id} className="vd-card overflow-hidden flex flex-col">
          <div className="relative aspect-video bg-[var(--input-bg)]">
            {absent ? <div className={'absolute inset-0 flex flex-col items-center justify-center gap-2 ' + muted}>
              <ImageOff size={28} strokeWidth={1.5}/>{item.url ? 'Preview unavailable' : 'No cover image'}
            </div> : <button className="absolute inset-0 w-full group overflow-hidden" aria-label={'Preview VD-' + item.id}
                onClick={()=>setPreview(item)}>
              <img className="object-cover w-full h-full motion-safe:transition-transform motion-safe:group-hover:scale-105"
                src={item.url} alt={item.caption || item.title} loading="lazy"
                onError={()=>setBroken(prev=>new Set(prev).add(item.url))}/>
              <span className="absolute right-3 bottom-3 bg-slate-950/75 rounded-lg p-2 text-white"><Maximize2 size={15}/></span>
            </button>}
            <span className="absolute left-3 top-3 pointer-events-none text-white bg-slate-950/80 px-2 py-1 text-[11px] rounded-md font-semibold tracking-wide">VD-{item.id}</span>
            {item.uses > 1 && <span className="absolute right-3 top-3 pointer-events-none text-[#ffdb92] bg-slate-950/90 inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold"><Copy size={12}/>{item.uses} uses</span>}
          </div>
          <div className="flex flex-col flex-1 p-4 gap-3">
            <h2 className="line-clamp-2 min-h-[2.8em]" title={item.title}>{item.title}</h2>
            <p className={'flex items-center gap-2 ' + muted} title={item.credit || ''}>
              <Camera size={14} className="shrink-0"/><span className="truncate">{item.credit || (absent ? 'No image assigned' : 'Credit unavailable')}</span>
            </p>
            <div className="mt-auto pt-3 border-t border-[var(--divider)]">
              <button disabled={working !== null || loading} aria-busy={active}
                className={'w-full flex items-center justify-center gap-2 rounded-lg h-10 text-xs font-semibold disabled:opacity-60 ' +
                  (absent ? 'desk-action' : 'border border-[var(--divider)] hover:bg-[var(--input-bg)] text-[var(--desk-accent)]')}
                onClick={()=>replace(item.id)}>
                {active ? <><LoaderCircle size={16} className="animate-spin"/>Finding image...</> :
                  absent ? <><ImagePlus size={16}/>Find image</> : <><RefreshCw size={15}/>Replace image</>}
              </button>
            </div>
          </div>
        </article>;
      })}
    </div>
    {items.length > limit && <button className="desk-tool mx-auto" onClick={()=>setLimit(n=>n+24)}>
      Show {Math.min(24,items.length-limit)} more <ArrowDown size={14}/></button>}
    <dialog ref={dialog} onClose={()=>setPreview(null)} aria-label="Cover preview"
      className="m-auto rounded-xl w-[min(90vw,850px)] bg-[var(--vd-surface)] text-[var(--vd-text)] backdrop:bg-black/75">
      {preview && <>
        <div className="flex items-center justify-between px-5 py-3">
          <strong>VD-{preview.id}</strong>
          <button autoFocus className="desk-tool" aria-label="Close preview" onClick={()=>dialog.current.close()}><X size={16}/></button>
        </div>
        <img src={preview.url} alt={preview.caption || preview.title} className="w-full max-h-[55vh] object-contain bg-black/30"/>
        <div className="p-5 space-y-2">
          <h2>{preview.title}</h2>
          {preview.caption && <p className="text-sm">{preview.caption}</p>}
          <p className={muted}>{preview.credit || 'Credit unavailable'}</p>
        </div>
      </>}
    </dialog>
  </section>;
}
