# CHAUDHAR AZHAR UNIPESSOAL LDA — Full-Stack Real Estate Marketplace

CHAUDHAR AZHAR UNIPESSOAL LDA is a full-stack residential and commercial real estate marketplace built with React, TypeScript, Vite, Tailwind CSS, Express.js, Drizzle ORM, Cloud SQL PostgreSQL, and Firebase Authentication.

## Core Modules

- **Public Website**: Homepage with hero search, Featured & Latest listings, Categories, Popular Locations, Agents directory & profiles, Property Details (gallery, specs, amenities, location preview, mortgage calculator, WhatsApp/Call links, inquiry form, reviews), About Us (CMS-editable), Blog, and Contact Us.
- **Customer Dashboard (`/dashboard`)**: Saved Favorites, Inquiry history with advisor responses, Side-by-side Property Comparison (up to 4), Recently Viewed, Saved Search Alerts, Notifications, and Profile management.
- **Agent & Owner Portal (`/agent`)**: Multi-step 7-step property submission wizard (with image file uploads up to 5MB), listing edit/delete, view/favorite analytics, inquiry responses, and public advisor profile editor.
- **Admin Console (`/admin`)**: Real-time PostgreSQL overview metrics & Recharts analytics, property approvals/rejections with reasons, featured/verified toggles, Categories, Locations, Agents, Users & Roles (RBAC), Inquiries, Reviews, Testimonials, Blog posts, Broadcast Notifications, Website Content CMS, and Audit Logs.

## Development & Production Scripts

```bash
npm run dev      # Starts Express + Vite middleware on http://localhost:3000
npm run build    # Builds client bundle into dist/
npm run start    # Starts production Express server serving dist/ and /api/*
npm run lint     # Runs TypeScript type checking
```

## Database

Schema lives in `src/db/schema.ts` (23 normalized PostgreSQL tables via Drizzle ORM). Seeding runs lazily and idempotently on first API request (`src/db/seed.ts`).

## Optional Third-Party Credentials

See `.env.example` for placeholder configuration variables:
- `VITE_GOOGLE_MAPS_API_KEY`: Enables embedded Google Maps street tiles (otherwise displays a coordinate map preview with direct Google Maps links).
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: Optional remote image storage credentials.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`: Optional SMTP email transport for inquiry notifications.
- `INITIAL_ADMIN_EMAIL`: Email automatically assigned `super_admin` on verified Firebase sign-in.

## Security Safeguards

- Server-side Firebase ID token verification on every protected route.
- Role-based access control and ownership checks enforced on backend API handlers.
- Parameterized Drizzle ORM queries with Zod input validation.
- File upload MIME allowlist, size limit (5MB), UUID naming, and directory confinement.
- Rate limiting on API and inquiry/contact endpoints.
- Environment-based secrets and `.env.example` placeholders only.
