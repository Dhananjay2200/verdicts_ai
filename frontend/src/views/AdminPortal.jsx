import React, { useState, useEffect, useCallback, useRef } from 'react';
import AdminShell from '../admin/AdminShell';
import DashboardPage from '../admin/pages/DashboardPage';
import ArticlesPage from '../admin/pages/ArticlesPage';
import GeneratePage from '../admin/pages/GeneratePage';
import CategoriesPage from '../admin/pages/CategoriesPage';
import MediaPage from '../admin/pages/MediaPage';
import PipelinePage from '../admin/pages/PipelinePage';
import AnalyticsPage from '../admin/pages/AnalyticsPage';
import SourceRequestsPage from '../admin/pages/SourceRequestsPage';
import SettingsPage from '../admin/pages/SettingsPage';
import UsersPage from '../admin/pages/UsersPage';
import BrandLoader from '../components/BrandLoader';
import {
  buildApiUrl,
  fetchArticles,
  fetchPublishingStats,
  fetchTopics,
  getAdminComments,
  setCommentVisibility,
  deleteAdminComment,
  getTrafficAnalytics,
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
    try {
      return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [articles, setArticles] = useState([]);
  const [stats, setStats] = useState(null);
  const [topics, setTopics] = useState([]);
  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [trafficData, setTrafficData] = useState(null);
  const [trafficDays, setTrafficDays] = useState(30);
  const [trafficLoading, setTrafficLoading] = useState(false);
  const [automationStatus, setAutomationStatus] = useState(null);

  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const showToast = useCallback((message, tone = 'info') => {
    setToast({ message, tone });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3600);
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try {
        localStorage.setItem('verdicts_theme', next);
      } catch {}
      return next;
    });
  }, []);

  const fetchAllArticlesChunked = useCallback(async () => {
    const chunkSize = 500;
    let offset = 0;
    const combined = [];
    // Fetch across all statuses without a 1000-record cap
    while (offset < 10000) {
      const res = await fetchArticles({
        status: 'ALL',
        limit: chunkSize,
        offset,
        bypassCache: true,
      });
      const batch = res?.articles || [];
      combined.push(...batch);
      if (batch.length < chunkSize || combined.length >= (res?.total || 0)) break;
      offset += chunkSize;
    }

    // Explicitly also fetch IN_REVIEW (Held) items in case ALL cache was warm
    try {
      const heldRes = await fetchArticles({
        status: 'IN_REVIEW',
        limit: chunkSize,
        offset: 0,
        bypassCache: true,
      });
      const heldBatch = heldRes?.articles || [];
      const byId = new Map(combined.map((a) => [a.id, a]));
      for (const item of heldBatch) {
        if (item?.id != null) byId.set(item.id, item);
      }
      return Array.from(byId.values());
    } catch {
      return combined;
    }
  }, []);

  const loadAll = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      else setIsRefreshing(true);
      try {
        const [allArts, statsRes, topicsRes, autoRes] = await Promise.allSettled([
          fetchAllArticlesChunked(),
          fetchPublishingStats({ bypassCache: true }),
          fetchTopics({ limit: 100 }),
          adminFetch('/api/v1/automation/status', { token }),
        ]);

        if (allArts.status === 'fulfilled') setArticles(allArts.value);
        if (statsRes.status === 'fulfilled' && statsRes.value?.stats) setStats(statsRes.value.stats);
        if (topicsRes.status === 'fulfilled') setTopics(topicsRes.value?.topics || topicsRes.value || []);
        if (autoRes.status === 'fulfilled') setAutomationStatus(autoRes.value);
        else if (autoRes.reason?.status === 401) {
          onAuthExpired?.();
        }
      } catch (err) {
        if (err?.status === 401) onAuthExpired?.();
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [fetchAllArticlesChunked, token, onAuthExpired]
  );

  const loadComments = useCallback(async () => {
    setCommentsLoading(true);
    try {
      const data = await getAdminComments(token);
      setComments(Array.isArray(data) ? data : data?.comments || []);
    } catch (err) {
      if (err?.status === 401) onAuthExpired?.();
    } finally {
      setCommentsLoading(false);
    }
  }, [token, onAuthExpired]);

  const loadTraffic = useCallback(
    async (days = trafficDays) => {
      setTrafficLoading(true);
      try {
        const data = await getTrafficAnalytics(days, 100, token);
        setTrafficData(data);
      } catch (err) {
        if (err?.status === 401) onAuthExpired?.();
      } finally {
        setTrafficLoading(false);
      }
    },
    [trafficDays, token, onAuthExpired]
  );

  useEffect(() => {
    loadAll();
    loadComments();
    loadTraffic(30);
  }, [loadAll, loadComments, loadTraffic]);

  const handleToggleStatus = async (articleId, nextStatus) => {
    try {
      await adminFetch(`/api/v1/articles/${articleId}/status`, {
        method: 'PATCH',
        token,
        body: { status: nextStatus },
      });
      setArticles((prev) => prev.map((a) => (a.id === articleId ? { ...a, status: nextStatus } : a)));
      notifyCatalogUpdated('status_change');
      showToast(`Ruling updated to ${nextStatus}`);
    } catch (err) {
      if (err?.status === 401) onAuthExpired?.();
      else showToast(err.message || 'Status update failed', 'error');
    }
  };

  const handleDeleteArticle = async (articleId) => {
    try {
      await adminFetch(`/api/v1/articles/${articleId}`, {
        method: 'DELETE',
        token,
      });
      setArticles((prev) => prev.filter((a) => a.id !== articleId));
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

  const handleGenerate = async ({ brief, category, mode, onProgress }) => {
    setGenerating(true);
    try {
      onProgress?.(0, 'Dispatching brief to legal research pipeline...');
      await adminFetch('/api/v1/workflows/trigger', {
        method: 'POST',
        token,
        body: {
          topic_override: brief,
          category,
          mode,
          count: 1,
        },
      });
      onProgress?.(2, 'Ruling drafted & scored. Refreshing catalog...');
      await loadAll({ silent: true });
      notifyCatalogUpdated('generate');
      showToast('New ruling generated and queued.');
    } catch (err) {
      if (err?.status === 401) onAuthExpired?.();
      else showToast(err.message || 'Generation failed', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleStartAutomation = async () => {
    try {
      await adminFetch('/api/v1/automation/start', { method: 'POST', token });
      showToast('Automation pipeline resumed.');
      loadAll({ silent: true });
    } catch (err) {
      if (err?.status === 401) onAuthExpired?.();
      else showToast(err.message || 'Could not start automation', 'error');
    }
  };

  const handleStopAutomation = async () => {
    try {
      await adminFetch('/api/v1/automation/stop', { method: 'POST', token });
      showToast('Automation pipeline paused.');
      loadAll({ silent: true });
    } catch (err) {
      if (err?.status === 401) onAuthExpired?.();
      else showToast(err.message || 'Could not stop automation', 'error');
    }
  };

  const handleRunWorkflow = async () => {
    try {
      await adminFetch('/api/v1/workflows/trigger', {
        method: 'POST',
        token,
        body: { count: 1 },
      });
      showToast('Manual workflow cycle triggered.');
      loadAll({ silent: true });
    } catch (err) {
      if (err?.status === 401) onAuthExpired?.();
      else showToast(err.message || 'Workflow trigger failed', 'error');
    }
  };

  const handleNavigate = (navId, subTab = null) => {
    setActiveNav(navId);
    if (navId === 'articles' && subTab) setArticlesTab(subTab);
  };

  const publishedToday = React.useMemo(() => {
    const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    return articles.filter((a) => {
      if (a.status !== 'PUBLISHED' || !a.published_at) return false;
      const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(a.published_at));
      return d === todayStr;
    }).length;
  }, [articles]);

  return (
    <AdminShell
      activeTab={activeNav}
      onSelectTab={(tabId) => handleNavigate(tabId)}
      adminTheme={theme}
      onToggleTheme={handleToggleTheme}
      onLogout={onLockAdmin}
      onExitToPublic={onExitToUserPortal}
      publishedToday={publishedToday || stats?.daily_published || 0}
      dailyTarget={stats?.daily_limit || 200}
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

      {loading ? (
        <BrandLoader label="Loading Verdicts editorial desk..." />
      ) : (
        <>
          {activeNav === 'dashboard' && (
            <DashboardPage
              stats={stats}
              articles={articles}
              trafficData={trafficData}
              onNavigate={handleNavigate}
            />
          )}

          {activeNav === 'articles' && (
            <ArticlesPage
              articles={articles}
              comments={comments}
              onPreviewArticle={onSelectArticle}
              onPublishArticle={(art) => handleToggleStatus(art.id, 'PUBLISHED')}
              onToggleStatus={handleToggleStatus}
              onDeleteArticle={handleDeleteArticle}
              onToggleCommentVisibility={handleToggleComment}
              onDeleteComment={handleDeleteComment}
              onRefresh={() => {
                loadAll({ silent: true });
                loadComments();
              }}
            />
          )}

          {activeNav === 'generate' && (
            <GeneratePage
              onGenerate={handleGenerate}
              generating={generating}
              onShowToast={showToast}
            />
          )}

          {activeNav === 'categories' && (
            <CategoriesPage articles={articles} onShowToast={showToast} />
          )}

          {activeNav === 'media' && (
            <MediaPage articles={articles} onShowToast={showToast} />
          )}

          {activeNav === 'pipeline' && (
            <PipelinePage
              stats={stats}
              topics={topics}
              articles={articles}
              automationStatus={automationStatus}
              onStartAutomation={handleStartAutomation}
              onStopAutomation={handleStopAutomation}
              onRunWorkflow={handleRunWorkflow}
              onShowToast={showToast}
            />
          )}

          {activeNav === 'analytics' && (
            <AnalyticsPage
              trafficData={trafficData}
              trafficLoading={trafficLoading}
              days={trafficDays}
              onDaysChange={(d) => {
                setTrafficDays(d);
                loadTraffic(d);
              }}
              articles={articles}
              onRefresh={() => loadTraffic(trafficDays)}
            />
          )}

          {(activeNav === 'sources' || activeNav === 'source_requests') && (
            <SourceRequestsPage onShowToast={showToast} />
          )}

          {activeNav === 'settings' && (
            <SettingsPage onShowToast={showToast} />
          )}

          {activeNav === 'users' && (
            <UsersPage onShowToast={showToast} />
          )}
        </>
      )}
    </AdminShell>
  );
}
