// Typed mock service for admin endpoints not yet implemented in FastAPI.
// All endpoints backed here are documented in ADMIN_API_TODO.md.

export function getLegalSensitivityFlags(article = {}) {
  const text = `${article.title || ''} ${article.summary || ''} ${article.key_holding || ''}`.toLowerCase();
  const flags = [];
  if (/\b(minor|juvenile|child|pocso)\b/.test(text)) flags.push('Minor / Juvenile');
  if (/\b(sexual|rape|assault|modesty)\b/.test(text)) flags.push('Sexual offence');
  if (/\b(trial|ongoing|chargesheet|remand|accused|alleged)\b/.test(text)) {
    flags.push('Ongoing case / Private persons');
  }
  if (/\b(guilty|convict|culprit)\b/.test(text) && !/\b(accused|alleged)\b/.test(text)) {
    flags.push('"Accused/Alleged" check');
  }
  return flags;
}

export const adminMockService = {
  getDashboardExtra(articles = []) {
    return {
      apiKeys: [
        { name: 'NVIDIA NIM #1', provider: 'NVIDIA', status: 'healthy', usagePct: 38, latencyMs: 820 },
        { name: 'NVIDIA NIM #2', provider: 'NVIDIA', status: 'healthy', usagePct: 41, latencyMs: 790 },
        { name: 'Groq Key #1', provider: 'Groq', status: 'healthy', usagePct: 24, latencyMs: 310 },
        { name: 'Groq Key #2', provider: 'Groq', status: 'healthy', usagePct: 19, latencyMs: 295 },
      ],
      serverHealth: {
        cpuPct: 34,
        ramPct: 52,
        diskPct: 41,
        dbConnections: '18 / 50',
      },
      failReasons: [
        { reason: 'Similarity > 0.12 vs source', count: 6 },
        { reason: 'Under 900 words', count: 4 },
        { reason: 'Missing citation / bench', count: 3 },
        { reason: 'Banned phrase detected', count: 2 },
      ],
      alerts: [
        { id: 'al-1', level: 'info', type: 'Buffer', message: `Ready buffer healthy (${articles.filter((a) => a.status === 'READY').length} rulings queued)`, time: '2m ago', ack: false },
        { id: 'al-2', level: 'warning', type: 'Legal Sensitivity', message: `${articles.filter((a) => a.status === 'IN_REVIEW').length} ruling(s) held for human review`, time: '14m ago', ack: false },
      ],
      publishTimeline: Array.from({ length: 24 }, (_, h) => ({
        hour: `${String(h).padStart(2, '0')}:00`,
        published: 6 + ((h * 3) % 5),
        target: 8,
        failed: h % 5 === 0 ? 1 : 0,
      })),
    };
  },

  getPipelineData() {
    return {
      live: [
        { attemptId: 'VD-ATT-881', topic: 'Supreme Court Digital Privacy Bail Standard', stage: 'S4 Write', provider: 'NVIDIA NIM #1', elapsedSec: 18 },
        { attemptId: 'VD-ATT-882', topic: 'BNS Section 103 Sentencing Guidelines', stage: 'S7 Quality Gate', provider: 'Groq #1', elapsedSec: 6 },
      ],
      runs: [
        { id: 'R-1042', stage: 'S9 Publish', model: 'nemotron-3.5', tokens: 3420, latencyMs: 1420, result: 'PASSED' },
        { id: 'R-1041', stage: 'S7 Gate', model: 'gpt-oss-120b', tokens: 2910, latencyMs: 980, result: 'PASSED' },
        { id: 'R-1040', stage: 'S3 Extract', model: 'gpt-oss-20b', tokens: 1850, latencyMs: 640, result: 'HELD' },
      ],
      sources: [
        { name: 'Supreme Court Judgment Portal', type: 'Official', active: true, items24h: 64 },
        { name: 'India Code & Gazette Notifications', type: 'Official', active: true, items24h: 42 },
        { name: 'PIB Law & Justice Releases', type: 'Official', active: true, items24h: 28 },
        { name: 'PRS Legislative Research', type: 'Research', active: true, items24h: 19 },
      ],
      topicMatrix: [
        { angle: 'Section explained', open: 412, used: 96 },
        { angle: 'Landmark cases', open: 288, used: 74 },
        { angle: 'Rights of citizens', open: 350, used: 62 },
        { angle: 'Old vs New Law (BNS/BNSS/BSA)', open: 195, used: 48 },
      ],
      dedupReport: {
        l1Dropped: 38,
        l2Dropped: 19,
        l3Rewritten: 7,
        l4SlugFixed: 3,
        publishedPairsAboveThreshold: 0,
      },
    };
  },

  getMediaItems(articles = []) {
    return articles.slice(0, 24).map((a, i) => ({
      id: `m-${a.id || i}`,
      url: a.primary_image_url || a.image_url || '/brand/png/og-default-1200x630.png',
      alt: a.title || 'Courtroom visual',
      licence: a.ai_image ? 'AI' : i % 2 === 0 ? 'Pixabay' : 'Pexels',
      usageCount: 1,
    }));
  },

  getSourceRequests() {
    return [
      { id: 'SR-201', articleCode: 'VD-261210-0014', requesterName: 'R. Mehta', email: 'mehta@example.com', reason: 'Academic citation verification', status: 'new' },
      { id: 'SR-200', articleCode: 'VD-261209-0088', requesterName: 'A. Nair', email: 'nair@example.com', reason: 'Journalistic fact-check', status: 'sent' },
    ];
  },

  getSettings() {
    return {
      general: { siteName: 'Verdicts', domain: 'verdicts.in', grievanceOfficer: 'Editorial Compliance Desk (verdicts.in)' },
      publishing: { dailyTarget: 200, cadenceMode: 'even_24h', bufferTarget: 24 },
      hero: { halfLifeHours: 6, maxHeroHours: 12 },
      integrations: {
        NVIDIA_NIM_KEYS: '4 configured (masked)',
        GROQ_KEYS: '4 configured (masked)',
        GOOGLE_CLIENT_ID: 'Configured via .env',
        SMTP_MAILER: 'Configured via .env',
      },
      notifications: { alertEmail: 'yash@kalpitevolution.com' },
      ads: { headerLeaderboard: false, inArticleSlot: false, sidebarSticky: false, endOfArticle: false },
    };
  },

  getUsers() {
    return [
      { id: 1, name: 'Owner Admin', email: 'owner@verdicts.in', role: 'Owner', totpEnabled: true, lastLogin: 'Today, 09:15 IST' },
      { id: 2, name: 'Legal Editor', email: 'editor@verdicts.in', role: 'Editor', totpEnabled: true, lastLogin: 'Yesterday, 18:40 IST' },
      { id: 3, name: 'Analytics Viewer', email: 'viewer@verdicts.in', role: 'Viewer', totpEnabled: false, lastLogin: '2 days ago' },
    ];
  },
};

export function getMediaLibrary(articles = []) {
  return (articles || [])
    .filter((a) => a.primary_image_url)
    .slice(0, 60)
    .map((a) => ({
      id: a.id,
      title: a.headline || a.title || 'Untitled Ruling',
      url: a.primary_image_url,
      source: a.image_attribution || 'Editorial Desk',
      aiGenerated: Boolean(a.is_ai_image || String(a.image_attribution || '').toLowerCase().includes('ai')),
      dimensions: '1200×675',
    }));
}

let _sourceRequestsCache = [
  { id: 1, court: 'Supreme Court of India', url: 'https://sci.gov.in/judgments', notes: 'Official daily cause list & reportable judgments', status: 'approved' },
  { id: 2, court: 'Delhi High Court', url: 'https://delhihighcourt.nic.in/judgments', notes: 'Commercial & IP Division rulings', status: 'pending' },
  { id: 3, court: 'Bombay High Court', url: 'https://bombayhighcourt.nic.in', notes: 'Constitutional & tax bench orders', status: 'approved' },
];

export function getSourceRequests() {
  return _sourceRequestsCache;
}

export function submitSourceRequest({ url, court, notes }) {
  const item = { id: Date.now(), url, court, notes, status: 'pending' };
  _sourceRequestsCache = [item, ..._sourceRequestsCache];
  return item;
}

const SETTINGS_STORAGE_KEY = 'verdicts_admin_settings_mock';
const DEFAULT_SETTINGS = {
  general: {
    siteName: 'Verdicts',
    domain: 'verdicts.in',
    disclaimer: 'General legal information, not legal advice. Consult a lawyer for your situation.',
  },
  publishing: {
    dailyTarget: 200,
    cadenceMinutes: 7,
    autoHoldSensitive: true,
  },
  hero: {
    layoutMode: 'Editorial Lead + Supreme Court Strip',
    showSupremeCourtStrip: true,
  },
  notifications: {
    alertEmail: 'desk@verdicts.in',
    notifyOnHold: true,
  },
  ads: {
    enabled: false,
    publisherId: 'pub-verdicts-editorial',
  },
};

export function getAdminSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {}
  return DEFAULT_SETTINGS;
}

export function saveAdminSettings(nextSettings) {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(nextSettings));
  } catch {}
}

export function getAdminUsers() {
  return [
    { id: 1, name: 'Owner Admin', email: 'owner@verdicts.in', role: 'Owner', totp: true, lastActive: 'Today, 09:15 IST' },
    { id: 2, name: 'Legal Editor', email: 'editor@verdicts.in', role: 'Editor', totp: true, lastActive: 'Yesterday, 18:40 IST' },
    { id: 3, name: 'Analytics Viewer', email: 'viewer@verdicts.in', role: 'Viewer', totp: false, lastActive: '2 days ago' },
  ];
}
