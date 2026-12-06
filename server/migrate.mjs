import { readFile } from 'node:fs/promises';
import { insertSubmission } from './orders.mjs';

const version='001_relational_orders';
export async function migrate(pool) {
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    // Scope the lock to the database/schema, including isolated integration-test schemas.
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended(current_database() || ':' || current_schema() || ':jaarmo-migrations',0))");
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations(version TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
    if(!(await client.query('SELECT version FROM schema_migrations WHERE version=$1',[version])).rowCount) {
      await client.query(await readFile(new URL('./migrations/001_relational_orders.sql',import.meta.url),'utf8'));
      if((await client.query("SELECT to_regclass('jaarmo_leads') AS name")).rows[0].name) {
        await client.query('LOCK TABLE jaarmo_leads IN ACCESS EXCLUSIVE MODE');
        const {rows}=await client.query('SELECT id,data,created_at FROM jaarmo_leads ORDER BY created_at,id');
        for(const row of rows) await insertSubmission(client,{...row.data,id:row.id,createdAt:row.data.createdAt||row.created_at.toISOString()},{source:'legacy_migration'});
        await client.query('ALTER TABLE jaarmo_leads RENAME TO jaarmo_leads_legacy');
        await client.query("COMMENT ON TABLE jaarmo_leads_legacy IS 'Pre-relational migration archive. Application reads and writes orders/inquiries tables, never this archive.'");
      }
      await client.query('INSERT INTO schema_migrations(version) VALUES($1)',[version]);
    }
    const catalogVersion='002_catalog_orders';
    if (!(await client.query('SELECT version FROM schema_migrations WHERE version=$1',[catalogVersion])).rowCount) {
      await client.query(await readFile(new URL('./migrations/002_catalog_orders.sql',import.meta.url),'utf8'));
      await client.query('INSERT INTO schema_migrations(version) VALUES($1)',[catalogVersion]);
    }
    const accountingVersion='003_customer_accounting';
    if (!(await client.query('SELECT version FROM schema_migrations WHERE version=$1',[accountingVersion])).rowCount) {
      await client.query(await readFile(new URL('./migrations/003_customer_accounting.sql',import.meta.url),'utf8'));
      await client.query('INSERT INTO schema_migrations(version) VALUES($1)',[accountingVersion]);
    }
    const addressVersion='004_customer_addresses';
    if (!(await client.query('SELECT version FROM schema_migrations WHERE version=$1',[addressVersion])).rowCount) {
      await client.query(await readFile(new URL('./migrations/004_customer_addresses.sql',import.meta.url),'utf8'));
      await client.query('INSERT INTO schema_migrations(version) VALUES($1)',[addressVersion]);
    }
    await client.query('COMMIT');
  } catch(error) {await client.query('ROLLBACK');throw error;} finally {client.release();}
}
