# REST API Reference

Base URL: `/api`

## Public Endpoints
- `GET /api/health` — Server health check
- `GET /api/categories` — Active property categories with listing counts
- `GET /api/locations` — Locations with listing counts
- `GET /api/amenities` — Amenity master list
- `GET /api/agents` — Active advisor directory (`?featured=true`)
- `GET /api/agents/:idOrSlug` — Advisor profile, active listings, reviews
- `GET /api/testimonials` — Active testimonials
- `GET /api/blog` / `GET /api/blog/:slug` — Published articles
- `GET /api/settings/public` — Public CMS brand, hero, about, and SEO settings
- `POST /api/inquiries` — Submit property or agent inquiry (rate limited); business email notification is required for success, while WhatsApp status (`accepted`, `not_configured`, or `failed`) is returned separately. When automatic WhatsApp delivery is unavailable or fails, `notifications.whatsappFallbackUrl` contains a prefilled click-to-chat link.
- `POST /api/contact` — Submit contact form message (rate limited); accepts a `website` honeypot field, sends the inquiry to the business email, and returns delivery status for email and WhatsApp. `accepted` indicates the WhatsApp API accepted the message; delivery receipts are not configured. If automatic WhatsApp delivery is unavailable or fails, the response includes `notifications.whatsappFallbackUrl`. If the API/database fails before handling notification delivery, the browser forms generate a prefilled click-to-chat fallback locally.

## Properties
- `GET /api/properties` — Paginated search & filters (`q`, `listingType`, `category`, `location`, `minPrice`, `maxPrice`, `minArea`, `maxArea`, `bedrooms`, `bathrooms`, `furnishing`, `verified`, `featured`, `sort`, `page`, `pageSize`)
- `GET /api/properties/featured` — Featured active listings
- `GET /api/properties/:idOrSlug` — Full property details, images, amenities, similar listings, reviews
- `POST /api/properties` *(Auth)* — Create listing (enters `pending` for non-admins)
- `PUT /api/properties/:id` *(Auth + Owner/Admin)* — Update listing
- `DELETE /api/properties/:id` *(Auth + Owner/Admin)* — Delete listing
- `POST /api/properties/:id/reviews` *(Auth)* — Submit property review
- `POST /api/uploads/image` *(Auth)* — Multipart image upload (JPEG/PNG/WebP, max 5MB)

## Customer Dashboard *(Auth)*
- `GET /api/auth/me` & `PUT /api/auth/profile`
- `GET /api/dashboard/overview`
- `GET /api/favorites`, `POST /api/favorites/:propertyId`, `DELETE /api/favorites/:propertyId`
- `GET /api/compare`, `POST /api/compare/:propertyId`, `DELETE /api/compare/:propertyId`
- `GET /api/recently-viewed`
- `GET /api/inquiries`
- `GET /api/alerts`, `POST /api/alerts`, `DELETE /api/alerts/:id`
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all`

## Agent Portal *(Auth)*
- `GET /api/agent/overview`
- `GET /api/agent/properties`
- `GET /api/agent/inquiries`
- `PATCH /api/agent/inquiries/:id/respond`
- `PUT /api/agent/profile`

## Admin Console *(Auth + `admin` / `super_admin`)*
- `GET /api/admin/mfa/status` — Read enrollment and current MFA session status
- `POST /api/admin/mfa/setup` — Start a 10-minute authenticator enrollment
- `GET /api/admin/mfa/setup/qr` — Retrieve the enrollment QR once in the authenticated setup session
- `POST /api/admin/mfa/setup/verify` — Verify the first six-digit OTP and display recovery codes once
- `POST /api/admin/mfa/verify` — Verify a six-digit OTP and establish an HttpOnly admin session
- `POST /api/admin/mfa/recovery/setup` — Consume one recovery code and require enrollment of a replacement authenticator
- `POST /api/admin/mfa/session/logout` *(Auth)* — Clear cookies and revoke the user's outstanding administrator MFA sessions
- `GET /api/admin/dashboard`
- `GET /api/admin/properties`, `PATCH /api/admin/properties/:id/approve`, `PATCH /api/admin/properties/:id/reject`, `PATCH /api/admin/properties/:id/flags`
- `GET/POST/DELETE /api/admin/categories`
- `GET/POST/DELETE /api/admin/locations`
- `GET/POST/PATCH /api/admin/agents`
- `GET/PATCH /api/admin/users` (`super_admin` required to assign admin roles)
- `GET/PATCH /api/admin/inquiries`
- `GET/PATCH /api/admin/reviews`
- `GET/POST/DELETE /api/admin/testimonials`
- `GET/POST/DELETE /api/admin/blog`
- `POST /api/admin/notifications/broadcast`
- `GET/PUT /api/admin/settings/:key`
- `GET /api/admin/audit-logs`

Every MFA endpoint requires a valid Firebase identity token; status, setup, verification, and recovery also require an admin or super-admin role. Admin console endpoints require both that identity token and an unexpired, server-signed MFA session cookie. Admin-only overrides on property and inquiry routes use the same MFA check. MFA session cookies are HttpOnly, SameSite=Strict, Secure in production, bound to the Firebase auth session, and expire after eight hours. Logout revokes all outstanding administrator MFA sessions for that user. Setup QR access expires after ten minutes and can be delivered once. Recovery codes are returned only by successful enrollment, stored as keyed hashes, and consumed atomically during recovery.
