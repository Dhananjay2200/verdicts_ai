# Verdicts Admin API TODO

The frontend admin portal (`src/views/AdminPortal.jsx` and `src/admin/pages/*`) is wired to all existing FastAPI routes and uses `src/admin/api/adminMockService.js` for endpoints not yet implemented on the backend:

| Feature / Page | Current Mock Function (`adminMockService.js`) | Recommended Backend Endpoint | Notes |
|---|---|---|---|
| **Dashboard Telemetry** | `getDashboardTelemetry(articles, stats)` | `GET /api/v1/admin/telemetry/24h` | Hourly 24h publish counts vs target (`200/day`), pass rate %, fail reasons, server health |
| **Legal Sensitivity Flags** | `getLegalSensitivityFlags(article)` | `GET /api/v1/articles/{id}/sensitivity` | Server-side NLP/regex check for minor, sexual offence, ongoing case naming private persons, `"accused/alleged"` compliance |
| **Replace Article Image** | UI toast stub in `ArticlesPage` & `MediaPage` | `POST /api/v1/articles/{id}/image/replace` | Regenerate or upload custom editorial hero image |
| **Bulk Brief Generation** | Sequential client loop / `GeneratePage` | `POST /api/v1/workflows/bulk-trigger` | Accept up to 50 brief lines in one batch job with SSE/polling progress |
| **Media Library** | `getMediaLibrary(articles)` | `GET /api/v1/admin/media` | Dedicated media asset registry with dimensions, attribution, and AI-image flag |
| **Pipeline Runs & De-dup** | `getPipelineMockData(articles)` | `GET /api/v1/automation/runs` & `/dedup` | Historical run logs, source health, and semantic de-duplication report |
| **Source Requests** | `getSourceRequests()` / `submitSourceRequest()` | `GET/POST /api/v1/admin/source-requests` | Persist court/gazette feed requests for whitelist review |
| **Platform Settings** | `getAdminSettings()` / `saveAdminSettings()` | `GET/PUT /api/v1/admin/settings` | Persist General, Publishing, Hero, Notifications, and Ads config |
| **Admin Users & TOTP** | `getAdminUsers()` | `GET/POST /api/v1/admin/users` | Owner / Editor / Viewer RBAC management & 2FA TOTP enrollment |
