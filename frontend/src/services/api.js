/**
 * Verdicts — Backend API Service
 * Maps cleanly to the FastAPI backend endpoints under /api/v1.
 */

const rawApiUrl =
  import.meta.env.VITE_API_URL ??
  import.meta.env.VITE_BASE_URL ??
  import.meta.env.VITE_API_BASE_URL ??
  'https://verdicts.in';
export const API_BASE_URL = window.location.hostname === 'admin.verdicts.in' ? '' : String(rawApiUrl)
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api$/i, '');

export function buildApiUrl(path) {
  const cleanPath = `/${String(path || '').replace(/^\/+/, '')}`;
  return `${API_BASE_URL}${cleanPath}`;
}

export class ApiError extends Error {
  constructor(message, status = 0, isNetworkError = false, retryAfter = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isNetworkError = isNetworkError;
    this.retryAfter = retryAfter;
  }
}

async function requestJson(path, options = {}) {
  const url = buildApiUrl(path);
  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        'Accept': 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
    });
  } catch (err) {
    throw new ApiError(
      `Unable to reach the Verdicts backend at ${API_BASE_URL || window.location.origin}.`,
      0,
      true
    );
  }

  if (response.status === 304) {
    return {
      __notModified: true,
      etag: response.headers.get('etag') || options.knownEtag || null,
    };
  }

  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`;
    try {
      const errBody = await response.json();
      if (errBody?.detail) detail = errBody.detail;
    } catch {
      // Ignore non-JSON error body
    }
    const retryAfter = Number(response.headers.get('Retry-After')) || 0;
    throw new ApiError(detail, response.status, false, retryAfter);
  }

  const data = await response.json();
  return {
    data,
    etag: response.headers.get('etag') || null,
  };
}

/**
 * Formats an article date consistently using decision_date or published_at fallback.
 */
export function formatVerdictDate(article) {
  if (!article) return 'Date unavailable';
  if (article.decision_date && article.decision_date.trim()) {
    return article.decision_date.trim();
  }
  if (article.published_at) {
    const parsed = new Date(article.published_at);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
  }
  return 'Archive Record';
}

/**
 * Normalizes backend article payloads with safe fallbacks for optional legal metadata.
 */
export function normalizeArticle(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const sourceUrl =
    raw.source_url ||
    raw.official_url ||
    raw.official_document_url ||
    raw.document_url ||
    raw.source_link ||
    raw.url ||
    null;

  return {
    ...raw,
    id: raw.id,
    title: raw.title || raw.case_name || 'Untitled Judicial Record',
    case_name: raw.case_name || raw.title || 'Untitled Judicial Record',
    slug: raw.slug || String(raw.id || ''),
    court: raw.court || raw.court_name || 'Court not specified',
    jurisdiction: raw.jurisdiction || 'International',
    country: raw.country || raw.jurisdiction || 'Global',
    region: raw.region || raw.jurisdiction || 'Apex Jurisdiction',
    category: raw.category || 'Constitutional & Democratic Law',
    citation: raw.citation || raw.case_citation || 'Citation not supplied',
    decision_date: formatVerdictDate(raw),
    bench: raw.bench || 'Bench not specified',
    vote_split: raw.vote_split || null,
    key_holding: raw.key_holding || '',
    summary: raw.summary || raw.meta_description || raw.key_holding || '',
    content: raw.content || raw.summary || '',
    article_type: raw.article_type || 'VERDICT_BRIEF',
    status: raw.status || 'PUBLISHED',
    is_landmark: Boolean(raw.is_landmark ?? raw.article_type === 'VERDICT_BRIEF'),
    primary_image_url: raw.primary_image_url || null,
    image_caption: raw.image_caption || '',
    image_attribution: raw.image_attribution || '',
    source_url: sourceUrl,
    tags_list: typeof raw.tags === 'string'
      ? raw.tags.split(',').map((t) => t.trim()).filter(Boolean)
      : Array.isArray(raw.tags)
        ? raw.tags
        : [],
  };
}

/**
 * Fetch published or filtered articles from GET /api/v1/articles.
 * Supports HTTP ETag short-circuiting (304 Not Modified) for live polling.
 */
export async function fetchArticles({
  category,
  jurisdiction,
  articleType,
  year,
  search,
  status = 'PUBLISHED',
  limit = 50,
  offset = 0,
  knownEtag = null,
  bypassCache = false,
} = {}) {
  const params = new URLSearchParams();
  if (category && category !== 'All Categories') params.set('category', category);
  if (jurisdiction && jurisdiction !== 'All Jurisdictions') params.set('jurisdiction', jurisdiction);
  if (articleType && articleType !== 'ALL') params.set('article_type', articleType);
  if (year && year !== 'All Years') params.set('year', year);
  if (search && search.trim()) params.set('search', search.trim());
  if (status) params.set('status', status);
  params.set('limit', String(Math.min(limit, 1000)));
  params.set('offset', String(Math.max(offset, 0)));

  const headers = knownEtag ? { 'If-None-Match': knownEtag } : {};
  if (status && status !== 'PUBLISHED') {
    const session = getStoredAdminSession();
    const bearer = session?.access_token || session?.token;
    if (bearer) headers.Authorization = 'Bearer ' + bearer;
  }
  const res = await requestJson(`/api/v1/articles?${params.toString()}`, {
    headers,
    knownEtag,
    ...(bypassCache ? { cache: 'no-store' } : {}),
  });

  if (res.__notModified) {
    return { unchanged: true, etag: res.etag };
  }

  const data = res.data;
  return {
    unchanged: false,
    etag: res.etag,
    total: data.total ?? (data.articles ? data.articles.length : 0),
    limit: data.limit ?? limit,
    offset: data.offset ?? offset,
    articles: (data.articles || []).map(normalizeArticle).filter(Boolean),
  };
}

/**
 * Fetch single article and quality audits by slug from GET /api/v1/articles/slug/{slug}.
 */
export async function fetchArticleBySlug(slug) {
  const res = await requestJson(`/api/v1/articles/slug/${encodeURIComponent(slug)}`);
  const data = res.data;
  const article = normalizeArticle(data.article || data);
  return {
    article,
    audits: data.audits || [],
  };
}

/**
 * Fetch single article by primary key ID from GET /api/v1/articles/id/{id}.
 */
export async function fetchArticleById(articleId) {
  const res = await requestJson(`/api/v1/articles/id/${articleId}`);
  return normalizeArticle(res.data);
}

/**
 * Fetch topics, jurisdictions, and categories from GET /api/v1/topics.
 */
export async function fetchTopics({ jurisdiction, category, articleType, limit = 50 } = {}) {
  const params = new URLSearchParams();
  if (jurisdiction) params.set('jurisdiction', jurisdiction);
  if (category) params.set('category', category);
  if (articleType) params.set('article_type', articleType);
  params.set('limit', String(limit));

  const res = await requestJson(`/api/v1/topics?${params.toString()}`);
  return res.data;
}

/**
 * Fetch live latest court rulings & legal news from GET /api/v1/topics/latest-news.
 */
export async function fetchLatestLegalNews({
  jurisdiction,
  category,
  query,
  days = 7,
  limit = 8,
} = {}) {
  const params = new URLSearchParams();
  if (jurisdiction && jurisdiction !== 'All Jurisdictions') params.set('jurisdiction', jurisdiction);
  if (category && category !== 'All Categories') params.set('category', category);
  if (query && query.trim()) params.set('query', query.trim());
  params.set('days', String(days));
  params.set('limit', String(limit));

  const res = await requestJson(`/api/v1/topics/latest-news?${params.toString()}`);
  return res.data;
}

/**
 * Fetch publishing statistics from GET /api/v1/publishing/stats.
 */
export async function fetchPublishingStats({ knownEtag = null, bypassCache = false } = {}) {
  const headers = knownEtag && !bypassCache ? { 'If-None-Match': knownEtag } : {};
  const res = await requestJson('/api/v1/publishing/stats', {
    headers,
    knownEtag: bypassCache ? null : knownEtag,
    ...(bypassCache ? { cache: 'no-store' } : {}),
  });
  if (res.__notModified) {
    return { unchanged: true, etag: res.etag };
  }
  return { unchanged: false, etag: res.etag, stats: res.data };
}

/**
 * Check backend health from GET /api/v1/health.
 */
export async function checkBackendHealth() {
  const res = await requestJson('/api/v1/health');
  return res.data;
}

/**
 * Checks admin login lockout status via GET /api/v1/auth/lockout-status.
 */
export async function getAuthLockoutStatus() {
  const res = await requestJson('/api/v1/auth/lockout-status', {
    cache: 'no-store',
  });
  return res.data;
}

const VERDICTS_ADMIN_SESSION_KEY = 'verdicts_admin_session_cache';
const ADMIN_SESSION_TTL_MS = 15 * 24 * 60 * 60 * 1000;

export function getStoredAdminSession() {
  try {
    const raw = localStorage.getItem(VERDICTS_ADMIN_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.loginAt && Date.now() - Number(parsed.loginAt) < ADMIN_SESSION_TTL_MS) {
      return parsed;
    }
    localStorage.removeItem(VERDICTS_ADMIN_SESSION_KEY);
  } catch {
    // ignore
  }
  return null;
}

/**
 * Authenticates administrator credentials via POST /api/v1/auth/login.
 */
export async function loginAdmin(username, password, code = '') {
  const res = await requestJson('/api/v1/auth/login', {
    method: 'POST',
    credentials: 'include',
    cache: 'no-store',
    body: JSON.stringify({ username, password, code }),
  });
  try {
    if (res.data?.access_token) {
      localStorage.setItem(
        VERDICTS_ADMIN_SESSION_KEY,
        JSON.stringify({ ...res.data, loginAt: Date.now() })
      );
    }
  } catch {
    // ignore
  }
  return res.data;
}

/**
 * Clears any server-side admin session cookie via POST /api/v1/auth/logout.
 */
export async function logoutAdmin() {
  try {
    localStorage.removeItem(VERDICTS_ADMIN_SESSION_KEY);
  } catch {
    // ignore
  }
  try {
    await requestJson('/api/v1/auth/logout', {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
    });
  } catch {
    // Best-effort cookie cleanup
  }
}

export async function sendReaderLoginCode(email) {
  const res = await requestJson('/api/v1/auth/email/send-code', {
    method: 'POST', cache: 'no-store', body: JSON.stringify({ email }),
  });
  return res.data;
}

export async function verifyReaderLoginCode(email, code) {
  const res = await requestJson('/api/v1/auth/email/verify-code', {
    method: 'POST', credentials: 'include', cache: 'no-store', body: JSON.stringify({ email, code }),
  });
  return res.data;
}

export async function getGoogleAuthConfig() {
  const res = await requestJson('/api/v1/auth/google/config', { cache: 'no-store' });
  return res.data;
}

export async function loginReaderWithGoogle(credential) {
  const res = await requestJson('/api/v1/auth/google', {
    method: 'POST', credentials: 'include', cache: 'no-store', body: JSON.stringify({ credential }),
  });
  return res.data;
}

export async function getReaderSession() {
  const res = await requestJson('/api/v1/auth/reader/me', {
    credentials: 'include', cache: 'no-store',
  });
  return res.data;
}

export async function logoutReader() {
  try {
    await requestJson('/api/v1/auth/reader/logout', {
      method: 'POST', credentials: 'include', cache: 'no-store',
    });
  } catch {}
}

export async function sendFooterContactMail(email, message = '') {
  const res = await requestJson('/api/v1/auth/contact', {
    method: 'POST',
    cache: 'no-store',
    body: JSON.stringify({ email, message }),
  });
  return res.data;
}

const SYNC_CHANNEL_NAME = 'verdicts_live_sync';
const SYNC_STORAGE_KEY = 'verdicts_live_sync_ping';

/**
 * Broadcasts an immediate update signal to all open tabs (user & admin).
 */
export function notifyCatalogUpdated(reason = 'publish') {
  const payload = { reason, ts: Date.now() };
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      ch.postMessage(payload);
      ch.close();
    }
  } catch {
    // Ignore BroadcastChannel errors in restricted contexts
  }
  try {
    localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Subscribes to cross-tab publish/update signals. Returns an unsubscribe function.
 */
export function subscribeCatalogUpdates(onUpdate) {
  let channel = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.onmessage = (event) => {
        if (event?.data) onUpdate(event.data);
      };
    }
  } catch {
    channel = null;
  }

  const onStorage = (event) => {
    if (event.key === SYNC_STORAGE_KEY && event.newValue) {
      try {
        onUpdate(JSON.parse(event.newValue));
      } catch {
        onUpdate({ reason: 'storage', ts: Date.now() });
      }
    }
  };

  window.addEventListener('storage', onStorage);

  return () => {
    if (channel) {
      try {
        channel.close();
      } catch {
        // Ignore close errors
      }
    }
    window.removeEventListener('storage', onStorage);
  };
}

/**
 * Computes a lightweight fingerprint of an articles array to avoid redundant re-renders.
 */
export function computeArticlesSignature(articles = [], total = 0) {
  const parts = articles.map((a) => `${a.id}:${a.status}:${a.updated_at || a.published_at || ''}`);
  return `${total}|${parts.join(',')}`;
}

export async function likeArticle(articleId, action = 'like') {
  const res = await requestJson(`/api/v1/engagement/articles/${articleId}/like`, {
    method: 'POST',
    cache: 'no-store',
    body: JSON.stringify({ action }),
  });
  return res.data;
}

export async function shareArticle(articleId) {
  const res = await requestJson(`/api/v1/engagement/articles/${articleId}/share`, {
    method: 'POST',
    cache: 'no-store',
  });
  return res.data;
}

export async function getArticleComments(articleId) {
  const res = await requestJson(`/api/v1/engagement/articles/${articleId}/comments`, {
    cache: 'no-store',
  });
  return res.data;
}

export async function postArticleComment(articleId, authorName, content) {
  const res = await requestJson(`/api/v1/engagement/articles/${articleId}/comments`, {
    method: 'POST',
    cache: 'no-store',
    body: JSON.stringify({ author_name: authorName, content }),
  });
  return res.data;
}

export async function getAdminComments(token = null) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await requestJson('/api/v1/engagement/admin/comments', {
    credentials: 'include',
    cache: 'no-store',
    headers,
  });
  return res.data;
}

export async function setCommentVisibility(commentId, isHidden, token = null) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await requestJson(`/api/v1/engagement/admin/comments/${commentId}/visibility`, {
    method: 'PATCH',
    credentials: 'include',
    cache: 'no-store',
    headers,
    body: JSON.stringify({ is_hidden: Boolean(isHidden) }),
  });
  return res.data;
}

export async function deleteAdminComment(commentId, token = null) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await requestJson(`/api/v1/engagement/admin/comments/${commentId}`, {
    method: 'DELETE',
    credentials: 'include',
    cache: 'no-store',
    headers,
  });
  return res.data;
}

function getVisitSessionId() {
  try {
    let sid = sessionStorage.getItem('verdicts_visit_sid');
    if (!sid) {
      sid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem('verdicts_visit_sid', sid);
    }
    return sid;
  } catch {
    return null;
  }
}

export async function trackVisit(payload) {
  let timezone = '';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {}
  const session_id = getVisitSessionId();
  const res = await requestJson('/api/v1/analytics/track', {
    method: 'POST',
    cache: 'no-store',
    keepalive: Boolean(payload?.is_heartbeat),
    body: JSON.stringify({ timezone, session_id, ...payload }),
  });
  return res.data;
}

export async function getTrafficAnalytics(days = 30, limit = 80, token = null, startDate = '', endDate = '') {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const params = new URLSearchParams({ days: String(days), limit: String(limit) });
  if (startDate) params.set('start_date', startDate);
  if (endDate) params.set('end_date', endDate);
  const res = await requestJson(`/api/v1/analytics/traffic?${params.toString()}`, {
    credentials: 'include',
    cache: 'no-store',
    headers,
  });
  return res.data;
}
