import { randomBytes, scrypt as scryptCallback, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { reply, readJson, checkOrigin } from './http.mjs';
const scrypt = promisify(scryptCallback);
const digest = value => createHash('sha256').update(value).digest('hex');
const lifetime = 8 * 60 * 60;
const normalize = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
export async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return `${salt}:${(await scrypt(password, salt, 64)).toString('hex')}`;
}
async function verify(password, encoded) {
  if (typeof password !== 'string' || password.length > 1024) return false;
  const [salt, expected] = encoded.split(':');
  return timingSafeEqual(await scrypt(password, salt, 64), Buffer.from(expected, 'hex'));
}
export async function createAuth({ storage, username, password, secureCookies = true, publicOrigin }) {
  if (!await storage.getAdmin()) {
    if (!normalize(username) || !password || password.length > 1024) throw new Error('Initial admin credentials required');
    await storage.initAdmin(normalize(username), await hashPassword(password));
  }
  const cookieName = secureCookies ? '__Host-jaarmo_session' : 'jaarmo_session';
  const cookie = (token, age) => `${cookieName}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${secureCookies ? '; Secure' : ''}`;
  const getHash = req => {
    const token = (req.headers.cookie || '').split(';').map(p => p.trim()).find(p => p.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
    return token && /^[a-f0-9]{64}$/.test(token) ? digest(token) : '';
  };
  const authenticated = async req => {
    const hash = getHash(req);
    const session = hash && await storage.getSession(hash);
    const admin = session && await storage.getAdmin();
    return Boolean(admin && session.version === admin.version);
  };
  const issue = async (res, version) => {
    const token = randomBytes(32).toString('hex');
    await storage.setSession(digest(token), version, lifetime);
    res.setHeader('Set-Cookie', cookie(token, lifetime));
  };
  const handler = async (req, res) => {
    const path = req.url?.split('?')[0];
    if (path === '/api/auth/session' && req.method === 'GET') {
      const valid = await authenticated(req); return reply(res, valid ? 200 : 401, { authenticated: valid });
    }
    if (!['/api/auth/login', '/api/auth/logout', '/api/auth/credentials'].includes(path)) return reply(res, 404, { error: 'not_found' });
    if (req.method !== 'POST') return reply(res, 405, { error: 'method_not_allowed' });
    if (!req.headers['content-type']?.startsWith('application/json') || !checkOrigin(req, publicOrigin)) return reply(res, 403, { error: 'forbidden' });
    if (path !== '/api/auth/login' && !await authenticated(req)) return reply(res, 401, { error: 'unauthorized' });
    if (path === '/api/auth/logout') {
      await storage.deleteSession(getHash(req)); res.setHeader('Set-Cookie', cookie('', 0)); return reply(res, 200, { ok: true });
    }
    if (!await storage.attempt(`${path}:${req.headers['x-real-ip'] || req.socket.remoteAddress}`)) {
      res.setHeader('Retry-After', '900'); return reply(res, 429, { error: 'too_many_attempts' });
    }
    const data = await readJson(req, 8192);
    if (!data || typeof data !== 'object') return reply(res, 400, { error: 'invalid_request' });
    const admin = await storage.getAdmin();
    if (path === '/api/auth/login') {
      const valid = await verify(data.password, admin.password_hash);
      if (normalize(data.username) !== admin.username || !valid || (await storage.getAdmin()).version !== admin.version) return reply(res, 401, { error: 'invalid_credentials' });
      if (getHash(req)) await storage.deleteSession(getHash(req));
      await issue(res, admin.version); return reply(res, 200, { authenticated: true });
    }
    if (!await verify(data.currentPassword, admin.password_hash)) return reply(res, 401, { error: 'invalid_credentials' });
    const name = normalize(data.username);
    if (!name || name.length > 100 || typeof data.password !== 'string' || data.password.length < 12 || data.password.length > 1024) return reply(res, 400, { error: 'invalid_credentials_format' });
    const changed = await storage.rotateAdmin(name, await hashPassword(data.password), admin.password_hash);
    if (!changed) return reply(res, 409, { error: 'credentials_changed' });
    await issue(res, changed.version); return reply(res, 200, { ok: true });
  };
  return { authenticated, handler };
}
