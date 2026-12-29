import type { Request, Response } from 'express';
import { app } from '../server.ts';

function readRoutePath(value: unknown): string | null {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && value.every((segment) => typeof segment === 'string')) {
    return value.join('/');
  }
  return null;
}

export default function handler(req: Request, res: Response): void {
  const routePath = readRoutePath(req.query['__apiPath']);
  if (!routePath || routePath.split('/').some((segment) => segment === '.' || segment === '..')) {
    res.status(404).json({ error: 'API endpoint not found.' });
    return;
  }

  const url = new URL(req.url || '/', 'https://vercel.invalid');
  url.searchParams.delete('__apiPath');
  const query = url.searchParams.toString();
  req.url = `/api/${routePath}${query ? `?${query}` : ''}`;
  app(req, res);
}
