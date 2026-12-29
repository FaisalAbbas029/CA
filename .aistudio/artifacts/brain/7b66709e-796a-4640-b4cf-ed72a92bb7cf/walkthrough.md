# Security Summary

This document summarizes the full-stack security, API, database, performance, and UX audit completed for **CHAUDHAR AZHAR UNIPESSOAL LDA**.

## Reviewed Files

- `server.ts`
- `src/middleware/auth.ts`
- `src/routes/uploadRoutes.ts`
- `src/routes/propertyRoutes.ts`
- `src/routes/adminRoutes.ts`
- `src/routes/agentRoutes.ts`
- `src/routes/userRoutes.ts`
- `src/routes/publicRoutes.ts`
- `src/utils/propertyMath.ts` & `src/utils/propertyMath.test.ts`
- `src/utils/seo.ts` & `index.html`
- `src/components/PropertyMapDiscovery.tsx`
- `src/components/PropertyWizard.tsx`
- `src/pages/PropertiesPage.tsx`, `src/pages/PropertyDetailPage.tsx`, `src/pages/CustomerDashboard.tsx`, `src/App.tsx`

## Issues Resolved

| Area | Issue | Fix Applied |
| --- | --- | --- |
| Cross-origin access (`server.ts`) | Permissive substring/suffix checks could allow unintended third-party origins containing `localhost` or `.run.app`. | Replaced with exact `URL` hostname matching against `ALLOWED_ORIGINS`, `APP_URL`, `localhost`, and `127.0.0.1`. |
| File uploads (`src/routes/uploadRoutes.ts`, `server.ts`) | Uploads checked declared MIME type only, lacked a dedicated upload rate limiter, and static `/uploads` responses lacked defensive browser headers. | Added binary magic-byte verification for JPEG, PNG, and WebP before writing to disk, added `uploadLimiter` (30 requests / 15 min) on `/api/uploads`, and set `X-Content-Type-Options: nosniff` plus `Content-Security-Policy: default-src 'none'; sandbox` on `/uploads`. |
| Search & parameter validation (`src/routes/*.ts`, `src/utils/propertyMath.ts`) | Raw route `:id` params were not uniformly checked as positive safe integers, and SQL `ILIKE` search inputs did not escape `%`, `_`, and `\` wildcards. | Added `parsePositiveIntId` across admin, agent, property, and user routes, and escaped wildcard characters with `escapeLikePattern` on search queries. |
| Role & ownership controls (`src/routes/adminRoutes.ts`, `src/routes/propertyRoutes.ts`) | Admins could accidentally suspend or demote themselves; non-super admins could modify higher-privilege accounts; non-admins could pass arbitrary `agentId` values on listing creation. | Blocked self-suspension/self-demotion, restricted privileged account edits/role grants to `super_admin`, bound non-admin listing creation strictly to the caller's own linked agent profile, and allowed assigned agents to preview their own draft/pending listings. |
| URL & XML safety (`src/routes/adminRoutes.ts`, `server.ts`) | Broadcast `linkUrl` and admin site settings URLs lacked scheme checks; sitemap XML output needed explicit escaping. | Enforced `isSafeHttpUrl` recursively across settings URLs and broadcast links, and wrapped dynamic sitemap values with `escapeXml`. |
| Foreign-key existence checks (`src/routes/userRoutes.ts`, `src/routes/publicRoutes.ts`) | Favorites, compare, and inquiry endpoints accepted nonexistent property or agent IDs without returning a clean `404`. | Added existence checks returning `404` before inserts on favorites, compare, and agent-targeted inquiries. |
| Dependency note (`package.json`) | Transitive `drizzle-kit` pulls an older `esbuild@0.18.20` (root uses `esbuild@0.25.12` and Vite uses `esbuild@0.28.2`, both current). | Left untouched to avoid breaking CLI tooling; documented as a low-risk dev-only transitive follow-up. |

## Safeguards Verified

| Safeguard | Verification Result |
| --- | --- |
| Authentication & route protection | Unauthenticated requests to `/api/admin/dashboard`, `/api/favorites`, `POST /api/properties`, and `POST /api/admin/properties/abc/approve` all return `401`. |
| Parameterized database access | All database routes use Drizzle ORM parameterized queries with typed schemas and indexed lookup columns. |
| Wildcard escaping | Searching `q=%` and `q=\` returns `0` unintended wildcard matches. |
| Exact CORS origin matching | Requests carrying `Origin: https://evil-localhost.com` receive no `Access-Control-Allow-Origin` response header. |
| Upload serving headers | Responses under `/uploads/*` return `X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src 'none'; sandbox`. |
| Crawl & sitemap hygiene | `/robots.txt` disallows `/admin`, `/dashboard`, `/agent`, and `/api/` and links to `/sitemap.xml`; `/sitemap.xml` serves 22 dynamic escaped URLs with `lastmod`. |
| Secrets & environment handling | All optional credentials (`VITE_GOOGLE_MAPS_API_KEY`, Cloudinary, SMTP, `ALLOWED_ORIGINS`) remain server/env-configurable with safe fallbacks and no hardcoded keys. |

## PoC Verification

Checks executed against the live restarted server (`http://localhost:3000`):

1. **Unauthenticated access denial**:
   - `GET /api/admin/dashboard` → `HTTP 401`
   - `GET /api/favorites` → `HTTP 401`
   - `POST /api/properties` → `HTTP 401`
   - `POST /api/admin/properties/abc/approve` → `HTTP 401`
2. **Search wildcard safety**:
   - `GET /api/properties?q=%25` → `total= 0 returned= 0`
   - `GET /api/properties?q=%5C` → `total= 0`
3. **CORS origin rejection**:
   - `GET /api/health` with `Origin: https://evil-localhost.com` → `OK: evil origin not reflected`
4. **Uploads defensive headers**:
   - `HEAD /uploads/nonexistent.png` → `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`
5. **SEO & crawl endpoints**:
   - `GET /robots.txt` → includes `Disallow: /api/` and `Sitemap: .../sitemap.xml`
   - `GET /sitemap.xml` → `22` valid `<url>` entries including `/services`, active properties, active agents, and published blog posts
6. **Unit tests**:
   - `npx tsx --test src/utils/propertyMath.test.ts` → `10/10` passing (including `parsePositiveIntId`, `escapeLikePattern`, `escapeXml`, and `'CA'` initials fallback).
7. **Browser & responsive checks (Playwright CLI)**:
   - Desktop `1440×900` `/properties`: location autocomplete matched `Westlake Hills, Austin`, clicking applied `?page=1&location=austin-westlake` with removable active filter chip, switching to Map view rendered interactive coordinate pins and preview panel (`audit-properties-map.png`).
   - Desktop `1440×900` `/properties/limestone-courtyard-residence-westlake`: dynamic `document.title`, canonical link, `og:title`, and `RealEstateListing` JSON-LD verified.
   - Mobile `390×844` `/` and `/properties`: `scrollWidth === innerWidth` (`overflow: false`) with `0` console errors and `0` warnings (`audit-properties-mobile.png`).
