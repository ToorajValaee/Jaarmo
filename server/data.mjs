import Decimal from 'decimal.js';
import { decimal, isOrderRecord, writeSubmission, listSubmissions, insertSubmission, deleteSubmission } from './orders.mjs';
import { randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { reply, readJson, readBuffer, checkOrigin } from './http.mjs';

const collectionKeys = ['products', 'nuts', 'jars', 'recipes', 'categories'];
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const text = (value, max = 2000) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const uuidPattern = '[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}';
const name = item => item.translations?.[item.defaultLanguage]?.name || item.name || item.id;
export function validateDocument(key, value) {
  if (collectionKeys.includes(key)) {
    if (!Array.isArray(value) || value.length > 5000) fail(400, 'invalid_collection');
    if (key === 'categories') { if (value.some(v => typeof v !== 'string' || v.length > 200)) fail(400, 'invalid_categories'); }
    else {
      const ids = new Set();
      for (const record of value) {
        if (!record || typeof record.id !== 'string' || !record.id || record.id.length > 150 || ids.has(record.id)) fail(400, 'invalid_record');
        ids.add(record.id);
        for (const field of ['price', 'pricePerGram', 'basePrice', 'capacityGrams', 'usableVolumeMl', 'bulkDensity']) {
          if (['price','pricePerGram','basePrice'].includes(field) && record[field] !== undefined) decimal(record[field],field==='pricePerGram'?6:4);
          if (record[field] !== undefined && (typeof record[field] !== 'number' || !Number.isFinite(record[field]) || record[field] < 0)) fail(400, 'invalid_number');
        }
        if(key==='products'){
          const imageUrl=url=>typeof url==='string'&&(url===''||/^\/api\/images\/[a-f0-9-]{36}\.(png|jpg|webp|gif)$/.test(url)||url.startsWith('/images/')||(()=>{try{return new URL(url).protocol==='https:';}catch{return false;}})());
          if(record.imageUrl!==undefined&&!imageUrl(record.imageUrl)||record.defaultImage!==undefined&&!imageUrl(record.defaultImage))fail(400,'invalid_product_image');
          if(record.galleryImages!==undefined&&(!Array.isArray(record.galleryImages)||record.galleryImages.length>12||record.galleryImages.some(url=>!imageUrl(url)||!url)))fail(400,'invalid_product_gallery');
          if(record.tags!==undefined&&(!Array.isArray(record.tags)||record.tags.length>20||record.tags.some(tag=>typeof tag!=='string'||tag.trim().length>40)))fail(400,'invalid_product_tags');
        }
      }
    }
  } else if (key === 'gallerySettings') {
    if(!value||!Number.isInteger(value.rows)||value.rows<1||value.rows>10||Object.keys(value).some(k=>k!=='rows'))fail(400,'invalid_gallery_settings');
  } else if (key === 'gallery') {
    if(!Array.isArray(value)||value.length>150)fail(400,'invalid_gallery');
    const ids=new Set();
    for(const photo of value){
      if(!photo||typeof photo.id!=='string'||!new RegExp('^'+uuidPattern+'$','i').test(photo.id)||ids.has(photo.id)||typeof photo.url!=='string'||!/^\/api\/images\/[a-f0-9-]{36}\.(png|jpg|webp|gif)$/.test(photo.url)||typeof photo.caption!=='string'||photo.caption.length>180)fail(400,'invalid_gallery');
      ids.add(photo.id);
    }
  } else if (key === 'socials') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) fail(400,'invalid_socials');
    for (const [platform,url] of Object.entries(value)) {
      if (!['instagram','telegram','whatsapp','linkedin','x'].includes(platform) || typeof url !== 'string' || url.length > 2000) fail(400,'invalid_socials');
      if (url) { let parsed; try { parsed = new URL(url); } catch { fail(400,'invalid_socials'); } if (parsed.protocol !== 'https:' || parsed.username || parsed.password) fail(400,'invalid_socials'); }
    }
  } else if (key === 'appearance') {
    const imageUrl = url => typeof url === 'string' && (url === '' || /^\/api\/images\/[a-f0-9-]{36}\.(png|jpg|webp|gif)$/.test(url));
    if (!value || !imageUrl(value.heroBackgroundUrl) || (value.heroMobileBackgroundUrl !== undefined && !imageUrl(value.heroMobileBackgroundUrl)) || (value.logoUrl !== undefined && !imageUrl(value.logoUrl)) || (value.heroBackgroundOpacity !== undefined && (!Number.isInteger(value.heroBackgroundOpacity) || value.heroBackgroundOpacity < 0 || value.heroBackgroundOpacity > 100)) || (value.heroBackgroundFit !== undefined && !['cover','contain','stretch','tile','zoom'].includes(value.heroBackgroundFit)) || (value.heroTextEnabled !== undefined && typeof value.heroTextEnabled !== 'boolean') || Object.keys(value).some(k => !['heroBackgroundUrl','heroMobileBackgroundUrl','logoUrl','heroBackgroundOpacity','heroBackgroundFit','heroTextEnabled'].includes(k))) fail(400, 'invalid_appearance');
  } else if (key === 'languages') {
    if (!value || !['fa','en','ar'].includes(value.defaultLanguage) || !Array.isArray(value.enabled) || value.enabled.some(v => !['fa','en','ar'].includes(v)) || !value.enabled.includes(value.defaultLanguage)) fail(400, 'invalid_languages');
  } else if (key === 'resources') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) fail(400, 'invalid_resources');
    for (const [lang, entries] of Object.entries(value)) {
      if (!['fa','en','ar'].includes(lang) || !entries || typeof entries !== 'object' || Array.isArray(entries)) fail(400, 'invalid_resources');
      if (Object.values(entries).some(v => typeof v !== 'string' || v.length > 10000)) fail(400, 'invalid_resources');
    }
  } else fail(404, 'not_found');
}
export function imageFormat(buffer, contentType) {
  const type = contentType?.split(';')[0];
  const magic = {
    'image/png': buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])),
    'image/jpeg': buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255,
    'image/webp': buffer.toString('ascii',0,4) === 'RIFF' && buffer.toString('ascii',8,12) === 'WEBP',
    'image/gif': ['GIF87a','GIF89a'].includes(buffer.toString('ascii',0,6)),
  };
  if (!magic[type] || !buffer.length || buffer.length > 5 * 1024 * 1024) fail(400, 'invalid_image');
  return { type, extension: { 'image/png':'png', 'image/jpeg':'jpg', 'image/webp':'webp', 'image/gif':'gif' }[type] };
}
export async function saveImage(storage, buffer, type) {
  const format = imageFormat(buffer, type);
  const key = `${randomUUID()}.${format.extension}`;
  await storage.minio.putObject(storage.bucket, key, buffer, buffer.length, { 'Content-Type': format.type, 'Cache-Control': 'public, max-age=31536000, immutable' });
  return '/api/images/' + key;
}
async function replaceInlineImages(storage, value) {
  if (typeof value === 'string' && value.startsWith('data:image/')) {
    const match = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(value);
    if (!match) fail(400, 'invalid_image');
    return saveImage(storage, Buffer.from(match[2], 'base64'), match[1]);
  }
  if (Array.isArray(value)) return Promise.all(value.map(v => replaceInlineImages(storage, v)));
  if (value && typeof value === 'object') {
    const result = {};
    for (const [key, item] of Object.entries(value)) {
      if (['__proto__','constructor','prototype'].includes(key)) fail(400, 'invalid_key');
      result[key] = await replaceInlineImages(storage, item);
    }
    return result;
  }
  return value;
}
export function prepareLead(data, snapshot, imported = false) {
  if (!data || typeof data !== 'object') fail(400, 'invalid_lead');
  if (!imported && (!text(data.mobile, 50) || text(data.mobile, 50).replace(/\D/g,'').length < 6)) fail(400, 'invalid_phone');
  const id = imported && typeof data.id === 'string' && data.id.length <= 150 ? data.id
    : new RegExp('^JM-'+uuidPattern+'$','i').test(data.id || '') ? data.id : 'JM-' + randomUUID();
  const lead = { id, mobile: text(data.mobile,50), countryCode: text(data.countryCode,10), fullName: text(data.fullName,200),
    email: text(data.email,200), variantInterest: text(data.variantInterest,500), inquiryType: ['private_tasting','corporate_gifting','vip_reserve','event_curation'].includes(data.inquiryType) ? data.inquiryType : 'vip_reserve',
    notes: text(data.notes,5000), createdAt: imported && Number.isFinite(Date.parse(data.createdAt)) ? data.createdAt : new Date().toISOString(),
    status: imported && ['new','contacted','reserved'].includes(data.status) ? data.status : 'new',
    addressId: data.addressId, addressRevision: data.addressRevision, shippingAddress: text(data.shippingAddress,2000), customLabel: text(data.customLabel,500), customLabelImageKey: text(data.customLabelImageKey,160), orderCategory: text(data.orderCategory,100),
  };
  if (imported) {
    for (const key of ['orderType','jarId','jarName','jarSize','totalGrams','totalPrice','ingredientsBreakdown','currency','productId']) if (data[key] !== undefined) lead[key] = data[key];
  } else if (data.orderType === 'prefilled_jar' && data.productId) {
    const product = snapshot.products.value.find(item => item.id === data.productId);
    if (!product || !Number.isFinite(product.price) || product.price <= 0) fail(400, 'product_unavailable');
    const price = decimal(product.price);
    Object.assign(lead, {orderType:'prefilled_jar', productId:product.id, variantInterest:name(product), jarName:name(product), jarSize:text(product.translations?.[product.defaultLanguage]?.weight || product.weight,200), totalPrice:price, currency:'IRR', ingredientsBreakdown:[], _catalog:true});
  } else if (['custom_jar','prefilled_jar','single_nut_jar'].includes(data.orderType)) {
    const jar = snapshot.jars.value.find(item => item.id === data.jarId);
    if (!jar || !Array.isArray(data.ingredientsBreakdown) || !data.ingredientsBreakdown.length || data.ingredientsBreakdown.length > 100) fail(400, 'invalid_order');
    const seen = new Set(); let totalGrams = new Decimal(0); let ingredientsAmount = new Decimal(0); let volume = new Decimal(0);
    const packagingAmount = decimal(jar.basePrice || 0);
    lead.ingredientsBreakdown = data.ingredientsBreakdown.map(item => {
      const nut = snapshot.nuts.value.find(n => n.id === item.id);
      if (!nut || seen.has(item.id) || !Number.isFinite(item.grams) || item.grams <= 0 || item.grams > 100000) fail(400, 'invalid_ingredient');
      const grams = new Decimal(decimal(item.grams,6));
      const unitPrice = decimal(nut.pricePerGram || 0,6);
      seen.add(item.id); totalGrams = totalGrams.plus(grams); volume = volume.plus(grams.div(nut.bulkDensity || 0.6));
      const linePrice = grams.mul(unitPrice).toDecimalPlaces(4,Decimal.ROUND_HALF_UP); ingredientsAmount = ingredientsAmount.plus(linePrice);
      return { id: nut.id, name: name(nut), grams: grams.toFixed(6), price: linePrice.toFixed(4), unitPricePerGram:unitPrice };
    });
    if (volume.gt((jar.usableVolumeMl || Math.round((jar.capacityGrams || 480) / 0.6)) + 2)) fail(400, 'packaging_overflow');
    Object.assign(lead, { orderType: data.orderType, jarId: jar.id, jarName: name(jar), jarSize: `${jar.capacityGrams}g`, totalGrams:totalGrams.toFixed(6), totalPrice:ingredientsAmount.plus(packagingAmount).toFixed(4), currency:'IRR', _pricing:{packagingAmount,ingredientsAmount:ingredientsAmount.toFixed(4)} });
  } else if (data.orderType) lead.orderType = ['showroom_lead','catalog_inquiry'].includes(data.orderType) ? data.orderType : 'catalog_inquiry';
  return lead;
}
export function createDataHandler(storage, auth, publicOrigin, commerce) {
  return async (req, res) => {
    const path = req.url?.split('?')[0];
    if (path === '/api/state' && req.method === 'GET') return reply(res, 200, await storage.snapshot());
    if (path?.startsWith('/api/images/') && req.method === 'GET') {
      const key = path.slice('/api/images/'.length);
      if (!/^[a-f0-9-]{36}\.(png|jpg|webp|gif)$/.test(key)) return reply(res,404,{error:'not_found'});
      let stat;
      try { stat = await storage.minio.statObject(storage.bucket, key); } catch(error) { if (['NotFound','NoSuchKey'].includes(error.code || error.name)) return reply(res,404,{error:'not_found'}); throw error; }
      const stream = await storage.minio.getObject(storage.bucket,key);
      res.writeHead(200, { 'Content-Type': stat.metaData['content-type'] || 'application/octet-stream', 'Content-Length': stat.size, 'Cache-Control':'public, max-age=31536000, immutable', 'X-Content-Type-Options':'nosniff' });
      return pipeline(stream,res);
    }
    const recordPaths=['/api/leads','/api/orders','/api/inquiries'];
    const publicLead = recordPaths.includes(path) && req.method === 'POST';
    const recordKind=path==='/api/orders'?'order':path==='/api/inquiries'?'inquiry':undefined;
    if (!publicLead && !await auth.authenticated(req)) return reply(res,401,{error:'unauthorized'});
    if (!['GET','HEAD'].includes(req.method) && (!checkOrigin(req,publicOrigin) || (path !== '/api/uploads' && !req.headers['content-type']?.startsWith('application/json')))) return reply(res,403,{error:'forbidden'});
    if (path === '/api/uploads' && req.method === 'POST') {
      if (!await storage.attempt('upload:' + (req.headers['x-real-ip'] || req.socket.remoteAddress),120,900)) return reply(res,429,{error:'too_many_attempts'});
      return reply(res,201,{url:await saveImage(storage,await readBuffer(req,5*1024*1024),req.headers['content-type'])});
    }
    if (recordPaths.includes(path) && req.method === 'GET') return reply(res,200,await listSubmissions(storage.pool,undefined,recordKind));
    if (publicLead) {
      if (!await storage.attempt('lead:' + (req.headers['x-real-ip'] || req.socket.remoteAddress),60,900)) return reply(res,429,{error:'too_many_attempts'});
      const lead=prepareLead(await readJson(req,65536),await storage.snapshot());
      if(recordKind && (isOrderRecord(lead)?'order':'inquiry')!==recordKind) fail(400,'invalid_record_type');
      let result;
      if(commerce && isOrderRecord(lead)) {
        const customer=await commerce.customers.authenticated(req);
        if(!customer) return reply(res,401,{error:'login_required'});
        if(!lead.addressId) fail(400,'address_required');
        result=await commerce.createOrder(lead,customer);
      } else result=await writeSubmission(storage.pool,lead);
      return reply(res,result.created?201:200,result.receipt);
    }
    const deletePath=/^\/api\/(leads|orders|inquiries)\/(.+)$/.exec(path||'');
    if(deletePath && req.method==='DELETE') {
      await deleteSubmission(storage.pool,decodeURIComponent(deletePath[2]),deletePath[1]==='orders'?'order':deletePath[1]==='inquiries'?'inquiry':undefined);
      return reply(res,200,{ok:true});
    }
    if (path?.startsWith('/api/state/') && req.method === 'PUT') {
      const key = path.slice('/api/state/'.length); const body = await readJson(req);
      if (!body || !Number.isInteger(body.revision)) fail(400,'invalid_revision');
      const value = await replaceInlineImages(storage,body.value); validateDocument(key,value);
      const result = await storage.pool.query('UPDATE jaarmo_documents SET value=$1,revision=revision+1 WHERE key=$2 AND revision=$3 RETURNING value,revision',[JSON.stringify(value),key,body.revision]);
      return reply(res,result.rowCount?200:409,result.rows[0] || {error:'conflict'});
    }
    if (path === '/api/import' && req.method === 'POST') {
      const body = await readJson(req,16*1024*1024);
      if (!body || typeof body.id !== 'string' || !/^[a-f0-9-]{36}$/i.test(body.id) || !body.documents || typeof body.documents !== 'object') fail(400,'invalid_import');
      if ((await storage.pool.query('SELECT id FROM jaarmo_imports WHERE id=$1',[body.id])).rowCount) return reply(res,200,{ok:true,alreadyImported:true});
      const documents = {};
      for (const [key,value] of Object.entries(body.documents)) { validateDocument(key,value); documents[key]=await replaceInlineImages(storage,value); }
      if (!Array.isArray(body.leads) || body.leads.length > 10000) fail(400,'invalid_leads');
      const leads = body.leads.map(lead=>prepareLead(lead,null,true));
      const client = await storage.pool.connect();
      try {
        await client.query('BEGIN');
        const already = await client.query('INSERT INTO jaarmo_imports(id) VALUES($1) ON CONFLICT DO NOTHING RETURNING id',[body.id]);
        if (!already.rowCount) { await client.query('ROLLBACK'); return reply(res,200,{ok:true,alreadyImported:true}); }
        for (const [key,value] of Object.entries(documents)) {
          const current = (await client.query('SELECT value,revision FROM jaarmo_documents WHERE key=$1 FOR UPDATE',[key])).rows[0];
          let merged = current.value;
          if (collectionKeys.includes(key)) { const existing = new Set(current.value.map(item=>key==='categories'?item:item.id)); merged=[...current.value,...value.filter(item=>!existing.has(key==='categories'?item:item.id))]; }
          else if (current.revision===0) merged=value;
          await client.query('UPDATE jaarmo_documents SET value=$1,revision=revision+1 WHERE key=$2',[JSON.stringify(merged),key]);
        }
        for (const lead of leads) await insertSubmission(client,lead,{source:'browser_import',onDuplicate:'ignore'});
        await client.query('COMMIT'); return reply(res,200,{ok:true});
      } catch(error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
    }
    return reply(res,404,{error:'not_found'});
  };
}
