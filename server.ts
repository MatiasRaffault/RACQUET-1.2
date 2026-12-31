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
const RANKINGS_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const PLAYER_DETAILS_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 1500;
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

const CACHE_DIR = path.resolve(__dirname, '.cache');
const CACHE_FILE = path.join(CACHE_DIR, 'tennisstats-cache.json');
const MAX_UPSTREAM_CONCURRENCY = 3;

const responseCache = new Map<string, CacheEntry>();
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let rateLimitUntilMs = 0;
let activeUpstreamRequests = 0;
const upstreamQueue: Array<() => void> = [];

function loadCacheFromDisk(): void {
  try {
    if (!fs.existsSync(CACHE_FILE)) return;
    const raw = fs.readFileSync(CACHE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, CacheEntry>;
    const now = Date.now();
    for (const [key, entry] of Object.entries(parsed)) {
      if (
        entry &&
        typeof entry === 'object' &&
        typeof entry.expiresAt === 'number' &&
        entry.expiresAt > now
      ) {
        responseCache.set(key, entry);
      }
    }
  } catch {
    // Ignore corrupted cache file; start fresh
  }
}

function schedulePersistCache(): void {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      const now = Date.now();
      const obj: Record<string, CacheEntry> = {};
      for (const [key, entry] of responseCache.entries()) {
        if (entry.expiresAt > now) obj[key] = entry;
      }
      fs.mkdirSync(CACHE_DIR, { recursive: true });
      fs.writeFile(CACHE_FILE, JSON.stringify(obj), 'utf8', () => {});
    } catch {
      // Non-fatal cache persistence failure
    }
  }, 500);
}

loadCacheFromDisk();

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

function setCached(cacheKey: string, payload: unknown, ttlMs = CACHE_TTL_MS): void {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (typeof oldestKey === 'string') {
      responseCache.delete(oldestKey);
    }
  }
  responseCache.set(cacheKey, {
    expiresAt: Date.now() + ttlMs,
    payload,
  });
  schedulePersistCache();
}

async function withUpstreamSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (activeUpstreamRequests >= MAX_UPSTREAM_CONCURRENCY) {
    await new Promise<void>((resolve) => upstreamQueue.push(resolve));
  }
  activeUpstreamRequests++;
  try {
    return await fn();
  } finally {
    activeUpstreamRequests--;
    const next = upstreamQueue.shift();
    if (next) next();
  }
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

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchUpstreamWithRetry(url: URL, attempts = 1): Promise<globalThis.Response> {
  if (Date.now() < rateLimitUntilMs) {
    return new Response(
      JSON.stringify({ message: 'Rate limited cooldown active' }),
      { status: 429, headers: { 'Content-Type': 'application/json' } }
    );
  }

  return withUpstreamSlot(async () => {
    if (Date.now() < rateLimitUntilMs) {
      return new Response(
        JSON.stringify({ message: 'Rate limited cooldown active' }),
        { status: 429, headers: { 'Content-Type': 'application/json' } }
      );
    }

    let lastRes: globalThis.Response | null = null;
    for (let i = 0; i <= attempts; i++) {
      const res = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });
      if (res.ok) return res;
      lastRes = res;
      if (res.status === 429) {
        const retryAfterRaw = Number(res.headers.get('retry-after') ?? '');
        const cooldownMs =
          Number.isFinite(retryAfterRaw) && retryAfterRaw > 0
            ? Math.min(60_000, Math.round(retryAfterRaw * 1000))
            : 15_000;
        rateLimitUntilMs = Math.max(rateLimitUntilMs, Date.now() + cooldownMs);
        return res;
      }
      if ((res.status === 502 || res.status === 503) && i < attempts) {
        await sleep(600);
        continue;
      }
      return res;
    }
    return lastRes!;
  });
}

async function handleProxyRequest(
  req: Request,
  res: Response,
  endpointPath: string,
  extraParams: Record<string, string>,
  cacheKey: string,
  ttlMs = CACHE_TTL_MS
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
    const upstream = await fetchUpstreamWithRetry(url);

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
    setCached(cacheKey, payload, ttlMs);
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

  app.get('/api/tennisstats/player-rankings', async (req: Request, res: Response) => {
    const tourRaw = String(req.query.tour ?? '').trim().toLowerCase();
    if (tourRaw !== 'atp' && tourRaw !== 'wta') {
      res.status(400).json({ ok: false, error: 'Parámetro tour inválido (debe ser atp o wta).' });
      return;
    }
    const typeRaw = String(req.query.type ?? 'single').trim().toLowerCase();
    const safeType = typeRaw === 'double' ? 'double' : 'single';
    await handleProxyRequest(
      req,
      res,
      '/player-rankings',
      { tour: tourRaw, type: safeType },
      `player-rankings:${tourRaw}:${safeType}`,
      RANKINGS_CACHE_TTL_MS
    );
  });

  app.get('/api/tennisstats/matches-list', async (req: Request, res: Response) => {
    const playerId = parsePlayerId(req.query.player_id ?? req.query.id);
    const page = parsePage(req.query.page) ?? 1;
    const params: Record<string, string> = { page: String(page) };
    if (playerId) params.player_id = playerId;
    await handleProxyRequest(
      req,
      res,
      '/matches-list',
      params,
      `matches-list:${playerId ?? 'all'}:${page}`
    );
  });

  app.get('/api/tennisstats/match-details', async (req: Request, res: Response) => {
    const eventId = parsePlayerId(req.query.event_id ?? req.query.id);
    if (!eventId) {
      res.status(400).json({ ok: false, error: 'Parámetro event_id inválido.' });
      return;
    }
    await handleProxyRequest(
      req,
      res,
      '/match-details',
      { event_id: eventId },
      `match-details:${eventId}`
    );
  });

  app.get('/api/tennisstats/player-match-history', async (req: Request, res: Response) => {
    const apiKey = readApiKey();
    if (!apiKey) {
      res.status(503).json({
        ok: false,
        configured: false,
        error: 'La clave TENNISSTATS_API_KEY no está configurada en el servidor.',
      });
      return;
    }
    const playerId = parsePlayerId(req.query.player_id ?? req.query.id);
    if (!playerId) {
      res.status(400).json({ ok: false, error: 'Parámetro player_id inválido.' });
      return;
    }
    const rawLimit = Number(req.query.limit ?? 25);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(30, Math.floor(rawLimit))) : 25;
    const mode = String(req.query.mode ?? 'full').trim().toLowerCase() === 'lite' ? 'lite' : 'full';
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';

    const historyCacheKey = `player-match-history:${playerId}:${limit}:${mode}`;
    if (!forceRefresh) {
      const cachedHistory = getCached(historyCacheKey);
      if (cachedHistory !== undefined) {
        res.setHeader('X-Cache', 'HIT');
        res.json(cachedHistory);
        return;
      }
      // A cached full history satisfies lite requests too with zero extra upstream calls
      if (mode === 'lite') {
        const cachedFull = getCached(`player-match-history:${playerId}:${limit}:full`);
        if (cachedFull !== undefined) {
          res.setHeader('X-Cache', 'HIT');
          res.json(cachedFull);
          return;
        }
      }
    }

    const fetchUpstreamJson = async (
      endpointPath: string,
      extraParams: Record<string, string>,
      cacheKey: string,
      ttlMs = CACHE_TTL_MS
    ): Promise<Record<string, unknown>> => {
      if (!forceRefresh) {
        const hit = getCached(cacheKey);
        if (hit && typeof hit === 'object') return hit as Record<string, unknown>;
      }
      const url = new URL(endpointPath, TENNISSTATS_BASE_URL);
      url.searchParams.set('key', apiKey);
      for (const [k, v] of Object.entries(extraParams)) url.searchParams.set(k, v);
      const upstream = await fetchUpstreamWithRetry(url);
      if (!upstream.ok) {
        throw new Error(`TennisStats respondió HTTP ${upstream.status} en ${endpointPath}.`);
      }
      const payload = (await upstream.json()) as Record<string, unknown>;
      setCached(cacheKey, payload, ttlMs);
      return payload;
    };

    try {
      const listRes = await fetchUpstreamJson(
        '/matches-list',
        { player_id: playerId, page: '1' },
        `matches-list:${playerId}:1`,
        CACHE_TTL_MS
      );

      const flattenMatches = (raw: unknown): Array<Record<string, unknown>> => {
        if (!Array.isArray(raw)) return [];
        const out: Array<Record<string, unknown>> = [];
        for (const grp of raw) {
          if (!grp || typeof grp !== 'object') continue;
          const g = grp as Record<string, unknown>;
          if (Array.isArray(g.matches)) {
            for (const m of g.matches) {
              if (m && typeof m === 'object') out.push(m as Record<string, unknown>);
            }
          } else {
            out.push(g);
          }
        }
        return out;
      };

      const isExhibitionName = (name: unknown): boolean => {
        const s = String(name ?? '').toLowerCase();
        return (
          s.includes('exhibition') ||
          s.includes('six kings') ||
          s.includes('laver cup') ||
          s.includes('tie break tens') ||
          s.includes('diriyah') ||
          s.includes('kooyong')
        );
      };

      const rawPage1 = flattenMatches(listRes.data);
      const finishedSingles = rawPage1
        .filter((m) => {
          const type = String(m.match_type ?? '').toLowerCase();
          const status = String(m.event_status ?? m.event_eta ?? '').toUpperCase();
          return type === 'single' && status === 'FINISHED' && m.id != null;
        })
        .sort((a, b) => Number(b.unix_start_time ?? 0) - Number(a.unix_start_time ?? 0));

      const officialCandidates = finishedSingles.filter((m) => !isExhibitionName(m.tournament_name));
      const exhibitionCandidates = finishedSingles
        .filter((m) => isExhibitionName(m.tournament_name))
        .slice(0, 3);

      const selectedOfficial = officialCandidates.slice(0, limit);
      const events: Array<Record<string, unknown>> = [];
      const CHUNK_SIZE = 3;
      const DETAILS_TTL_MS = 60 * 60 * 1000;

      if (mode === 'lite') {
        // Lite mode: reuse any already-cached match-details (0 extra upstream calls) for Top Index streaks
        for (const m of selectedOfficial) {
          const eventId = String(m.id);
          const cachedDetail = getCached(`match-details:${eventId}`) as Record<string, unknown> | undefined;
          const detailData =
            cachedDetail &&
            typeof cachedDetail === 'object' &&
            cachedDetail.data &&
            typeof cachedDetail.data === 'object' &&
            !Array.isArray(cachedDetail.data)
              ? (cachedDetail.data as Record<string, unknown>)
              : null;
          events.push(detailData ? { ...m, ...detailData } : m);
        }
      } else {
        for (let i = 0; i < selectedOfficial.length; i += CHUNK_SIZE) {
          const chunk = selectedOfficial.slice(i, i + CHUNK_SIZE);
          const enrichedChunk = await Promise.all(
            chunk.map(async (m) => {
              const eventId = String(m.id);
              try {
                const details = await fetchUpstreamJson(
                  '/match-details',
                  { event_id: eventId },
                  `match-details:${eventId}`,
                  DETAILS_TTL_MS
                );
                const detailData =
                  details.data && typeof details.data === 'object' && !Array.isArray(details.data)
                    ? (details.data as Record<string, unknown>)
                    : null;
                if (detailData) {
                  return { ...m, ...detailData };
                }
              } catch {
                // Keep base match summary even if a single match detail fails
              }
              return m;
            })
          );
          events.push(...enrichedChunk);
        }
      }

      const resolveHistoricalRank = (
        rankingHistory: unknown,
        matchStartSec: number
      ): number | null => {
        if (!Array.isArray(rankingHistory) || rankingHistory.length === 0) return null;
        const entries: Array<{ ts: number; rank: number }> = [];
        for (const item of rankingHistory) {
          if (!item || typeof item !== 'object') continue;
          const obj = item as Record<string, unknown>;
          const ts = Number(obj.timestamp);
          const rank = Number(obj.rank);
          if (Number.isFinite(ts) && ts > 0 && Number.isFinite(rank) && rank > 0) {
            entries.push({ ts, rank: Math.round(rank) });
          }
        }
        if (entries.length === 0) return null;
        if (!Number.isFinite(matchStartSec) || matchStartSec <= 0) {
          entries.sort((a, b) => b.ts - a.ts);
          return entries[0].rank;
        }
        let bestBefore: { ts: number; rank: number } | null = null;
        let nearest: { diff: number; rank: number } | null = null;
        for (const entry of entries) {
          if (entry.ts <= matchStartSec) {
            if (!bestBefore || entry.ts > bestBefore.ts) bestBefore = entry;
          }
          const diff = Math.abs(entry.ts - matchStartSec);
          if (!nearest || diff < nearest.diff) {
            nearest = { diff, rank: entry.rank };
          }
        }
        return bestBefore ? bestBefore.rank : nearest ? nearest.rank : null;
      };

      // Resolve unique opponent details (24h cached) to attach real rank at match date, name & country
      const uniqueOppIds = new Set<string>();
      for (const ev of [...events, ...exhibitionCandidates]) {
        const homeId = ev.home_player1_id != null ? String(ev.home_player1_id) : '';
        const awayId = ev.away_player1_id != null ? String(ev.away_player1_id) : '';
        const oppId = homeId === playerId ? awayId : awayId === playerId ? homeId : '';
        if (oppId && VALID_ID_RE.test(oppId)) uniqueOppIds.add(oppId);
      }

      const oppDetailsMap = new Map<string, Record<string, unknown>>();
      const oppIdList = Array.from(uniqueOppIds);
      if (mode === 'lite') {
        // Only enrich from already-cached opponent details in lite mode (zero extra upstream calls)
        for (const oppId of oppIdList) {
          const det = getCached(`player-details:${oppId}`) as Record<string, unknown> | undefined;
          const d =
            det &&
            det.data &&
            typeof det.data === 'object' &&
            !Array.isArray(det.data)
              ? (det.data as Record<string, unknown>)
              : null;
          if (d && Number(d.id) !== 0) {
            oppDetailsMap.set(oppId, d);
          }
        }
      } else {
        for (let i = 0; i < oppIdList.length; i += CHUNK_SIZE) {
          const chunk = oppIdList.slice(i, i + CHUNK_SIZE);
          await Promise.all(
            chunk.map(async (oppId) => {
              try {
                const det = await fetchUpstreamJson(
                  '/player-details',
                  { player_id: oppId },
                  `player-details:${oppId}`,
                  PLAYER_DETAILS_CACHE_TTL_MS
                );
                const d =
                  det.data && typeof det.data === 'object' && !Array.isArray(det.data)
                    ? (det.data as Record<string, unknown>)
                    : null;
                if (d && Number(d.id) !== 0) {
                  oppDetailsMap.set(oppId, d);
                }
              } catch {
                // Keep match record without opponent historical rank if details call fails
              }
            })
          );
        }
      }

      const enrichWithOpponentMeta = (ev: Record<string, unknown>): Record<string, unknown> => {
        const homeId = ev.home_player1_id != null ? String(ev.home_player1_id) : '';
        const awayId = ev.away_player1_id != null ? String(ev.away_player1_id) : '';
        const oppId = homeId === playerId ? awayId : awayId === playerId ? homeId : '';
        const opp = oppId ? oppDetailsMap.get(oppId) : undefined;
        if (!opp) return ev;
        const matchStartSec = Number(ev.unix_start_time ?? 0);
        const rankAtMatch = resolveHistoricalRank(opp.single_player_ranking, matchStartSec);
        const oppNameRaw = typeof opp.player_name === 'string' ? opp.player_name.trim() : '';
        const oppName = oppNameRaw && oppNameRaw.toUpperCase() !== 'NULL' ? oppNameRaw : null;
        const oppCountryIso =
          typeof opp.country_iso === 'string' && opp.country_iso.trim()
            ? opp.country_iso.trim().toLowerCase()
            : null;
        return {
          ...ev,
          ...(rankAtMatch !== null ? { opponent_rank_at_match: rankAtMatch } : {}),
          ...(oppName ? { opponent_name: oppName } : {}),
          ...(oppCountryIso ? { opponent_country_iso: oppCountryIso } : {}),
        };
      };

      const enrichedEvents = events.map(enrichWithOpponentMeta);
      const enrichedExhibitions = exhibitionCandidates.map(enrichWithOpponentMeta);

      const payload = {
        success: true,
        playerId,
        totalAvailable: Number((listRes.pager as Record<string, unknown> | undefined)?.total_results ?? finishedSingles.length),
        events: enrichedEvents,
        exhibitions: enrichedExhibitions,
      };
      setCached(historyCacheKey, payload, CACHE_TTL_MS);
      res.setHeader('X-Cache', 'MISS');
      res.json(payload);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo cargar el historial de partidos desde TennisStats.';
      const isRateLimited = msg.includes('HTTP 429');
      res.status(isRateLimited ? 429 : 502).json({
        ok: false,
        configured: true,
        status: isRateLimited ? 429 : 502,
        error: isRateLimited
          ? 'Límite de cuota alcanzado en TennisStats. Intentá nuevamente en unos minutos.'
          : msg,
      });
    }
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
