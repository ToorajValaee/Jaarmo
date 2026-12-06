import {randomUUID} from 'node:crypto';
import {normalizePhone} from './customer-auth.mjs';
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const digits=value=>typeof value==='string'?value.replace(/[۰-۹]/g,n=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(n))).replace(/[٠-٩]/g,n=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(n))):'';
export function addressData(body){
 if(!body||typeof body!=='object'||Array.isArray(body))fail(400,'invalid_address');
 const result={};
 for(const [key,max,required] of [['label',80,true],['recipient_name',200,true],['province',80,true],['city',80,true],['address_line',1000,true],['building',50,false],['unit',50,false]]){
  const value=body[key]??'';if(typeof value!=='string'||value.trim().length>max||(required&&!value.trim()))fail(400,'invalid_address');result[key]=value.trim();
 }
 result.phone=normalizePhone(body.phone);result.postal_code=digits(body.postal_code).trim();
 if(!/^\d{10}$/.test(result.postal_code)||typeof body.is_default!=='boolean')fail(400,'invalid_address');result.is_default=body.is_default;return result;
}
export function addressService(pool){
 const transaction=async(customerId,work)=>{const db=await pool.connect();try{await db.query('BEGIN');await db.query('SELECT id FROM customers WHERE id=$1 FOR UPDATE',[customerId]);const result=await work(db);await db.query('COMMIT');return result;}catch(error){await db.query('ROLLBACK');throw error;}finally{db.release();}};
 const list=async(customerId,db=pool)=>(await db.query('SELECT * FROM customer_addresses WHERE customer_id=$1 ORDER BY is_default DESC,created_at DESC,id',[customerId])).rows;
 return {list,
  async save(customerId,body,id){
   const value=addressData(body);
   return transaction(customerId,async db=>{
    const existing=await list(customerId,db),record=id?existing.find(a=>a.id===id):null;
    if(id&&!record)fail(404,'address_not_found');
    if(id&&(!Number.isInteger(body.revision)||body.revision!==record.revision))fail(409,'conflict');
    if(!id&&existing.length>=20)fail(400,'address_limit');
    const makeDefault=value.is_default||existing.length===0||!!record?.is_default;
    if(makeDefault)await db.query('UPDATE customer_addresses SET is_default=false,revision=revision+1,updated_at=now() WHERE customer_id=$1 AND is_default AND id<>$2',[customerId,id||'00000000-0000-0000-0000-000000000000']);
    const params=[value.label,value.recipient_name,value.phone,value.province,value.city,value.postal_code,value.address_line,value.building,value.unit,makeDefault];
    if(record)await db.query('UPDATE customer_addresses SET label=$1,recipient_name=$2,phone=$3,province=$4,city=$5,postal_code=$6,address_line=$7,building=$8,unit=$9,is_default=$10,revision=revision+1,updated_at=now() WHERE id=$11 AND customer_id=$12',[...params,id,customerId]);
    else await db.query('INSERT INTO customer_addresses(label,recipient_name,phone,province,city,postal_code,address_line,building,unit,is_default,id,customer_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',[...params,randomUUID(),customerId]);
    return list(customerId,db);
   });
  },
  async remove(customerId,id,revision){return transaction(customerId,async db=>{
   const current=(await db.query('SELECT * FROM customer_addresses WHERE id=$1 AND customer_id=$2',[id,customerId])).rows[0];
   if(!current)fail(404,'address_not_found');if(!Number.isInteger(revision)||revision!==current.revision)fail(409,'conflict');
   await db.query('DELETE FROM customer_addresses WHERE id=$1 AND customer_id=$2',[id,customerId]);
   if(current.is_default)await db.query('UPDATE customer_addresses SET is_default=true,revision=revision+1,updated_at=now() WHERE id=(SELECT id FROM customer_addresses WHERE customer_id=$1 ORDER BY created_at DESC,id LIMIT 1)',[customerId]);
   return list(customerId,db);
  });}
 };
}
