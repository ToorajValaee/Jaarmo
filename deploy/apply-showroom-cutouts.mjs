// One-time image replacement; preserves edits made since the source photos were captured.
import { readFile } from 'node:fs/promises';
import { connectStorage } from '../server/storage.mjs';
import { saveImage } from '../server/data.mjs';
const originals = {
  'jar-33109':'/api/images/4ce6e0c6-5bdd-4373-9f13-9484e95557b1.jpg',
  'jar-91989':'/api/images/bf0871b3-8490-4a01-9f4d-60433974dbf7.jpg',
  'jar-89420':'/api/images/d0641061-2ce0-499c-a251-777838ee1a8e.jpg',
};
const storage=await connectStorage();
const client=await storage.pool.connect();
try {
  await client.query('BEGIN');
  const row=(await client.query("SELECT value FROM jaarmo_documents WHERE key='products' FOR UPDATE")).rows[0];
  let changed=0;
  for (const product of row.value) {
    if (product.imageUrl !== originals[product.id]) continue;
    const bytes=await readFile(`${process.argv[2]}/${product.id}.png`);
    const url=await saveImage(storage,bytes,'image/png');
    product.previousImageUrl=product.imageUrl;
    product.imageUrl=url;product.defaultImage=url;changed++;
  }
  if(changed) await client.query("UPDATE jaarmo_documents SET value=$1,revision=revision+1 WHERE key='products'",[JSON.stringify(row.value)]);
  await client.query('COMMIT');
  console.log(`Updated ${changed} product images; original objects retained.`);
} catch(error) {await client.query('ROLLBACK');throw error;}
finally {client.release();await storage.close();}
