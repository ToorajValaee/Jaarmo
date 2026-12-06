import pg from 'pg';
import { createClient } from 'redis';
import { S3Client, HeadBucketCommand, PutObjectCommand, HeadObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { existsSync, copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { migrate } from './migrate.mjs';

export const defaults = { products: [], nuts: [], jars: [], recipes: [], categories: [], gallery: [], gallerySettings: {rows:5}, socials: {}, appearance: { heroBackgroundUrl: '', heroMobileBackgroundUrl: '', heroBackgroundOpacity: 65, heroBackgroundFit: 'cover', heroTextEnabled: true, logoUrl: '' }, languages: { defaultLanguage: 'fa', enabled: ['fa', 'en', 'ar'] }, resources: {} };

export async function readLegacyAdmin(path) {
  const { DatabaseSync } = await import('node:sqlite');
  const directory = mkdtempSync(join(tmpdir(),'jaarmo-legacy-'));
  const target = join(directory,'auth.sqlite');
  try {
    copyFileSync(path,target);
    if(existsSync(path+'-wal')) copyFileSync(path+'-wal',target+'-wal');
    // A WAL-mode database needs writable temporary journal files even when only reading.
    const db = new DatabaseSync(target);
    try { return db.prepare('SELECT username,password_hash FROM admin WHERE id=1').get(); }
    finally { db.close(); }
  } finally { rmSync(directory,{recursive:true,force:true}); }
}

export async function connectStorage(env = process.env) {
  const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 10, connectionTimeoutMillis: 5000, statement_timeout: 10000 });
  pool.on('error', () => console.error('PostgreSQL connection error'));
  const redis = createClient({ url: env.REDIS_URL, disableOfflineQueue: true, socket: { connectTimeout: 5000 } });
  redis.on('error', () => console.error('Redis connection error'));
  await redis.connect();
  const s3 = new S3Client({ endpoint: env.MINIO_ENDPOINT, region: env.MINIO_REGION || 'us-east-1', forcePathStyle: true, credentials: { accessKeyId: env.MINIO_ACCESS_KEY, secretAccessKey: env.MINIO_SECRET_KEY } });
  const minio = {
    async bucketExists(Bucket) { await s3.send(new HeadBucketCommand({Bucket})); return true; },
    async putObject(Bucket,Key,Body,ContentLength,metadata) { await s3.send(new PutObjectCommand({Bucket,Key,Body,ContentLength,ContentType:metadata['Content-Type'],CacheControl:metadata['Cache-Control']})); },
    async statObject(Bucket,Key) { const result=await s3.send(new HeadObjectCommand({Bucket,Key})); return {size:result.ContentLength,metaData:{'content-type':result.ContentType}}; },
    async getObject(Bucket,Key) { return (await s3.send(new GetObjectCommand({Bucket,Key}))).Body; },
    async removeObject(Bucket,Key) { await s3.send(new DeleteObjectCommand({Bucket,Key})); },
  };
  const bucket = env.MINIO_BUCKET || 'jaarmo-images';
  if (!await minio.bucketExists(bucket)) throw new Error('Configured image bucket is missing');
  await pool.query(`CREATE TABLE IF NOT EXISTS jaarmo_admin (id INTEGER PRIMARY KEY CHECK(id=1), username TEXT NOT NULL, password_hash TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE IF NOT EXISTS jaarmo_documents (key TEXT PRIMARY KEY, value JSONB NOT NULL, revision INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS jaarmo_imports (id TEXT PRIMARY KEY, imported_at TIMESTAMPTZ NOT NULL DEFAULT now());`);
  await migrate(pool);
  for (const [key, value] of Object.entries(defaults)) await pool.query('INSERT INTO jaarmo_documents(key,value) VALUES($1,$2) ON CONFLICT DO NOTHING', [key, JSON.stringify(value)]);
  // Copy the existing password hash exactly; never revert a periodically changed password to bootstrap env values.
  if (!(await pool.query('SELECT id FROM jaarmo_admin WHERE id=1')).rowCount && env.LEGACY_AUTH_DB && existsSync(env.LEGACY_AUTH_DB)) {
    const admin = await readLegacyAdmin(env.LEGACY_AUTH_DB);
    if (admin) await pool.query('INSERT INTO jaarmo_admin(id,username,password_hash) VALUES(1,$1,$2) ON CONFLICT DO NOTHING', [admin.username, admin.password_hash]);
  }
  const prefix = env.REDIS_PREFIX || 'jaarmo:';
  return {
    pool, redis, minio, bucket,
    async getAdmin() { return (await pool.query('SELECT * FROM jaarmo_admin WHERE id=1')).rows[0]; },
    async initAdmin(username, hash) { await pool.query('INSERT INTO jaarmo_admin(id,username,password_hash) VALUES(1,$1,$2) ON CONFLICT DO NOTHING', [username, hash]); },
    async rotateAdmin(username, hash, previous) { return (await pool.query('UPDATE jaarmo_admin SET username=$1,password_hash=$2,version=version+1 WHERE id=1 AND password_hash=$3 RETURNING version', [username, hash, previous])).rows[0]; },
    async getSession(hash) { const value = await redis.get(prefix + 'session:' + hash); return value ? JSON.parse(value) : null; },
    async setSession(hash, version, ttl) { await redis.set(prefix + 'session:' + hash, JSON.stringify({ version }), { EX: ttl }); },
    async deleteSession(hash) { await redis.del(prefix + 'session:' + hash); },
    async attempt(key, limit = 10, seconds = 900) {
      return Number(await redis.eval("local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end; return n", { keys: [prefix + 'limit:' + key], arguments: [String(seconds)] })) <= limit;
    },
    async snapshot() { const { rows } = await pool.query('SELECT key,value,revision FROM jaarmo_documents'); return Object.fromEntries(rows.map(row => [row.key, { value: row.value, revision: row.revision }])); },
    async health() { await pool.query('SELECT 1'); await redis.ping(); if (!await minio.bucketExists(bucket)) throw new Error('Storage unavailable'); },
    async close() { await redis.quit(); await pool.end(); },
  };
}
