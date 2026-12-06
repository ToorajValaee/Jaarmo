import { createCommerce } from './commerce.mjs';
import { createServer } from 'node:http';
import { createAuth } from './auth.mjs';
import { connectStorage } from './storage.mjs';
import { createDataHandler } from './data.mjs';
import { reply } from './http.mjs';

process.umask(0o077);
const storage = await connectStorage();
const auth = await createAuth({
  storage,
  username: process.env.ADMIN_USERNAME,
  password: process.env.ADMIN_PASSWORD,
  secureCookies: process.env.COOKIE_SECURE !== 'false',
  publicOrigin: process.env.PUBLIC_ORIGIN,
});
const commerce = createCommerce(storage,auth);
const dataHandler = createDataHandler(storage,auth,process.env.PUBLIC_ORIGIN,commerce);
const server = createServer(async (req,res) => {
  try {
    if (req.url === '/api/health') { await storage.health(); return reply(res,200,{ok:true}); }
    if (await commerce.handler(req,res)) return;
    await (req.url?.startsWith('/api/auth/') ? auth.handler(req,res) : dataHandler(req,res));
  } catch(error) {
    console.error('API request failed:', error.status || 'dependency_error');
    if (res.headersSent) res.destroy(); else reply(res,error.status || 503,{error:error.status ? error.message : 'service_unavailable'});
  }
});
server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.listen(Number(process.env.PORT || 3001), '0.0.0.0');
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.close(async () => { await storage.close(); process.exit(0); }));
