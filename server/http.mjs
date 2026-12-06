export function reply(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(data));
}
export async function readBuffer(req, limit = 2 * 1024 * 1024) {
  const chunks = []; let size = 0;
  for await (const chunk of req) { size += chunk.length; if (size > limit) throw Object.assign(new Error('Request too large'), { status: 413 }); chunks.push(chunk); }
  return Buffer.concat(chunks);
}
export async function readJson(req, limit) {
  try { return JSON.parse((await readBuffer(req, limit)).toString('utf8')); }
  catch (error) { if (error.status) throw error; throw Object.assign(new Error('Invalid JSON'), { status: 400 }); }
}
export function checkOrigin(req, publicOrigin) {
  return !req.headers.origin || req.headers.origin === (publicOrigin || `http://${req.headers.host}`);
}
