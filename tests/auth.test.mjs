import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createAuth } from '../server/auth.mjs';

const initial = { username: 'owner', password: 'initial password 123' };
async function fixture(t, secureCookies = false) {
  const sessions=new Map(), attempts=new Map();
  const store={
    admin:null, async getAdmin(){ return this.admin && {...this.admin}; },
    async initAdmin(username,password_hash){ if(!this.admin) this.admin={username,password_hash,version:1}; },
    async rotateAdmin(username,password_hash,previous){ if(this.admin.password_hash!==previous) return null; this.admin={username,password_hash,version:this.admin.version+1}; return {version:this.admin.version}; },
    async getSession(key){const item=sessions.get(key);return item && item.expires>Date.now()?item:null;},
    async setSession(key,version,ttl){sessions.set(key,{version,expires:Date.now()+ttl*1000});},
    async deleteSession(key){sessions.delete(key);},
    async attempt(key){const count=(attempts.get(key)||0)+1;attempts.set(key,count);return count<=10;},
  };
  let auth;
  let server;
  let base;
  const start = async (credentials = initial) => {
    auth = await createAuth({ storage:store, ...credentials, secureCookies, publicOrigin: 'https://jaarmo.test' });
    server = createServer((req,res)=>auth.handler(req,res).catch(error=>{res.writeHead(error.status||500,{'Content-Type':'application/json'});res.end('{}');}));
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
  };
  const stop = async () => { await new Promise(resolve => server.close(resolve)); };
  await start();
  t.after(async () => { await stop(); });
  return {
    store, expireSessions:()=>sessions.clear(),
    restart: async () => { await stop(); await start({ username: 'different-env', password: 'changed env password' }); },
    request: (path, body, cookie, origin = 'https://jaarmo.test') => fetch(base + '/api/auth/' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json', Origin: origin }), ...(cookie ? { Cookie: cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  };
}
const getCookie = response => response.headers.get('set-cookie').split(';')[0];

test('database login, rotation, revocation and persistence', async t => {
  const f = await fixture(t);
  assert.equal((await f.request('session')).status, 401);
  assert.equal((await f.request('login', { username: 'admin', password: 'admin' })).status, 401);
  assert.equal((await f.request('login', { ...initial, password: 'wrong' })).status, 401);
  assert.equal((await f.request('login', { ...initial, username: 'wrong' })).status, 401);
  const login = await f.request('login', initial);
  assert.equal(login.status, 200);
  assert.match(login.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  const cookie = getCookie(login);
  const second = getCookie(await f.request('login', initial));
  assert.equal((await f.request('session', undefined, cookie)).status, 200);
  const next = { username: 'new-owner', password: 'new password 456!' };
  assert.equal((await f.request('credentials', { ...next, currentPassword: initial.password })).status, 401);
  assert.equal((await f.request('credentials', { ...next, currentPassword: 'wrong' }, cookie)).status, 401);
  assert.equal((await f.request('credentials', { ...next, password: 'short', currentPassword: initial.password }, cookie)).status, 400);
  const update = await f.request('credentials', { ...next, currentPassword: initial.password }, cookie);
  assert.equal(update.status, 200);
  const newCookie = getCookie(update);
  assert.equal((await f.request('session', undefined, cookie)).status, 401);
  assert.equal((await f.request('session', undefined, second)).status, 401);
  assert.equal((await f.request('session', undefined, newCookie)).status, 200);
  assert.equal((await f.request('login', initial)).status, 401);
  assert.equal((await f.request('login', next)).status, 200);
  await f.restart();
  assert.equal((await f.request('login', next)).status, 200);
  assert.equal((await f.request('login', initial)).status, 401);
  assert.equal((await f.request('session', undefined, newCookie)).status, 200);
  assert.equal((await f.request('logout', {}, newCookie)).status, 200);
  assert.equal((await f.request('session', undefined, newCookie)).status, 401);
  assert.match(f.store.admin.password_hash, /^[a-f0-9]{32}:[a-f0-9]{128}$/);
  assert.notEqual(f.store.admin.password_hash,next.password);
});

test('CSRF checks, secure cookies, malformed input and session expiry', async t => {
  const f = await fixture(t, true);
  assert.equal((await f.request('login', initial, undefined, 'https://attacker.test')).status, 403);
  assert.equal((await f.request('login', null)).status, 400);
  const login = await f.request('login', initial);
  assert.match(login.headers.get('set-cookie'), /^__Host-jaarmo_session=.*; Secure$/);
  const cookie = getCookie(login);
  f.expireSessions();
  assert.equal((await f.request('session', undefined, cookie)).status, 401);
});

test('failed login limits survive service restarts', async t => {
  const f = await fixture(t);
  for (let i = 0; i < 10; i++) assert.equal((await f.request('login', { ...initial, password: 'wrong' })).status, 401);
  await f.restart();
  const limited = await f.request('login', initial);
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '900');
});
