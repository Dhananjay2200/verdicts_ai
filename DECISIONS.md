# Verdicts UI & Architecture Decisions Log

1. **Ivory Default Theme (`data-theme="light"`)**:
   - Set Ivory (`#FBF8F1`) with Deep Navy (`#14213D`) ink as the default public and admin theme per the Build Guide, while retaining the full Dark Navy (`#0C1426`) toggle via `localStorage` (`verdicts_theme`).
2. **English-Only Scope**:
   - Excluded language switchers, i18n frameworks, `hreflang` tags, and non-Latin font subsets to keep bundle size lean and strictly match the current single-language scope.
3. **AA Contrast Discipline for Gold (`#C9A227`)**:
   - Gold `#C9A227` on ivory `#FBF8F1` is never used for body copy; it is restricted to `1px–2px` rules, bold `>=14px` display accents, icons, and dark-surface (`#14213D`) text/highlights where contrast exceeds WCAG AA.
4. **Backend Contract Preservation**:
   - All existing FastAPI endpoints (`/api/v1/articles`, `/api/v1/publishing/stats`, `/api/v1/topics`, `/api/v1/auth/*`, `/api/v1/engagement/*`, `/api/v1/analytics/*`, `/api/v1/automation/*`, `/api/v1/workflows/trigger`) remain untouched.
   - Admin features not yet backed by dedicated FastAPI routes (e.g., media asset replacement, source whitelist requests, bulk brief queue, role/TOTP user directory, and extended dashboard telemetry) are isolated cleanly behind `frontend/src/admin/api/adminMockService.js` and documented in `ADMIN_API_TODO.md`.
5. **Chunked All-Articles Loading (`100` per page, no `1000` cap)**:
   - `AdminPortal.jsx` fetches all article statuses in `500`-item chunks (`offset = 0, 500, ...`) so `ArticlesPage.jsx` displays true catalog totals with `100` rows per page.
6. **Legal Sensitivity Guardrails in Held Queue**:
   - `getLegalSensitivityFlags()` in `adminMockService.js` surfaces `#7A1F2B` oxblood chips on `IN_REVIEW` (`Held`) rulings when text references minors, sexual offences, ongoing proceedings naming private individuals, or unhedged allegations missing `"accused"` / `"alleged"`.
7. **Bundle Splitting (`vite.config.js`)**:
   - Added `vendor-charts` chunk for `recharts` and `d3-*` alongside `vendor-react`, `vendor-motion`, and `vendor-icons` so public readers never download Recharts on initial load.
