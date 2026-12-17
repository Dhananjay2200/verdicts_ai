import React, { useState } from 'react';
import { Sparkles, Layers, ListPlus, LoaderCircle } from 'lucide-react';

export default function GeneratePage({ token, categories: discovered = [], onTriggerGenerate, onGenerate }) {
  const [brief, setBrief] = useState('');
  const [configured, setConfigured] = useState([]);
  const categories = configured.length ? configured : discovered;
  React.useEffect(() => {
    fetch('/api/v1/admin-ops/categories', { headers: { Authorization: 'Bearer ' + token } })
      .then(res => res.ok ? res.json() : []).then(rows => {
        setConfigured(rows.map(row => row.name));
        if (rows.length) setCategory(rows[0].name);
      }).catch(() => {});
  }, [token]);
  const [category, setCategory] = useState(categories[0] || 'Constitutional & Democratic Law');
  const [articleType,setArticleType] = useState("VERDICT_BRIEF");
  const [mode, setMode] = useState('buffer'); // 'publish' | 'buffer' | 'draft'
  const [bulkText, setBulkText] = useState('');
  const [running, setRunning] = useState('');
  const [progress, setProgress] = useState('');
  const lines = bulkText.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const [result, setResult] = useState('');
  const triggerFn = onTriggerGenerate || onGenerate;

  const handleSingle = async (e) => {
    e.preventDefault();
    if (!brief.trim() || running) return;
    setRunning('single');
    setResult('');
    try {
      const outcome = await triggerFn({ brief: brief.trim(), category, mode, articleType });
      setResult(outcome);
      setBrief('');
    } catch (err) {
      setResult(err?.message || 'Generation failed.');
    } finally {
      setRunning('');
    }
  };

  const handleBulk = async (e) => {
    e.preventDefault();
    if (!lines.length || lines.length > 50 || running) return;
    setRunning('bulk');
    setResult('');
    try {
      for (const [index, line] of lines.entries()) {
        setProgress(`Processing ${index + 1} of ${lines.length}`);
        await triggerFn({ brief: line, category, mode, articleType });
        setBulkText(lines.slice(index + 1).join("\n"));
      }
      setResult(`Processed ${lines.length} briefs from bulk list.`);
      setBulkText('');
    } catch (err) {
      setResult(err?.message || 'Bulk generation failed.');
    } finally {
      setRunning('');
    }
  };

  const field = "w-full min-w-0 h-11 px-3 rounded-lg text-sm";
  const action = "inline-flex items-center justify-center gap-2 px-5 h-10 text-sm rounded-lg font-semibold cursor-pointer disabled:cursor-not-allowed disabled:opacity-60";
  const options = categories.length ? categories : ['Constitutional & Democratic Law', 'Criminal Justice', 'Tech & Privacy'];

  return (
    <div className="space-y-5">
      <div>
        <h1>Generate article</h1>
        <p className="mt-1 text-sm text-[var(--vd-text-muted)]">Create a judgment analysis or legal news article from a short brief.</p>
      </div>

      <form onSubmit={handleSingle} className="vd-card p-4 sm:p-6 space-y-5">
        <h2 className="flex items-center gap-2">
          <Sparkles size={18} className="text-[var(--desk-accent)]" /> Single brief
        </h2>
        <input aria-label="Legal brief" className={field} required disabled={!!running}
          placeholder="e.g. Supreme Court bail guidelines under BNSS Section 482"
          value={brief} onChange={e => setBrief(e.target.value)} />
        <fieldset disabled={!!running} className="grid min-w-0 gap-4 lg:grid-cols-[1.4fr_1fr_1.1fr]">
          <label className="grid min-w-0 gap-2 text-xs font-semibold">
            Category
            <select className={field} value={category} onChange={e => setCategory(e.target.value)}>
              {options.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="grid min-w-0 gap-2 text-xs font-semibold">
            Article type
            <select className={field} value={articleType} onChange={e => setArticleType(e.target.value)}>
              <option value="VERDICT_BRIEF">Judgment analysis</option>
              <option value="LEGAL_NEWS">Legal news</option>
            </select>
          </label>
          <label className="grid min-w-0 gap-2 text-xs font-semibold">
            Publishing mode
            <select className={field} value={mode} onChange={e => setMode(e.target.value)}>
              <option value="publish">Publish if quality passes</option>
              <option value="buffer">Add to buffer</option>
              <option value="draft">Save as draft</option>
            </select>
          </label>
        </fieldset>
        <button type="submit" disabled={!!running} className={'desk-action ' + action}>
          {running === 'single' ? <><LoaderCircle size={16} className="animate-spin" /> Generating...</> :
            <><Sparkles size={16} /> Generate article</>}
        </button>
      </form>

      {result && <div role="status" className="vd-card p-4 text-sm font-semibold">{result}</div>}

      <form onSubmit={handleBulk} className="vd-card p-4 sm:p-6 space-y-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2"><Layers size={18} className="text-[var(--desk-accent)]" /> Bulk briefs</h2>
            <span className="text-xs tabular-nums text-[var(--vd-text-muted)]">{lines.length} / 50</span>
          </div>
          <p className="mt-2 text-sm text-[var(--vd-text-muted)]">Use the settings above for every brief. Keep this page open while they run.</p>
        </div>
        <textarea aria-label="Bulk briefs" rows={5} disabled={!!running} value={bulkText}
          onChange={e => setBulkText(e.target.value)} placeholder="Paste one legal topic or case per line"
          className="block w-full resize-y rounded-lg p-3 text-sm" />
        {lines.length > 50 && <p role="alert">Enter up to 50 briefs per batch.</p>}
        <button type="submit" disabled={!!running || lines.length > 50 || !lines.length}
          className={action + ' border border-[var(--divider)] hover:bg-[var(--input-bg)]'}>
          {running === 'bulk' ? <><LoaderCircle size={16} className="animate-spin" /> {progress}</> :
            <><ListPlus size={17} className="text-[var(--desk-accent)]" /> Generate batch</>}
        </button>
      </form>
    </div>
  );
}
