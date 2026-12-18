import React, { Suspense, lazy, useState, useEffect, useCallback, useRef } from 'react';
import AdminShell from '../admin/AdminShell';
import DashboardPage from '../admin/pages/DashboardPage';
import BrandLoader from '../components/BrandLoader';
const ArticlesPage = lazy(() => import('../admin/pages/ArticlesPage'));
const GeneratePage = lazy(() => import('../admin/pages/GeneratePage'));
const CategoriesPage = lazy(() => import('../admin/pages/CategoriesPage'));
const MediaPage = lazy(() => import('../admin/pages/MediaPage'));
const PipelinePage = lazy(() => import('../admin/pages/PipelinePage'));
const AnalyticsPage = lazy(() => import('../admin/pages/AnalyticsPage'));
const SourceRequestsPage = lazy(() => import('../admin/pages/SourceRequestsPage'));
const SettingsPage = lazy(() => import('../admin/pages/SettingsPage'));
const UsersPage = lazy(() => import('../admin/pages/UsersPage'));
import {
  buildApiUrl,
  fetchArticles,
  fetchPublishingStats,
  getAdminComments,
  setCommentVisibility,
  deleteAdminComment,
  notifyCatalogUpdated,
} from '../services/api';

async function adminFetch(path, { method = 'GET', token = null, body = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(buildApiUrl(path), {
    method,
    credentials: 'include',
    cache: 'no-store',
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.detail || data.message || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export default function AdminPortal({
  adminSession,
  onLockAdmin,
  onAuthExpired,
  onExitToUserPortal,
  onSelectArticle,
}) {
  const token = adminSession?.access_token || adminSession?.token || null;

  const [activeNav, setActiveNav] = useState('dashboard');
  const [articlesTab, setArticlesTab] = useState('published');
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('vd_admin_theme') === 'light' ? 'light' : 'dark'; }
    catch { return 'dark'; }
  });

  const [connectionError, setConnectionError] = useState('');
  const [articles, setArticles] = useState([]);
  const [totalArticlesCount, setTotalArticlesCount] = useState(0);
  const [stats, setStats] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [automationStatus, setAutomationStatus] = useState(null);

  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [togglingAutomation, setTogglingAutomation] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const onAuthExpiredRef = useRef(onAuthExpired);
  useEffect(() => {
    onAuthExpiredRef.current = onAuthExpired;
  }, [onAuthExpired]);

  const showToast = useCallback((message, tone = 'info') => {
    setToast({ message, tone });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3600);
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('vd_admin_theme', next);
      } catch {}
      return next;
    });
  }, []);

  const catalogLoaded = useRef(false);
  const pageRevision = useRef(0);
  const fetchInitialArticlesFast = useCallback(async () => {
    const result = await fetchArticles({ status: 'ALL', limit: 120, offset: 0, bypassCache: true });
    if (!Array.isArray(result.articles)) throw new Error('Invalid article list');
    return { items: result.articles, total: Number(result.total ?? result.articles.length) };
  }, []);

  const fetchRemainingArticlesBackground = useCallback(async (startOffset, total) => {
    if (startOffset >= total) return;
    const revision = ++pageRevision.current;
    const chunkSize = 500;
    let offset = startOffset;
    const extra = [];
    while (offset < Math.min(total, 10000)) {
      const res = await fetchArticles({ status: 'ALL', limit: chunkSize, offset, bypassCache: true });
      const batch = res?.articles || [];
      if (!batch.length) break;
      extra.push(...batch);
      if (batch.length < chunkSize) break;
      offset += chunkSize;
    }
    if (revision === pageRevision.current && extra.length) {
      setArticles((prev) => {
        const byId = new Map(prev.map((a) => [a.id, a]));
        for (const item of extra) {
          if (item?.id != null) byId.set(item.id, item);
        }
        return Array.from(byId.values());
      });
    }
  }, []);

  const [tracker, setTracker] = useState(null);
  const [pinnedId, setPinnedId] = useState(null);

  useEffect(() => {
    if (!token) return;
    adminFetch('/api/v1/publishing/articles/pinned', { token })
      .then((res) => setPinnedId(res?.id ?? null))
      .catch(() => {});
  }, [token]);
  const [trackerError, setTrackerError] = useState('');
  const trackerRequest = useRef(0);
  const refreshTracker = useCallback(async () => {
    const request = ++trackerRequest.current;
    try {
      const data = await adminFetch('/api/v1/admin-ops/categories?summary=true', { token });
      if (request !== trackerRequest.current) return;
      // Support the previous API while the backend is restarting.
      if (Array.isArray(data)) {
        const sum = key => data.reduce((n,row) => n + Number(row[key] || 0), 0);
        setTracker({ rows: data, publishedToday: sum('today'), dailyTarget: sum('target') });
      } else {
        setTracker(data);
      }
      setTrackerError('');
    } catch (error) {
      if (error.status === 401) return onAuthExpiredRef.current?.();
      if (request === trackerRequest.current) setTrackerError('Publishing counts unavailable. Refresh to retry.');
    }
  }, [token]);

  const loadAll = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      else setIsRefreshing(true);
      try {
        const [fastArts, statsRes, autoRes] = await Promise.allSettled([
          fetchInitialArticlesFast(),
          fetchPublishingStats({ bypassCache: true }),
          adminFetch('/api/v1/automation/status', { token }),
          refreshTracker(),
        ]);

        const failures = [fastArts, statsRes, autoRes]
          .map((result, i) => result.status === 'rejected' ? ['articles', 'statistics', 'automation'][i] : null)
          .filter(Boolean);
        setConnectionError(failures.length ? 'Could not refresh ' + failures.join(', ') + '. Retrying automatically.' : '');
        if (fastArts.status === 'rejected' && fastArts.reason?.status === 401) {
          onAuthExpiredRef.current?.();
          return;
        }
        if (fastArts.status === 'fulfilled') {
          const { items, total } = fastArts.value;
          const catalogWasLoaded = catalogLoaded.current;
          setTotalArticlesCount(total);
          setArticles(prev => {
            if (!silent || !catalogWasLoaded || total <= items.length) return items;
            const ids = new Set(items.map(article => article.id));
            return [...items, ...prev.filter(article => !ids.has(article.id))].slice(0, total);
          });
          if (items.length && total > items.length && (!silent || !catalogLoaded.current)) {
            catalogLoaded.current = true;
            fetchRemainingArticlesBackground(items.length, total).catch(error => {
              catalogLoaded.current = false;
              if (error.status === 401) onAuthExpiredRef.current?.();
              else setConnectionError('Could not load older articles. Retrying automatically.');
            });
          }
        }
        if (statsRes.status === 'fulfilled' && statsRes.value?.stats) setStats(statsRes.value.stats);
        if (autoRes.status === 'fulfilled') setAutomationStatus(autoRes.value);
        else if (autoRes.reason?.status === 401) {
          onAuthExpiredRef.current?.();
        }
      } catch (err) {
        if (err?.status === 401) onAuthExpiredRef.current?.();
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [fetchInitialArticlesFast, fetchRemainingArticlesBackground, token, refreshTracker]
  );

  const loadComments = useCallback(async () => {
    setCommentsLoading(true);
    try {
      const data = await getAdminComments(token);
      setComments(Array.isArray(data) ? data : data?.comments || []);
    } catch (err) {
      if (err?.status === 401) onAuthExpiredRef.current?.();
    } finally {
      setCommentsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    catalogLoaded.current = false;
    loadAll();
    loadComments();
    return () => { pageRevision.current++; trackerRequest.current++; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Live refresh in Admin Panel every 25s when tab is visible
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadAll({ silent: true });
      }
    }, 25000);
    return () => clearInterval(id);
  }, [loadAll]);

  const handleToggleStatus = async (articleId, nextStatus) => {
    try {
      await adminFetch('/api/v1/publishing/update-status', {
        method: 'POST',
        token,
        body: { article_id: articleId, status: nextStatus },
      });
      setArticles((prev) => prev.map((a) => (a.id === articleId ? { ...a, status: nextStatus } : a)));
      refreshTracker();
      notifyCatalogUpdated('status_change');
      showToast(`Ruling updated to ${nextStatus}`);
    } catch (err) {
      if (err?.status === 401) onAuthExpired?.();
      else showToast(err.message || 'Status update failed', 'error');
    }
  };

  const replaceImage = async id => {
    const changes = await adminFetch('/api/v1/publishing/articles/' + id + '/image', {method:'POST', token});
    setArticles(rows => rows.map(row => row.id === id ? {...row, ...changes} : row));
    notifyCatalogUpdated('image');
  };

  const handleDeleteArticle = async (articleId) => {
    try {
      await adminFetch(`/api/v1/publishing/articles/${articleId}`, {
        method: 'DELETE',
        token,
      });
      pageRevision.current++;
      catalogLoaded.current = false;
      setArticles((prev) => prev.filter((a) => a.id !== articleId));
      refreshTracker();
      setTotalArticlesCount(count => Math.max(0, count - 1));
      notifyCatalogUpdated('delete');
      showToast('Ruling removed.');
    } catch (err) {
      if (err?.status === 401) onAuthExpired?.();
      else showToast(err.message || 'Delete failed', 'error');
    }
  };

  const handleToggleComment = async (commentId, isHidden) => {
    try {
      await setCommentVisibility(commentId, isHidden, token);
      setComments((prev) => prev.map((c) => (c.id === commentId ? { ...c, is_hidden: isHidden } : c)));
      showToast(isHidden ? 'Comment hidden.' : 'Comment visible.');
    } catch (err) {
      if (err?.status === 401) onAuthExpired?.();
      else showToast('Failed to update comment', 'error');
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      await deleteAdminComment(commentId, token);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      showToast('Comment deleted.');
    } catch (err) {
      if (err?.status === 401) onAuthExpired?.();
      else showToast('Failed to delete comment', 'error');
    }
  };

  const handleBatchPublish = async (articleIds) => {
    if (!Array.isArray(articleIds) || articleIds.length === 0) return;
    try {
      await Promise.all(
        articleIds.map((id) =>
          adminFetch('/api/v1/publishing/update-status', {
            method: 'POST',
            token,
            body: { article_id: id, status: 'PUBLISHED' },
          })
        )
      );
      const idSet = new Set(articleIds);
      setArticles((prev) => prev.map((a) => (idSet.has(a.id) ? { ...a, status: 'PUBLISHED' } : a)));
      refreshTracker();
      notifyCatalogUpdated('batch_publish');
      showToast(`Published ${articleIds.length} ruling(s).`);
    } catch (err) {
      if (err?.status === 401) onAuthExpired?.();
      else showToast(err.message || 'Batch publish failed', 'error');
    }
  };

  const handleGenerate = async ({ brief, category, mode, articleType, onProgress }) => {
    setGenerating(true);
    try {
      onProgress?.(0, 'Dispatching brief to legal research pipeline...');
      const job = await adminFetch('/api/v1/workflow/jobs', {
        method:'POST', token, body:{name:brief,category,mode,article_type:articleType}
      });
      for (let i=0; i<300; i++) {
        await new Promise(resolve => setTimeout(resolve, 3000));
        const result = await adminFetch('/api/v1/workflow/jobs/' + job.id,{token});
        if (result.status === 'RUNNING') continue;
        if (!result.article_id) throw new Error(result.status || 'Generation failed');
        await loadAll({silent:true});
        notifyCatalogUpdated('generate');
        return result.status === 'SUCCESS' ? 'Published' : result.status;
      }
      throw new Error('Job still pending. Check Articles before retrying.');
    } catch (err) {
      if (err?.status === 401) onAuthExpired?.();
      else showToast(err.message || 'Generation failed', 'error');
      throw err;
    } finally {
      setGenerating(false);
    }
  };

  const handleStartAutomation = async () => {
    setTogglingAutomation(true);
    try {
      await adminFetch('/api/v1/automation/start', {
        method: 'POST',
        token,
        body: { interval_seconds: automationStatus?.interval_seconds ?? 300, daily_target: automationStatus?.daily_target ?? 200 },
      });
      showToast('Automation pipeline resumed.');
      await loadAll({ silent: true });
    } catch (err) {
      if (err?.status === 401) onAuthExpired?.();
      else showToast(err.message || 'Could not start automation', 'error');
    } finally {
      setTogglingAutomation(false);
    }
  };

  const handleStopAutomation = async () => {
    setTogglingAutomation(true);
    try {
      await adminFetch('/api/v1/automation/stop', { method: 'POST', token });
      showToast('Automation pipeline paused.');
      await loadAll({ silent: true });
    } catch (err) {
      if (err?.status === 401) onAuthExpired?.();
      else showToast(err.message || 'Could not stop automation', 'error');
    } finally {
      setTogglingAutomation(false);
    }
  };

  const handleRunWorkflow = async () => {
    setTogglingAutomation(true);
    try {
      await adminFetch('/api/v1/automation/trigger-single', {
        method: 'POST',
        token,
      });
      showToast('Manual workflow cycle triggered.');
      await loadAll({ silent: true });
    } catch (err) {
      if (err?.status === 401) onAuthExpired?.();
      else showToast(err.message || 'Workflow trigger failed', 'error');
    } finally {
      setTogglingAutomation(false);
    }
  };

  const handleNavigate = (navId, subTab = null) => {
    setActiveNav(navId);
    if (navId === 'articles' && subTab) setArticlesTab(subTab);
  };

  const publishedToday = tracker?.publishedToday ?? null;
  const dailyTarget = tracker?.dailyTarget ?? automationStatus?.daily_target ?? 200;

  return (
    <AdminShell
      activeTab={activeNav}
      onSelectTab={(tabId) => handleNavigate(tabId)}
      adminTheme={theme}
      onToggleTheme={handleToggleTheme}
      onLogout={onLockAdmin}
      onExitToPublic={onExitToUserPortal}
      publishedToday={publishedToday}
      dailyTarget={dailyTarget}
      username={adminSession?.username}
      articles={articles}
      onSelectArticle={onSelectArticle}
    >
      {toast && (
        <div
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg text-xs font-semibold shadow-lg border"
          style={{
            background: toast.tone === 'error' ? '#7A1F2B' : '#14213D',
            color: '#FBF8F1',
            borderColor: '#C9A227',
          }}
        >
          {toast.message}
        </div>
      )}

      {connectionError && <p className="vd-card p-3 text-sm" role="alert">{connectionError}</p>}
      {trackerError && <p role="alert">{trackerError}</p>}
      {loading ? (
        <BrandLoader label="Loading Verdicts editorial desk..." />
      ) : (
        <Suspense fallback={<BrandLoader label="Loading section..." />}>
          {activeNav === 'dashboard' && (
            <DashboardPage publishedToday={publishedToday} dailyTarget={dailyTarget}
              stats={stats}
              articles={articles}
              totalArticlesCount={totalArticlesCount}
              automationStatus={automationStatus}
              token={token}
              onNavigate={handleNavigate}
            />
          )}

          {activeNav === 'articles' && (
            <ArticlesPage
              articles={articles}
              categories={[...new Set(articles.map(a => a.category).filter(Boolean))].sort()}
              comments={comments}
              pinnedId={pinnedId}
              onPreviewArticle={onSelectArticle}
              onPublishArticle={(artOrId) => handleToggleStatus(typeof artOrId === 'object' ? artOrId.id : artOrId, 'PUBLISHED')}
              onPin={async id => {
                try {
                  const {pinned} = await adminFetch('/api/v1/publishing/articles/' + id + '/pin', {method:'POST', token});
                  setPinnedId(pinned ? id : null);
                  notifyCatalogUpdated('hero');
                  showToast(pinned ? 'Pinned to homepage.' : 'Homepage pin removed.');
                } catch (err) { showToast(err.message, 'error'); }
              }}
              onReplaceImage={replaceImage}
              onBatchPublish={handleBatchPublish}
              onToggleStatus={handleToggleStatus}
              onDeleteArticle={handleDeleteArticle}
              onToggleCommentVisibility={handleToggleComment}
              onDeleteComment={handleDeleteComment}
              onRefresh={() => {
                catalogLoaded.current = false;
                loadAll({ silent: true });
                loadComments();
              }}
            />
          )}

          {activeNav === 'generate' && (
            <GeneratePage categories={tracker?.rows.map(row => row.name) ?? []}
              onTriggerGenerate={handleGenerate}
              onGenerate={handleGenerate}
              generating={generating}
              onShowToast={showToast}
            />
          )}

          {activeNav === 'categories' && (
            <CategoriesPage tracker={tracker} refreshTracker={refreshTracker} token={token} articles={articles} onShowToast={showToast} />
          )}

          {activeNav === 'media' && (
            <MediaPage token={token} onReplace={replaceImage} />
          )}

          {activeNav === 'pipeline' && (
            <PipelinePage token={token} publishedToday={publishedToday} dailyTarget={dailyTarget}
              stats={stats}
              articles={articles}
              automationStatus={automationStatus}
              toggling={togglingAutomation}
              onToggleAutopilot={automationStatus?.is_running ? handleStopAutomation : handleStartAutomation}
              onTriggerSingle={handleRunWorkflow}
              onShowToast={showToast}
            />
          )}

          {activeNav === 'analytics' && (
            <AnalyticsPage token={token} />
          )}

          {activeNav === 'sources' && (
            <SourceRequestsPage token={token} articles={articles} onShowToast={showToast} />
          )}

          {activeNav === 'settings' && (
            <SettingsPage token={token} onShowToast={showToast} onAuthExpired={onLockAdmin} />
          )}

          {activeNav === 'users' && (
            <UsersPage token={token} onShowToast={showToast} />
          )}
        </Suspense>
      )}
    </AdminShell>
  );
}
