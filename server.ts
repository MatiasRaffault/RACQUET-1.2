import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT ?? 3000) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const TENNISSTATS_BASE_URL = 'https://api.tennisstats.com';
const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 400;
const UPSTREAM_TIMEOUT_MS = 12_000;

const VALID_ID_RE = /^[A-Za-z0-9_-]{1,32}$/;
const ALLOWED_PERIODS = new Set([
  'last12',
  'ytd',
  'career',
  'last6',
  'all',
  '2025',
  '2026',
  '2027',
]);

interface CacheEntry {
  expiresAt: number;
  payload: unknown;
}

const responseCache = new Map<string, CacheEntry>();

function readApiKey(): string {
  return (process.env.TENNISSTATS_API_KEY ?? '').trim();
}

function getCached(cacheKey: string): unknown | undefined {
  const entry = responseCache.get(cacheKey);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(cacheKey);
    return undefined;
  }
  return entry.payload;
}

function setCached(cacheKey: string, payload: unknown): void {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (typeof oldestKey === 'string') {
      responseCache.delete(oldestKey);
    }
  }
  responseCache.set(cacheKey, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    payload,
  });
}

function parsePage(raw: unknown): number | null {
  if (raw === undefined || raw === null || raw === '') return 1;
  const str = String(raw).trim();
  if (!/^\d{1,3}$/.test(str)) return null;
  const num = Number(str);
  if (!Number.isInteger(num) || num < 1 || num > 200) return null;
  return num;
}

function parsePlayerId(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null;
  const str = String(raw).trim();
  if (!VALID_ID_RE.test(str)) return null;
  return str;
}

function parsePeriod(raw: unknown): string | null {
  if (raw === undefined || raw === null || raw === '') return 'last12';
  const str = String(raw).trim().toLowerCase();
  return ALLOWED_PERIODS.has(str) ? str : null;
}

async function handleProxyRequest(
  req: Request,
  res: Response,
  endpointPath: string,
  extraParams: Record<string, string>,
  cacheKey: string
): Promise<void> {
  const apiKey = readApiKey();
  if (!apiKey) {
    res.status(503).json({
      ok: false,
      configured: false,
      error:
        'La clave TENNISSTATS_API_KEY no está configurada en el servidor (Settings → Secrets).',
    });
    return;
  }

  const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
  if (!forceRefresh) {
    const cached = getCached(cacheKey);
    if (cached !== undefined) {
      res.setHeader('X-Cache', 'HIT');
      res.json(cached);
      return;
    }
  }

  const url = new URL(endpointPath, TENNISSTATS_BASE_URL);
  url.searchParams.set('key', apiKey);
  for (const [k, v] of Object.entries(extraParams)) {
    url.searchParams.set(k, v);
  }

  try {
    const upstream = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (!upstream.ok) {
      const safeMessage =
        upstream.status === 401 || upstream.status === 403
          ? 'La API key de TennisStats fue rechazada o no tiene permisos para este endpoint.'
          : upstream.status === 429
          ? 'Límite de cuota alcanzado en TennisStats. Intentá nuevamente en unos minutos.'
          : `TennisStats respondió con HTTP ${upstream.status}.`;
      res.status(upstream.status).json({
        ok: false,
        configured: true,
        status: upstream.status,
        error: safeMessage,
      });
      return;
    }

    const payload: unknown = await upstream.json();
    setCached(cacheKey, payload);
    res.setHeader('X-Cache', 'MISS');
    res.json(payload);
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'TimeoutError';
    res.status(isTimeout ? 504 : 502).json({
      ok: false,
      configured: true,
      error: isTimeout
        ? 'Tiempo de espera agotado al consultar TennisStats.'
        : 'No se pudo conectar con la API de TennisStats desde el servidor.',
    });
  }
}

async function createApp(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');

  // Health/configuration probe (never reveals secrets)
  app.get('/api/tennisstats/status', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      configured: Boolean(readApiKey()),
      cacheTtlMs: CACHE_TTL_MS,
      cachedEntries: responseCache.size,
    });
  });

  app.get('/api/tennisstats/player-list', async (req: Request, res: Response) => {
    const page = parsePage(req.query.page);
    if (page === null) {
      res.status(400).json({ ok: false, error: 'Parámetro page inválido (debe ser un entero entre 1 y 200).' });
      return;
    }
    await handleProxyRequest(
      req,
      res,
      '/player-list',
      { page: String(page) },
      `player-list:${page}`
    );
  });

  app.get('/api/tennisstats/player-details', async (req: Request, res: Response) => {
    const id = parsePlayerId(req.query.id);
    if (!id) {
      res.status(400).json({ ok: false, error: 'Parámetro id de jugador inválido.' });
      return;
    }
    await handleProxyRequest(
      req,
      res,
      '/player-details',
      { player_id: id },
      `player-details:${id}`
    );
  });

  app.get('/api/tennisstats/player-stats', async (req: Request, res: Response) => {
    const id = parsePlayerId(req.query.id);
    if (!id) {
      res.status(400).json({ ok: false, error: 'Parámetro id de jugador inválido.' });
      return;
    }
    const period = parsePeriod(req.query.period);
    if (!period) {
      res.status(400).json({ ok: false, error: 'Parámetro period inválido.' });
      return;
    }
    await handleProxyRequest(
      req,
      res,
      '/player-stats',
      { player_id: id, period },
      `player-stats:${id}:${period}`
    );
  });

  app.get('/api/tennisstats/upcoming-matches', async (req: Request, res: Response) => {
    await handleProxyRequest(
      req,
      res,
      '/upcoming-matches-list',
      {},
      'upcoming-matches'
    );
  });

  // Unknown API routes return clean JSON 404 instead of SPA index.html
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ ok: false, error: 'Ruta API no encontrada.' });
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    const indexPath = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build dist/index.html no encontrado.');
      }
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[Racquet] Servidor listo en http://0.0.0.0:${PORT} (TennisStats API key ${
        readApiKey() ? 'configurada' : 'pendiente en TENNISSTATS_API_KEY'
      })`
    );
  });
}

createApp().catch((err: unknown) => {
  console.error('[Racquet] Error iniciando el servidor:', err);
  process.exit(1);
});
