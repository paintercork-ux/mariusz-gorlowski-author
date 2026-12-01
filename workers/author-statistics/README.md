# AUTHOR STATISTICS — draft v1

Independent Cloudflare Worker + D1; not part of QR FINDER or the curiosity counter. No production deployment until owner approval. Polish mobile dashboard, five tabs, standalone PWA manifest with local icons, server-side password and signed HttpOnly session. All statistics are aggregate pageviews / clicks, never unique people. No stored IP, referrer URL, visitor identifier, email or query string. D1 table only aggregates; provider sees transport metadata. Source classification is approximate; public collection can be manipulated and browser blockers may suppress requests. The site respects DNT/GPC and the local browser exclusion. The public counter is untouched.

Local visual preview: python3 -m http.server 8788 --directory workers/author-statistics/public ; open http://localhost:8788/?demo=1. Demo uses clearly marked synthetic data, only on loopback; never sent to any API.

## Safe deployment sequence
1. Create a new D1 database named mariusz-author-statistics. Never reuse any QR FINDER DB or worker. Apply schema.sql to the NEW database; use its ID in wrangler.jsonc. Leave collection disabled. No secrets in Git.
2. Configure AUTH_KEY (high-entropy >=24 characters) and SESSION_KEY (independent random >=32 characters) as Worker secrets. Verify /api/stats returns 401 without auth and 503 without configuration. Test correct/wrong password, rate limit, logout, session expiry, no caching, dashboard on mobile and installability. No real data in test.
3. Review privacy notice, lawful basis and Cloudflare processing terms/limits. Confirm actual worker address matches collector endpoint, CORS allowlist, no observability logs, existing public counter remains unchanged.
4. Test isolated collection with synthetic data in a separate test DB or with an explicitly approved controlled test. Validate country, source, paths, calendar events, owner exclusion, bot filtering; do not mix demo rows into real counts.
5. On explicit publication approval, set STARTED_ON to actual activation date (Europe/Dublin), set COLLECT_ENABLED=1 and merge site integration. Check both languages and old/new pages. Owner must mark each browser at /author-statistics/preferences/. Public site remains independent if analytics fails. Verify source UTM links (utm_source=facebook, linkedin, newsletter) and real dashboard.
6. Rollback: set COLLECT_ENABLED=0 immediately; revert only integration commit if necessary, retain the separate DB unless owner decides otherwise.

Run node --test tests/author-statistics.test.mjs and python3 scripts/check_author_statistics.py plus existing npm test/build:preview. Before any new publication run coverage check. New approved pages are discovered via site sitemap when unknown. No retroactive visitor data. The live panel shows actual counts only; no seeded demo data.
