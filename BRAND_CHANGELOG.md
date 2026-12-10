# Verdicts Brand Changelog

## Brand Identity & Assets
- **Rebranded visible naming** from `Verdict Desk` / `Verdicts AI` to **Verdicts** (`verdicts.in`).
- **Copied official brand kit** from `brand-assets/verdicts/*` into `frontend/public/brand/`:
  - Header (light/ivory): `/brand/logo-light.svg` (36px desktop, 30px mobile).
  - Dark surfaces & Footer: `/brand/logo-dark-transparent.svg` and `/brand/logo-light-tagline.svg`.
  - Favicons & PWA: `/brand/favicon.ico`, `/brand/png/icon-16.png`, `icon-32.png`, `icon-48.png`, `icon-64.png`, `icon-180.png` (Apple touch), `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `/brand/site.webmanifest`.
  - Branded Loader: `/brand/loader.svg` (64px) integrated across page transitions, generation progress, and workflow loading via `BrandLoader.jsx`.
  - Open Graph image: `/brand/png/og-default-1200x630.png`.
  - Admin sidebar collapsed icon: `/brand/icon.svg`; Admin login gate: `/brand/logo-light.svg`.

## Design Tokens & Typography
- **Palette**:
  - `--vd-navy`: `#14213D` (headings, primary UI, dark surfaces, admin sidebar)
  - `--vd-gold`: `#C9A227` (rules, active underlines, small-caps legal labels, chart targets)
  - `--vd-ivory`: `#FBF8F1` (default page background)
  - `--vd-oxblood`: `#7A1F2B` (breaking badges, destructive actions, legal-sensitivity flags)
  - `--vd-slate`: `#5B6475` (muted secondary text)
  - `--vd-ink`: `#1B1B1B` (body copy)
  - **Dark theme**: bg `#0C1426`, surface `#14213D`, text `#FBF8F1`, muted `#A9B0BF`, gold `#C9A227` preserved.
- **Typography**:
  - Display / Masthead headings: **Gelasio** (`700` / `600`).
  - Body / UI / Tabular numbers: **Inter** (`tabular-nums` for citations, counters, metrics, and tables).
  - Removed `Newsreader`, `Orbitron`, and `Zilla Slab`.
- **Surfaces**: Replaced heavy blue glassmorphism and `#D9A845`/`#E5484D` accents with flat `8px`-radius ivory/white cards (`1px` divider, subtle shadow), reserving glassmorphism strictly for the floating shrinking navbar.

## Public UI Updates
- **Navbar**: Floating shrinking bar with `logo-light.svg`, gold underline on active category, jurisdiction dropdown, bookmarks drawer, sign-in pill, theme toggle, and mobile bottom sheet.
- **Editorial Blocks (`VerdictsSections.jsx`)**: Added structured sections for *Supreme Court today*, *High Courts* (interactive state chips), *New laws & amendments*, *Explainers*, *Landmark judgments*, and *Know your rights*.
- **VerdictCard & ArticleDetail**: Gold small-caps metadata (`Court · Bench · Date · Case no.`), gold left-rule hover, gold reading progress bar, 12-section breakdown, Key Takeaways box, FAQ accordion, `Article code` line, and mandatory legal disclaimer on every page footer area: *"General legal information, not legal advice. Consult a lawyer for your situation."*
- **Footer**: Preserved `28px`-radius 4-column layout (`Brand` / `Explore Topics` / `Quick Links` / `SEND US A MAIL` with `POST /api/v1/auth/contact`), gold submit CTA, and Kalpit Evolution attribution.

## Admin Panel (`/admin`) Rebuild
- **AdminShell**: Collapsible `#14213D` navy sidebar (`icon.svg` when collapsed), `Ctrl+K` command search, status chip (`Today X / 200 · On track | Behind | Catch-up`), single notification bell (`Alerts` / `Activity`), theme toggle, and lock/logout controls.
- **10 Admin Pages**:
  1. `DashboardPage`: 8 KPI cards, 24h publish Recharts bar/target chart, traffic overview, top 10 rulings, sources donut, category performance, fail reasons, server health, alerts.
  2. `ArticlesPage`: `Published` / `Ready` / `Held` / `Rejected` / `Archived` tabs (100/page, chunked full fetch without 1000 cap), `Comments` moderation tab, whole-blog Likes & Shares counters, date/category/quality/AI-image filters, and oxblood (`#7A1F2B`) legal-sensitivity flags on `Held` items.
  3. `GeneratePage`: Single-line brief + category + mode with `loader.svg` live progress + bulk brief mode (up to 50 lines).
  4. `CategoriesPage`, `MediaPage`, `PipelinePage` (Live, Runs, Sources, Topic matrix, Schedule, De-dup report, Workflow sub-tab), `AnalyticsPage` (CSV export, date ranges, sources, devices, countries, keywords, real-time), `SourceRequestsPage`, `SettingsPage`, `UsersPage` (Owner/Editor/Viewer + TOTP).
