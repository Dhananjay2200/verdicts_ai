import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import BrandLoader from '../../components/BrandLoader';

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
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState('');
  const triggerFn = onTriggerGenerate || onGenerate;

  const handleSingle = async (e) => {
    e.preventDefault();
    if (!brief.trim() || running) return;
    setRunning(true);
    setResult('');
    try {
      const outcome = await triggerFn({ brief: brief.trim(), category, mode, articleType });
      setResult(outcome);
      setBrief('');
    } catch (err) {
      setResult(err?.message || 'Generation failed.');
    } finally {
      setRunning(false);
    }
  };

  const handleBulk = async (e) => {
    e.preventDefault();
    const lines = bulkText.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 50);
    if (lines.length === 0 || running) return;
    setRunning(true);
    setResult('');
    try {
      for (const line of lines) {
        await triggerFn?.({ brief: line, category, mode, articleType });
      }
      setResult(`Processed ${lines.length} briefs from bulk list.`);
      setBulkText('');
    } catch (err) {
      setResult(err?.message || 'Bulk generation failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="pb-2 border-b-2 border-[#C9A227]">
        <span className="vd-label-sc block">AI Engine</span>
        <h1 className="font-editorial text-2xl font-bold">Generate Ruling or Explainer</h1>
      </div>

      {running && (
        <div className="vd-card p-6 flex items-center justify-center">
          <BrandLoader label="Running research → write → quality gate → image…" />
        </div>
      )}

      {result && (
        <div role="status" className="rounded-[8px] border border-[#C9A227] bg-[#C9A227]/12 px-4 py-3 text-xs font-semibold">
          {result}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleSingle} className="vd-card p-5 space-y-4">
          <h2 className="font-editorial text-lg font-bold">Write an article from one line</h2>
          <div className="space-y-1">
            <label className="text-xs font-semibold">One-line legal brief</label>
            <input
              type="text"
              required
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              placeholder="e.g. Supreme Court bail guidelines under BNSS Section 482"
              className="h-10 w-full rounded-[8px] border border-[var(--divider)] bg-[var(--input-bg)] px-3 text-xs outline-none focus:border-[#C9A227]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="font-semibold">Category</span>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-10 w-full rounded-[8px] border border-[var(--divider)] bg-[var(--input-bg)] px-3">
                {(categories.length ? categories : ['Constitutional & Democratic Law', 'Criminal Justice', 'Tech & Privacy']).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold">Mode</span>
              <select aria-label="Article type" value={articleType} onChange={e=>setArticleType(e.target.value)} className="w-full bg-[var(--input-bg)] h-10">
                <option value="VERDICT_BRIEF">Judgment analysis</option>
                <option value="LEGAL_NEWS">Legal news</option>
              </select>
              <select value={mode} onChange={(e) => setMode(e.target.value)} className="h-10 w-full rounded-[8px] border border-[var(--divider)] bg-[var(--input-bg)] px-3">
                <option value="publish">Publish if quality passes</option>
                <option value="buffer">Add to buffer</option>
                <option value="draft">Save as draft</option>
              </select>
            </label>
          </div>
          <button type="submit" disabled={running} className="desk-action h-10 rounded-[8px] bg-[#14213D] text-[#C9A227] px-5 text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50">
            <Sparkles className="w-4 h-4" /> Generate Article
          </button>
        </form>

        <form onSubmit={handleBulk} className="vd-card p-5 space-y-4">
          <h2 className="font-editorial text-lg font-bold">Bulk Brief (up to 50 lines)</h2>
          <textarea
            rows={6}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder="Paste one topic or case brief per line (max 50)…"
            className="w-full rounded-[8px] border border-[var(--divider)] bg-[var(--input-bg)] p-3 text-xs outline-none focus:border-[#C9A227]"
          />
          <button type="submit" disabled={running} className="h-10 rounded-[8px] border border-[#C9A227] bg-[#C9A227]/15 text-[var(--text-primary)] px-5 text-xs font-bold cursor-pointer disabled:opacity-50">
            Queue Bulk Briefs
          </button>
        </form>
      </div>
    </div>
  );
}
