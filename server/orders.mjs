import { createHash } from 'node:crypto';
import Decimal from 'decimal.js';
Decimal.set({precision:50,rounding:Decimal.ROUND_HALF_UP});

const orderTypes = ['custom_jar', 'prefilled_jar', 'single_nut_jar'];
const invalid = message => { throw Object.assign(new Error(message), { status: 400 }); };
const str = value => value == null ? '' : typeof value === 'string' ? value : invalid('invalid_text');
const optionalString = value => value == null ? null : str(value);
const number = value => value == null ? undefined : Number(value);
export function decimal(value, scale = 4, optional = false, roundHistorical = false) {
  if (value == null && optional) return null;
  if (!['string','number'].includes(typeof value) || value === '') invalid('invalid_amount');
  let amount;
  try { amount = new Decimal(value); } catch { invalid('invalid_amount'); }
  if(roundHistorical && amount.isFinite()) amount=amount.toDecimalPlaces(scale);
  if (!amount.isFinite() || amount.isNegative() || amount.decimalPlaces() > scale || amount.gte(new Decimal(10).pow(scale === 6 ? 10 : 16))) invalid('invalid_amount');
  return amount.toFixed(scale);
}
const canonical = value => Array.isArray(value) ? value.map(canonical)
  : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])) : value;
export const isOrderRecord = value => orderTypes.includes(value.orderType) || value.totalPrice != null;

function model(lead) {
  if (!lead || typeof lead.id !== 'string' || !lead.id || lead.id.length > 150) invalid('invalid_reference');
  const common = {
    id: lead.id, kind: isOrderRecord(lead) ? 'order' : 'inquiry',
    customerName: str(lead.fullName), phone: str(lead.mobile), countryCode: str(lead.countryCode), email: str(lead.email),
    status: lead.status || 'new', notes: str(lead.notes), interest: str(lead.variantInterest),
    inquiryType: lead.inquiryType || 'vip_reserve', shippingAddress: str(lead.shippingAddress), category: str(lead.orderCategory),
    createdAt: new Date(lead.createdAt).toISOString(),
  };
  if (common.kind === 'inquiry') return { ...common, sourceOrderType: optionalString(lead.orderType), customLabel: str(lead.customLabel) };
  const calculated = Boolean(lead._pricing);
  const pricingSource = lead._catalog ? 'catalog' : calculated ? 'calculated' : 'historical';
  const ingredients = (lead.ingredientsBreakdown || []).map((item,index)=>({
    position:index+1, reference:optionalString(item.id), name:str(item.name), persianName:optionalString(item.persianName),
    grams:decimal(item.grams,6,true,!calculated), unitPrice:calculated ? decimal(item.unitPricePerGram,6) : null,
    amount:decimal(item.price,4,true,!calculated),
  }));
  return { ...common,
    type:orderTypes.includes(lead.orderType)?lead.orderType:'legacy',
    legacyOrderType:orderTypes.includes(lead.orderType)?null:optionalString(lead.orderType),
    currency:lead.currency || 'IRR', amount:decimal(lead.totalPrice,4,true,!calculated), grams:decimal(lead.totalGrams,6,true,!calculated),
    pricingSource, customization:{label:str(lead.customLabel),...(lead.customLabelImageKey?{labelImageKey:str(lead.customLabelImageKey)}:{}),...(lead.delivery?{delivery:lead.delivery}:{})},
    item:{productReference:optionalString(lead.productId), packagingReference:optionalString(lead.jarId),
      name:str(lead.jarName || lead.variantInterest), packagingName:str(lead.jarName), packagingSize:str(lead.jarSize), quantity:1,
      unitPrice:decimal(lead.totalPrice,4,true,!calculated), packagingAmount:calculated?decimal(lead._pricing.packagingAmount):null,
      ingredientsAmount:calculated?decimal(lead._pricing.ingredientsAmount):null, lineTotal:decimal(lead.totalPrice,4,true,!calculated),
      grams:decimal(lead.totalGrams,6,true,!calculated), pricingSource, ingredients},
  };
}
function fingerprint(record) {
  const {createdAt, ...identity} = record;
  // Pricing provenance is internal; retries still compare every submitted/quoted value.
  return createHash('sha256').update(JSON.stringify(canonical(identity))).digest('hex');
}

// The caller owns the transaction, including during a browser import or schema migration.
export async function insertSubmission(client, lead, {source='web', onDuplicate='verify'} = {}) {
  const record = model(lead);
  const hash = fingerprint(record);
  const inserted = await client.query(`INSERT INTO submission_references(id,kind,source,request_fingerprint,created_at)
    VALUES($1,$2,$3,$4,$5) ON CONFLICT(id) DO NOTHING RETURNING id`,[record.id,record.kind,source,hash,record.createdAt]);
  if (!inserted.rowCount) {
    const previous = (await client.query('SELECT kind,request_fingerprint FROM submission_references WHERE id=$1',[record.id])).rows[0];
    if (onDuplicate !== 'ignore' && (previous.kind !== record.kind || previous.request_fingerprint !== hash)) throw Object.assign(new Error('duplicate_reference'),{status:409});
    return false;
  }
  const common = [record.id,record.customerName,record.phone,record.countryCode,record.email,record.status,record.interest,record.inquiryType,record.notes,record.createdAt];
  if (record.kind === 'inquiry') {
    await client.query(`INSERT INTO inquiries(id,customer_name,customer_phone,country_code,customer_email,status,variant_interest,inquiry_type,notes,created_at,updated_at,source_order_type,shipping_address,order_category,custom_label)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10,$11,$12,$13,$14)`,[...common,record.sourceOrderType,record.shippingAddress,record.category,record.customLabel]);
    return true;
  }
  await client.query(`INSERT INTO orders(id,customer_name,customer_phone,country_code,customer_email,status,variant_interest,inquiry_type,notes,created_at,updated_at,order_type,legacy_order_type,shipping_address,currency,total_amount,total_grams,pricing_source,order_category,customization)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
    [...common,record.type,record.legacyOrderType,record.shippingAddress,record.currency,record.amount,record.grams,record.pricingSource,record.category,JSON.stringify(record.customization)]);
  const item=record.item;
  const itemId=(await client.query(`INSERT INTO order_items(order_id,position,product_reference,packaging_reference,name_snapshot,packaging_name_snapshot,packaging_size_snapshot,quantity,unit_price,packaging_amount,ingredients_amount,line_total,total_grams,pricing_source)
    VALUES($1,1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
    [record.id,item.productReference,item.packagingReference,item.name,item.packagingName,item.packagingSize,item.quantity,item.unitPrice,item.packagingAmount,item.ingredientsAmount,item.lineTotal,item.grams,item.pricingSource])).rows[0].id;
  for (const ingredient of item.ingredients) await client.query(`INSERT INTO order_item_ingredients(order_item_id,position,ingredient_reference,name_snapshot,persian_name_snapshot,grams,unit_price_per_gram,line_amount)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,[itemId,ingredient.position,ingredient.reference,ingredient.name,ingredient.persianName,ingredient.grams,ingredient.unitPrice,ingredient.amount]);
  return true;
}

export async function listSubmissions(db, requestedIds, kind) {
  const references=(await db.query(requestedIds
    ? 'SELECT id,kind FROM submission_references WHERE id=ANY($1::text[]) ORDER BY created_at DESC,id'
    : kind ? 'SELECT id,kind FROM submission_references WHERE kind=$1 ORDER BY created_at DESC,id LIMIT 10000'
    : 'SELECT id,kind FROM submission_references ORDER BY created_at DESC,id LIMIT 10000',requestedIds?[requestedIds]:kind?[kind]:[])).rows;
  if(!references.length) return [];
  const ids=references.map(row=>row.id);
  const orders=(await db.query('SELECT * FROM orders WHERE id=ANY($1::text[])',[ids])).rows;
  const inquiries=(await db.query('SELECT * FROM inquiries WHERE id=ANY($1::text[])',[ids])).rows;
  const items=(await db.query('SELECT * FROM order_items WHERE order_id=ANY($1::text[]) ORDER BY position',[ids])).rows;
  const ingredients=items.length ? (await db.query('SELECT * FROM order_item_ingredients WHERE order_item_id=ANY($1::bigint[]) ORDER BY position',[items.map(item=>item.id)])).rows : [];
  const ingredientsByItem=new Map();
  for(const ingredient of ingredients) {
    const list=ingredientsByItem.get(ingredient.order_item_id)||[];
    list.push({id:ingredient.ingredient_reference||undefined,name:ingredient.name_snapshot,persianName:ingredient.persian_name_snapshot||undefined,grams:number(ingredient.grams),price:number(ingredient.line_amount),unitPricePerGram:ingredient.unit_price_per_gram||undefined});
    ingredientsByItem.set(ingredient.order_item_id,list);
  }
  const itemsByOrder=new Map();
  for(const item of items) {
    const list=itemsByOrder.get(item.order_id)||[];
    list.push({id:item.id,productId:item.product_reference||undefined,jarId:item.packaging_reference||undefined,name:item.name_snapshot,jarName:item.packaging_name_snapshot,jarSize:item.packaging_size_snapshot,
      quantity:item.quantity,unitPrice:item.unit_price,lineTotal:item.line_total,packagingAmount:item.packaging_amount,ingredientsAmount:item.ingredients_amount,totalGrams:number(item.total_grams),ingredients:ingredientsByItem.get(item.id)||[]});
    itemsByOrder.set(item.order_id,list);
  }
  const common=row=>({id:row.id,fullName:row.customer_name,mobile:row.customer_phone,countryCode:row.country_code,email:row.customer_email,status:row.status,
    variantInterest:row.variant_interest,inquiryType:row.inquiry_type,notes:row.notes,createdAt:row.created_at.toISOString(),shippingAddress:row.shipping_address,orderCategory:row.order_category});
  const records=new Map(inquiries.map(row=>[row.id,{...common(row),orderType:row.source_order_type||undefined,customLabel:row.custom_label}]));
  for(const order of orders) {
    const lines=itemsByOrder.get(order.id)||[];const first=lines[0];
    records.set(order.id,{...common(order),orderType:order.legacy_order_type||(order.order_type==='legacy'?undefined:order.order_type),currency:order.currency,
      totalPrice:number(order.total_amount),totalAmount:order.total_amount,totalGrams:number(order.total_grams),customLabel:order.customization.label||'',customLabelImageKey:order.customization.labelImageKey,delivery:order.customization.delivery,
      productId:first?.productId,jarId:first?.jarId,jarName:first?.jarName||'',jarSize:first?.jarSize||'',ingredientsBreakdown:first?.ingredients||[],items:lines});
  }
  return references.map(reference=>records.get(reference.id)).filter(Boolean);
}

export async function writeSubmission(pool, lead) {
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    const created=await insertSubmission(client,lead);
    const receipt=(await listSubmissions(client,[lead.id]))[0];
    await client.query('COMMIT');
    return {created,receipt};
  } catch(error) {
    await client.query('ROLLBACK');
    if(['23514','23503','22003','22007','22008'].includes(error.code)) throw Object.assign(new Error('invalid_order'),{status:400});
    throw error;
  } finally {client.release();}
}

export async function deleteSubmission(pool,id,kind) {
  // The foreign keys delete line items and ingredient snapshots atomically.
  await pool.query(kind?'DELETE FROM submission_references WHERE id=$1 AND kind=$2':'DELETE FROM submission_references WHERE id=$1',kind?[id,kind]:[id]);
}
