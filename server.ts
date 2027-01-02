import fs from 'node:fs';
import path from 'node:path';
import 'dotenv/config';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { eq, inArray } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import { agents, blogPosts, properties } from './src/db/schema.ts';
import { runSeedIfEmpty } from './src/db/seed.ts';
import { adminRoutes } from './src/routes/adminRoutes.ts';
import { adminMfaRoutes } from './src/routes/adminMfaRoutes.ts';
import { agentRoutes } from './src/routes/agentRoutes.ts';
import { propertyRoutes } from './src/routes/propertyRoutes.ts';
import { publicRoutes } from './src/routes/publicRoutes.ts';
import { uploadRoutes } from './src/routes/uploadRoutes.ts';
import { userRoutes } from './src/routes/userRoutes.ts';
import { escapeXml } from './src/utils/propertyMath.ts';
import { validateAdminMfaConfiguration } from './src/services/adminMfaCrypto.ts';
import { getDemoPropertySlugs, isDemoModeEnabled } from './src/services/demoCatalog.ts';

export const app = express();
const PORT = Number(process.env['PORT'] || 3000);
const isProd = process.env['NODE_ENV'] === 'production';

app.set('trust proxy', 1);
app.disable('x-powered-by');

// CORS configuration (exact origin matching against allowlist, APP_URL, and local dev hostnames)
const allowedOrigins = new Set(
  (process.env['ALLOWED_ORIGINS'] || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean),
);
const configuredAppUrl = (process.env['APP_URL'] || '').trim().replace(/\/+$/, '');
if (configuredAppUrl) {
  allowedOrigins.add(configuredAppUrl);
}

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      const normalized = origin.trim().replace(/\/+$/, '');
      if (allowedOrigins.has(normalized)) {
        callback(null, true);
        return;
      }
      try {
        const parsed = new URL(normalized);
        if (
          (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
          (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
        ) {
          callback(null, true);
          return;
        }
      } catch {
        // Malformed origin rejected below
      }
      callback(null, false);
    },
    credentials: true,
  }),
);

// Basic security headers (compatible with iframe preview)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Static uploaded media confinement with hardened response headers
const uploadsDir = path.resolve(process.cwd(), 'uploads');
app.use(
  '/uploads',
  (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    next();
  },
  express.static(uploadsDir, {
    dotfiles: 'deny',
    maxAge: '7d',
  }),
);

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 180,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down briefly.' },
});

const inquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Inquiry limit reached. Please try again in a few minutes.' },
});

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Upload limit reached. Please try again shortly.' },
});

app.use('/api', apiLimiter);
app.use('/api/inquiries', inquiryLimiter);
app.use('/api/contact', inquiryLimiter);
app.use('/api/uploads', uploadLimiter);

// Lazy idempotent seed triggered only on first API request (no eager boot DB probe)
let seedPromise: Promise<{ seeded: boolean }> | null = null;
app.use('/api', async (req, _res, next) => {
  if (isDemoModeEnabled() || /^\/api\/health\/?(?:\?.*)?$/.test(req.originalUrl)) {
    next();
    return;
  }
  if (!seedPromise) {
    seedPromise = runSeedIfEmpty().catch((err) => {
      console.error('Lazy seed error:', err);
      seedPromise = null;
      return { seeded: false };
    });
  }
  await seedPromise;
  next();
});

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// SEO endpoints
app.get('/robots.txt', (req, res) => {
  const baseUrl = configuredAppUrl || `${req.protocol}://${req.get('host')}`;
  res
    .type('text/plain')
    .send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /dashboard\nDisallow: /agent\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`,
    );
});

app.get('/sitemap.xml', async (req, res) => {
  const baseUrl = (configuredAppUrl || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
  const urls: Array<{ loc: string; lastmod?: string }> = [
    { loc: `${baseUrl}/` },
    { loc: `${baseUrl}/properties` },
    { loc: `${baseUrl}/services` },
    { loc: `${baseUrl}/agents` },
    { loc: `${baseUrl}/about` },
    { loc: `${baseUrl}/blog` },
    { loc: `${baseUrl}/contact` },
  ];

  if (isDemoModeEnabled()) {
    for (const property of getDemoPropertySlugs()) {
      urls.push({
        loc: `${baseUrl}/properties/${encodeURIComponent(property.slug)}`,
        lastmod: property.updatedAt.slice(0, 10),
      });
    }
  } else {
    try {
      const [propRows, agentRows, postRows] = await Promise.all([
        db
          .select({ slug: properties.slug, updatedAt: properties.updatedAt })
          .from(properties)
          .where(inArray(properties.status, ['active', 'approved']))
          .limit(500),
        db
          .select({ slug: agents.slug, updatedAt: agents.updatedAt })
          .from(agents)
          .where(eq(agents.status, 'active'))
          .limit(200),
        db
          .select({ slug: blogPosts.slug, updatedAt: blogPosts.updatedAt })
          .from(blogPosts)
          .where(eq(blogPosts.status, 'published'))
          .limit(200),
      ]);
      for (const p of propRows) {
        urls.push({ loc: `${baseUrl}/properties/${encodeURIComponent(p.slug)}`, lastmod: p.updatedAt.toISOString().slice(0, 10) });
      }
      for (const a of agentRows) {
        urls.push({ loc: `${baseUrl}/agents/${encodeURIComponent(a.slug)}`, lastmod: a.updatedAt.toISOString().slice(0, 10) });
      }
      for (const b of postRows) {
        urls.push({ loc: `${baseUrl}/blog/${encodeURIComponent(b.slug)}`, lastmod: b.updatedAt.toISOString().slice(0, 10) });
      }
    } catch (err) {
      console.error('Dynamic sitemap query fallback:', err);
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${escapeXml(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n')}
</urlset>`;
  res.type('application/xml').send(xml);
});

// REST API routes
app.use('/api', publicRoutes);
app.use('/api', propertyRoutes);
app.use('/api', userRoutes);
app.use('/api', agentRoutes);
app.use('/api', uploadRoutes);
app.use('/api/admin/mfa', adminMfaRoutes);
app.use('/api/admin', adminRoutes);

// Catch unknown /api routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Centralized error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ error: 'An unexpected server error occurred.' });
});

async function startServer() {
  if (isProd) {
    try {
      validateAdminMfaConfiguration();
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Unknown configuration error.';
      console.error('Admin MFA configuration is incomplete; public APIs will remain available:', reason);
    }
  }

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CHAUDHARY AZHAR UNIPESSOAL LDA server listening on http://localhost:${PORT}`);
  });
}

if (process.env['VERCEL'] !== '1') {
  void startServer();
}
