# Verdicts AI and World Game comparison

This review uses World Game revision 49aa669 and the supplied Kalpit build guide, especially sections 8, 10-18 and 20. Verdicts keeps its own domain, VD styling, court and statutory fields, and legal workflow. No game feeds or game cover providers are wired into legal stories.

| Area | Verdicts implementation | Remaining differences and limits |
| --- | --- | --- |
| Dashboard | Authenticated provider checks, CPU, memory, disk, pool usage, activity and audit counts | Host metrics reflect the running process environment. Provider checks can use model tokens. Cloudflare checks model visibility only. |
| Generation | Single or sequential bulk briefs, judgment analysis or news, asynchronous jobs and quality-aware publish, ready or draft states | Jobs run in the web process. A server restart can interrupt them. Polling stops after 15 minutes. A ready item needs a publishing action. |
| Categories | Persistent rotation with per-category daily targets, ordered subtopics, article tags and public filters | Rotation balances attempts. Failed research or quality holds can leave output uneven. Removed categories keep their old articles. Tags are read-only. |
| Legal coverage | Supreme Court, High Courts, laws and amendments, explainers, landmark judgments, rights | Filters use loaded article metadata. No court portal crawler or state-by-state classification was added. |
| Deduplication | Tracks normalised input URLs, topic keys, five-word Jaccard overlap and exact title/slug clashes, plus image URL and visual hash checks | Local body comparison covers the latest 500 published stories. No cross-site vector database, automatic rewrite of duplicates or historical source/hash backfill. Existing source links are not inferred. |
| Images | Court photos and Openverse first, optional Cloudflare illustration then AWS, stored credits and repeat guard | Media supports finding missing images, grouping repeats and replacing images on demand. Generated WebP files need persistent storage. Verify rights and relevance before publication. |
| Research | Source list in the admin inbox, rejection email with delivery result, missing-source review, no invented fallback case | A URL and a heuristic score cannot verify legal accuracy. Check court, bench, date, citation and holding against the primary record before approving publication. |
| Analytics | Consent-aware GA4 page views and authenticated GA4 reporting in Analytics | The dashboard uses GA4. Custom tracking routes are disconnected and historical records are preserved. Disable duplicate browser-history page views in GA4 when using manual events. |
| Languages | Cached cards, browser translation and optional Lecto or Google for opened articles | Navigation labels are localized. Some interface text remains in English. Supported language codes below. Browser availability varies. Translations are informational. |
| Advertising | Header, footer, sidebar and article banners refresh on focus and every minute | A placement needs an enabled switch and a working image URL. |
| Source requests | Article codes and URLs link to published records. Unsuccessful email sends can be retried | SMTP acceptance cannot guarantee inbox placement. |
| Crawlers | Recognized AI crawlers are blocked. The saved indexing switch controls supported search crawlers | User-agent identification cannot detect every automated visit. |
| Access | Mandatory email codes for the owner and team members | The configured owner and team accounts use separate passwords. |

## Deployment checklist

1. Review the changes, take a database backup and install requirements.txt. Build the frontend with npm ci and npm run build in frontend.
2. Set ADMIN_USERNAME, ADMIN_PASSWORD and ADMIN_EMAIL for the owner. Use a distinct TEAM_PASSWORD and separate mailboxes for team members with saved usernames. Configure SMTP and a private JWT_SECRET_KEY. Legacy database-only administrators need a team username and mailbox. Old sessions require a fresh sign-in.
3. Configure secrets only in the private server environment. Keep .env.example free of credentials. For GA4, grant the service account Viewer access and enable Analytics Data API. Keep the JSON outside the public tree. Use GA4_PROPERTY_ID and GOOGLE_APPLICATION_CREDENTIALS on the server and save the stream measurement ID in Settings.
4. For Languages use en, hi, gu, mr, bn, ta, te, kn, ml, pa, ur, es, fr, de, ar. Enable only desired languages. Provider budgets are local safety limits and do not guarantee a free plan.
5. Persist static/generated_images. Startup creates the new tables and adds the nullable verdict_articles.image_hash column. Verify on staging with PostgreSQL before deploying to production. No archived or published articles need to be deleted.
6. Run python -m unittest test_desk_features in a test environment. Test a draft, a source request with an inbox you control, and the public article view. Confirm GA4, SMTP, image generation and the scheduler on staging before enabling automation.
## Admin deployment

Before deploying the login change, point admin.verdicts.in to the VPS and provision HTTPS. Adapt deploy/admin.verdicts.in.conf.example to the actual certificate paths and backend port. Preserve the Host header. Block /admin and /admin/ on the public virtual host. Test Nginx configuration before reloading. Rebuild the frontend and restart the API. Verify email delivery for the owner and an invited member at https://admin.verdicts.in/.
