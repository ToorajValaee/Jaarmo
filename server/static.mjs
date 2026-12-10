import { createReadStream, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';

const root = resolve('/app/dist');
const types = { '.css': 'text/css; charset=utf-8', '.gif': 'image/gif', '.html': 'text/html; charset=utf-8', '.ico': 'image/x-icon', '.jpeg': 'image/jpeg', '.jpg': 'image/jpeg', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff': 'font/woff', '.woff2': 'font/woff2' };

export async function serveStatic(req, res, pathname) {
  if (!['GET', 'HEAD'].includes(req.method)) return send(res, 405, 'Method Not Allowed');
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return send(res, 400, 'Bad Request'); }
  const relative = decoded.replace(/^\/+/, '');
  const candidate = resolve(root, relative || 'index.html');
  if (candidate !== root && !candidate.startsWith(root + sep)) return send(res, 404, 'Not Found');
  let file = candidate;
  try { if (!statSync(file).isFile()) file = resolve(root, 'index.html'); }
  catch {
    if (/\.[^/]+$/.test(relative)) return send(res, 404, 'Not Found');
    file = resolve(root, 'index.html');
  }
  try {
    const info = statSync(file);
    const ext = file.slice(file.lastIndexOf('.')).toLowerCase();
    res.statusCode = 200;
    res.setHeader('Content-Type', types[ext] || 'application/octet-stream');
    res.setHeader('Content-Length', info.size);
    res.setHeader('Cache-Control', file.endsWith('/index.html') || file === resolve(root, 'index.html') ? 'no-cache' : 'public, max-age=31536000, immutable');
    if (req.method === 'HEAD') return res.end();
    createReadStream(file).pipe(res);
  } catch { send(res, 404, 'Not Found'); }
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(body);
}
