import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { createAuth } from './auth.mjs';
import { createCommerce } from './commerce.mjs';
import { connectStorage } from './storage.mjs';
import { createDataHandler } from './data.mjs';
import { reply } from './http.mjs';
import { serveStatic } from './static.mjs';

process.umask(0o077);
const storage = await connectStorage();
const auth = await createAuth({
  storage,
  username: process.env.ADMIN_USERNAME,
  password: process.env.ADMIN_PASSWORD,
  secureCookies: process.env.COOKIE_SECURE !== 'false',
  publicOrigin: process.env.PUBLIC_ORIGIN,
});
const commerce = createCommerce(storage, auth);
const dataHandler = createDataHandler(storage, auth, process.env.PUBLIC_ORIGIN, commerce);

const safeLogValue = value => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'string') return undefined;
  return /^[A-Za-z0-9_.:-]{1,100}$/.test(value) ? value : undefined;
};

const server = createServer(async (req, res) => {
  const requestId = randomUUID();
  let pathname = '/';
  try { pathname = new URL(req.url || '/', 'http://localhost').pathname; } catch {}
  res.setHeader('X-Request-Id', requestId);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer-when-downgrade');
  const startedAt = Date.now();
  res.once('finish', () => console.log(JSON.stringify({
    level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
    event: 'request_complete', requestId, method: req.method, path: pathname,
    status: res.statusCode, durationMs: Date.now() - startedAt,
  })));

  try {
    if (pathname === '/api/health' && req.method === 'GET') {
      await storage.health();
      return reply(res, 200, { ok: true });
    }
    if (pathname.startsWith('/api/')) {
      if (await commerce.handler(req, res)) return;
      await (pathname.startsWith('/api/auth/') ? auth.handler(req, res) : dataHandler(req, res));
      return;
    }
    await serveStatic(req, res, pathname);
  } catch (error) {
    const status = error.status || 503;
    const details = error.providerFailure || {};
    console.error(JSON.stringify({
      level: status >= 500 ? 'error' : 'warn',
      event: 'request_failed',
      requestId,
      method: req.method,
      path: pathname,
      status,
      errorCode: safeLogValue(error.message) || 'request_failed',
      ...(safeLogValue(details.provider) && { provider: safeLogValue(details.provider) }),
      ...(safeLogValue(details.stage) && { providerStage: safeLogValue(details.stage) }),
      ...(safeLogValue(details.upstreamStatus) && { upstreamStatus: safeLogValue(details.upstreamStatus) }),
      ...(safeLogValue(details.providerCode) && { providerCode: safeLogValue(details.providerCode) }),
      ...(safeLogValue(details.causeCode) && { causeCode: safeLogValue(details.causeCode) }),
      durationMs: Date.now() - startedAt,
    }));
    if (res.headersSent) res.destroy();
    else reply(res, status, { error: error.status ? error.message : 'service_unavailable', requestId });
  }
});

server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.listen(Number(process.env.PORT || 3001), '0.0.0.0');
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.close(async () => { await storage.close(); process.exit(0); }));
