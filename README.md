# CHAUDHARY AZHAR UNIPESSOAL LDA — Full-Stack Real Estate Marketplace

CHAUDHARY AZHAR UNIPESSOAL LDA is a full-stack residential and commercial real estate marketplace built with React, TypeScript, Vite, Tailwind CSS, Express.js, Drizzle ORM, Cloud SQL PostgreSQL, and Firebase Authentication.

## Core Modules

- **Public Website**: Homepage with hero search, Featured & Latest listings, approved property categories, Popular Locations, team profiles, Property Details (gallery, specs, amenities, location preview, WhatsApp/Call links, inquiry form, reviews), About Us (CMS-editable), Blog, and Contact Us.
- **Customer Dashboard (`/dashboard`)**: Saved Favorites, Inquiry history with advisor responses, Side-by-side Property Comparison (up to 4), Recently Viewed, Saved Search Alerts, Notifications, and Profile management.
- **Agent & Owner Portal (`/agent`)**: Multi-step 7-step property submission wizard (with image file uploads up to 5MB), listing edit/delete, view/favorite analytics, inquiry responses, and public advisor profile editor.
- **Admin Console (`/admin`)**: Real-time PostgreSQL overview metrics & Recharts analytics, property approvals/rejections with reasons, featured/verified toggles, Categories, Locations, Agents, Users & Roles (RBAC), Inquiries, Reviews, Testimonials, Blog posts, Broadcast Notifications, Website Content CMS, and Audit Logs.

## Languages and Inquiry Notifications

The language selector supports English (default), Portuguese, Dutch, and Arabic, remembers the selection in browser storage, and switches the document direction to RTL for Arabic. Shared interface copy is translated through the centralized locale dictionary across public pages, account dashboards, property submission, and the admin workspace. Missing dictionary entries and arbitrary administrator-authored CMS or listing text retain their authored language; the CMS does not currently store per-language content.

Contact, property, and advisor inquiry submissions are validated and rate-limited server-side, then emailed to `chaudharyazharlda@gmail.com` using SMTP. In database mode they are stored in the existing database; demo-mode submissions do not write to PostgreSQL. Success is returned only after the SMTP server accepts the business notification. Official WhatsApp Business Cloud API template messages can be enabled with the server-only values listed in `.env.example`; when automatic delivery is unavailable or fails, the response provides a prefilled click-to-chat link for the business WhatsApp number. The forms also construct a direct fallback if the API/database is unavailable before notification processing. WhatsApp API acceptance is not a delivery receipt; delivery receipts require a separate webhook and are not currently recorded.

## Development & Production Scripts

```bash
npm run dev      # Starts Express + Vite middleware on http://localhost:3000
npm run build    # Builds client bundle into dist/
npm run start    # Starts production Express server serving dist/ and /api/*
npm run lint     # Runs TypeScript type checking
```

## Database

Schema lives in `src/db/schema.ts` (23 normalized PostgreSQL tables via Drizzle ORM). Seeding runs lazily and idempotently on first API request (`src/db/seed.ts`).

### Temporary, read-only property demonstration

Set `DEMO_MODE=true` in the deployment environment to serve the clearly fictional catalog in `src/services/demoCatalog.ts` instead of database-backed public property, category, and location reads. In production, demo mode is the default when `DEMO_MODE` is unset; setting it explicitly to `false` selects database-backed public routes. The catalog contains sample Lisbon-area listings and uses image assets bundled with the project; it does not add, update, or delete database records. There is no automatic fallback when PostgreSQL fails.

When demo mode is enabled, public listing search, category/location filters, featured results, pagination, property details, and the sitemap use the fixture catalog without querying PostgreSQL or running the lazy seed. Public categories are limited to Villa, Apartment, and Commercial Property; legacy database categories are mapped to these labels without modifying records. Public property prices display as “Coming Soon.” Demo listings are marked in the UI; inquiry submissions attempt email delivery without saving to PostgreSQL, while reviews, favorites, comparisons, and saved alerts remain unavailable for demo properties. The directory uses the two client-provided team profiles; testimonials and blog results remain empty. Admin and authenticated write APIs remain separate and retain their existing server-side authentication/MFA protections.

Production builds use the demo catalog when `DEMO_MODE` is unset. An existing explicit `DEMO_MODE=false` overrides that default; changing a production value or redeploying requires the owner's approval. To restore database-backed public reads later, an authorized operator can set it to `false`. Configure Preview separately if preview deployments should also use the demo. Do not enable demo mode as a workaround for a database failure unless the site is intentionally being presented as a demonstration.

### Administrator authentication and two-factor authentication

Administrators sign in through the existing Firebase Google Authentication flow. The server verifies Firebase ID tokens, synchronizes the verified identity with the PostgreSQL user record, and enforces the `admin` or `super_admin` role on protected endpoints. The verified address in `INITIAL_ADMIN_EMAIL` can receive the one-time `super_admin` bootstrap role. Admin APIs additionally require the existing TOTP MFA session; its HttpOnly cookie is bound to the verified Firebase authentication session. Do not grant admin roles through frontend checks or bypass Firebase/MFA authorization.

For local Google sign-in, add `localhost` in Firebase Console under **Authentication → Settings → Authorized domains**. Add the exact hostname for each deployed site as well; popup settings cannot bypass Firebase's authorized-domain check.

#### Vercel API and database configuration

The frontend calls same-origin `/api/...` URLs; no separate `VITE_API_URL` is used. `vercel.json` keeps the Vite build in `dist`, routes `/api/*` to the shared Node function in `api/express.ts`, and sends client-side page routes to `index.html`. The function imports the existing Express API app without starting a long-lived listener. Keep the Vercel project root at the repository root and preserve this Vite-plus-function routing; a static-only deployment returns 404 for the API.

Set these runtime values in the Vercel **Production** environment (and Preview separately if testing previews): `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, and `SQL_DB_NAME`; also set `APP_URL` and `ALLOWED_ORIGINS`. `SQL_HOST` must be reachable from Vercel using the database provider's supported network/connector configuration. Runtime-specific socket paths are not Vercel database hostnames. Vercel must also have network access and any provider-required TLS configuration. Client Firebase configuration is read from `firebase-applet-config.json`; server-side Firebase Admin uses the Vercel runtime identity/Application Default Credentials. Do not use `VITE_` prefixes for server credentials. After changing Vercel variables, redeploy so the new deployment receives them.

Property pages call `/api/properties`, `/api/properties/featured`, and `/api/properties/:idOrSlug`. A failed listing request is an HTTP/network failure—not an empty result: the backend returns HTTP 500 for database/query errors, and the listing page displays its error state. Check that request's status and the matching Vercel Function runtime log; the property route logs database failures as `Failed to search properties:` or `Failed to fetch featured properties:`. The Vercel project URL, environment-variable names/status, and runtime logs were not available during this code review, so the deployed cause cannot be conclusively identified here.

#### Safe database migration procedure

Run these steps from an authorized PowerShell session using a temporary, least-privilege migration credential. `DB_ADMIN_CONNECTION_URI` is an operator-only variable; do not put it in `.env`, source control, screenshots, or logs. Never run the migration against production until explicitly approved.

1. Set `DB_ADMIN_CONNECTION_URI` using your approved secret manager and confirm the target before doing anything:

```powershell
psql "$env:DB_ADMIN_CONNECTION_URI" -X -v ON_ERROR_STOP=1 -c "SELECT current_database() AS target_database, current_user AS migration_role, current_setting('server_version') AS server_version, to_regclass('public.users') AS users_table;"
```

2. Confirm the base account columns exist and inspect any already-present MFA columns. Stop if the table is not the expected application database, if a column has an unexpected type/default, or if the schema is only partially migrated:

```powershell
@'
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'users'
  AND column_name IN (
    'id', 'uid', 'email', 'role', 'status',
    'initial_admin_bootstrap_completed',
    'admin_mfa_secret_encrypted', 'admin_mfa_enabled_at',
    'admin_mfa_setup_secret_encrypted', 'admin_mfa_setup_token_hash',
    'admin_mfa_setup_qr_issued_at', 'admin_mfa_setup_expires_at',
    'admin_mfa_recovery_code_hashes', 'admin_mfa_last_counter',
    'admin_mfa_failed_attempts', 'admin_mfa_locked_until',
    'admin_mfa_session_version'
  )
ORDER BY column_name;
'@ | psql "$env:DB_ADMIN_CONNECTION_URI" -X -v ON_ERROR_STOP=1 -f -
```

3. Take a database backup with your approved backup procedure, store it outside the repository with restricted access, and verify that it can be restored. Do not continue if backup/restore verification fails.

4. Apply the migration once, before starting or exposing the new application version:

```powershell
psql "$env:DB_ADMIN_CONNECTION_URI" -X -v ON_ERROR_STOP=1 -f .\src\db\migrations\0001_admin_mfa.sql
```

5. Verify the migration before starting the application. The query must return `12`:

```powershell
psql "$env:DB_ADMIN_CONNECTION_URI" -X -v ON_ERROR_STOP=1 -c "SELECT count(*) AS mfa_columns_present FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = ANY (ARRAY['initial_admin_bootstrap_completed','admin_mfa_secret_encrypted','admin_mfa_enabled_at','admin_mfa_setup_secret_encrypted','admin_mfa_setup_token_hash','admin_mfa_setup_qr_issued_at','admin_mfa_setup_expires_at','admin_mfa_recovery_code_hashes','admin_mfa_last_counter','admin_mfa_failed_attempts','admin_mfa_locked_until','admin_mfa_session_version']);"
```

The `initial_admin_bootstrap_completed` default should be `false`; rows that existed when the migration added this column receive `true`. If the column already existed before this migration (for example, it was created separately by schema tooling), verify existing owner rows explicitly and do not assume the migration backfilled them. The migration is intended to be applied once. If it fails or the verification differs, stop and investigate; do not blindly rerun or start the application.

#### Provision the existing owner as the first Super Admin

Do this after migration verification and before exposing the new application. Independently confirm the owner's email and Firebase UID in Firebase Console. Set `INITIAL_ADMIN_EMAIL` to that exact verified email and make the UID available in the operator shell as `OWNER_FIREBASE_UID`. Do not infer either value from a browser request. Keep the app unavailable until provisioning is complete.

First inspect the existing row; it must resolve to exactly one active owner account, and the UID must match Firebase:

```powershell
@'
SELECT id, uid, email, role, status, initial_admin_bootstrap_completed
FROM public.users
WHERE lower(email) = lower(:'owner_email');
'@ | psql "$env:DB_ADMIN_CONNECTION_URI" -X -v ON_ERROR_STOP=1 -v "owner_email=$env:INITIAL_ADMIN_EMAIL" -f -
```

If it does not return exactly one row with the independently confirmed UID and expected active owner account, stop. After confirming the row, promote only that matching UID/email pair in one transaction:

```powershell
@'
BEGIN;
UPDATE public.users
SET role = 'super_admin',
    initial_admin_bootstrap_completed = true,
    updated_at = now()
WHERE uid = :'owner_uid'
  AND lower(email) = lower(:'owner_email')
  AND status = 'active'
RETURNING id, uid, email, role, status, initial_admin_bootstrap_completed;
COMMIT;
'@ | psql "$env:DB_ADMIN_CONNECTION_URI" -X -v ON_ERROR_STOP=1 -v "owner_uid=$env:OWNER_FIREBASE_UID" -v "owner_email=$env:INITIAL_ADMIN_EMAIL" -f -
```

The `UPDATE` must return exactly one row showing `super_admin`, `active`, and bootstrap completed. Otherwise stop and investigate before application startup. Keep an audit record of the operator, change ticket, target database, and returned row without recording credentials or MFA material. Never enable or reuse `INITIAL_ADMIN_EMAIL` for an unverified/non-owner identity.

#### Production environment and activation

Set these in the deployment platform's secret manager/runtime configuration, not in the client bundle or source control:

- `NODE_ENV=production`
- `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` for the runtime database connection.
- `INITIAL_ADMIN_EMAIL` set to the provisioned owner's Firebase-verified email.
- `ADMIN_MFA_ENCRYPTION_KEY` and `ADMIN_MFA_SESSION_KEY`: two different random, base64-encoded 32-byte keys. Generate them with an approved secret manager and store them without printing/logging their values. Back them up securely and keep them stable; the first encrypts stored MFA material and the second signs enrollment/session tokens. Loss or rotation of either key requires a controlled recovery plan.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` for owner inquiry email notifications.
- `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_API_VERSION`, `WHATSAPP_TEMPLATE_NAME`, and `WHATSAPP_TEMPLATE_LANGUAGE` for the official WhatsApp Business Cloud API.
- Firebase Admin Application Default Credentials: attach a dedicated service account to the runtime on Google Cloud; elsewhere, mount the credential file securely and set `GOOGLE_APPLICATION_CREDENTIALS` to its absolute path. The checked-in Firebase web config is not a server credential. Verify the Admin SDK can validate a real Firebase ID token before enabling Firebase sign-in.
- `APP_URL` and `ALLOWED_ORIGINS` for the deployed HTTPS origin(s).
- Optional `ADMIN_MFA_ISSUER` for the authenticator label.

`SQL_ADMIN_USER` and `SQL_ADMIN_PASSWORD` are for the existing Drizzle tooling only. The manual migration above uses the operator-only `DB_ADMIN_CONNECTION_URI`; neither migration credential belongs in the application runtime unless a separate operational need requires it.

The application no longer makes public application startup depend on MFA key configuration; invalid MFA configuration is logged without secret values. Missing MFA configuration or a pending migration must not grant admin access: protected admin requests still require Firebase identity, an authorized database role, and a valid server-side MFA session, and fail closed if those checks cannot run. Apply the migration and provision the owner before enabling admin use. Only after the production environment and admin setup have been independently verified should an authorized operator start or promote the application using the existing commands:

```powershell
npm run lint
npm run build
npm run start
```

At `/admin`, the provisioned administrator signs in with their authorized Google account through Firebase, scans the one-time QR with Google Authenticator (or another RFC 6238-compatible app), and confirms a six-digit code. The server encrypts the seed with AES-256-GCM, consumes each OTP counter once, and issues an eight-hour HttpOnly, Secure, SameSite=Strict MFA cookie bound to the verified Firebase session. Admin APIs enforce server-side identity, database role, and MFA; browser role checks are only presentation.

Ten recovery codes are displayed once after enrollment. The setup screen requires downloading the codes before continuing; they are never stored in browser storage and the database stores keyed hashes only. Each code is consumed atomically and starts a replacement-authenticator enrollment, revoking prior administrator sessions. If all recovery codes and the authenticator are lost, recovery must be performed out of band by an authorized operator after independently verifying the administrator's identity; the operator must clear the MFA fields and increment `admin_mfa_session_version` in a controlled database transaction. There is no email, PIN, or frontend-only bypass.

Enrollment QR sessions expire after ten minutes. Five failed code attempts lock verification for fifteen minutes using shared database state, with an additional per-process IP rate limit. The current Express IP rate limiters use in-memory stores, so counts are not shared across instances or restarts. For multi-instance production, use a shared Redis-backed `express-rate-limit` store (for example, `rate-limit-redis`) or enforce equivalent shared limits at a trusted ingress/WAF; no Redis store is currently implemented/configured. TOTP and enrollment state are not written to application logs or browser persistent storage. Signing out revokes all admin MFA sessions for that user.

## Optional Third-Party Credentials

See `.env.example` for placeholder configuration variables:
- `VITE_GOOGLE_MAPS_API_KEY`: Enables embedded Google Maps street tiles (otherwise displays a coordinate map preview with direct Google Maps links).
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: Optional remote image storage credentials.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`: Required SMTP email transport for successful contact, property, and advisor inquiry submissions; messages go to `chaudharyazharlda@gmail.com`.
- `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_API_VERSION`, `WHATSAPP_TEMPLATE_NAME`, `WHATSAPP_TEMPLATE_LANGUAGE`: Optional official WhatsApp Business Cloud API integration for alerts to `+351 920 609 986`. Create an approved template with six body placeholders in this order: visitor name, phone, email, inquiry type/subject/message, property title/reference, UTC submission timestamp. The Meta business must also be permitted to send to the owner's opted-in number. The API response confirms acceptance by Meta, not delivery receipt; when automatic delivery is unavailable or fails, users receive a prefilled click-to-chat link. Delivery receipts require a configured webhook.
- `INITIAL_ADMIN_EMAIL`: One-time initial `super_admin` bootstrap email; must be Firebase-verified. Existing production users require explicit, audited role provisioning.
- `ADMIN_MFA_ENCRYPTION_KEY`, `ADMIN_MFA_SESSION_KEY`: Required independent base64-encoded 32-byte keys in production.
- `ADMIN_MFA_ISSUER`: Optional issuer label for authenticator apps.
- `DEMO_MODE`: Optional switch for the temporary, read-only sample property catalog; production defaults to demo when unset, and explicit `false` selects database-backed routes.
- `GOOGLE_APPLICATION_CREDENTIALS`: Optional absolute path to a securely mounted Firebase Admin service-account credential outside Google Cloud; prefer an attached runtime identity on Google Cloud.
- `DB_ADMIN_CONNECTION_URI`: Operator-shell-only PostgreSQL connection URI for the documented manual migration; do not add it to application runtime configuration.

## Security Safeguards

- Server-side Firebase ID token verification, role checks, and MFA session verification for protected administrator endpoints.
- Server-enforced TOTP for admin actions, with encrypted seeds, one-time QR enrollment, replay protection, one-time hashed recovery codes, and short-lived HttpOnly MFA sessions.
- Role-based access control and ownership checks enforced on backend API handlers.
- Parameterized Drizzle ORM queries with Zod input validation.
- File upload MIME allowlist, size limit (5MB), UUID naming, and directory confinement.
- Rate limiting on API and inquiry/contact endpoints.
- Environment-based secrets and `.env.example` placeholders only.
