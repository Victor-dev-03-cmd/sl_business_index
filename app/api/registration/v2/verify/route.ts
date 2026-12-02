import {createHash} from 'node:crypto';
import {Pool} from 'pg';
import sharp from 'sharp';
import {createClient} from '@/lib/supabase/server';
import {verifyPrivateEvidence} from '@/lib/document-ai/private-evidence-scan.mjs';
import {liveScanConfig} from '@/lib/document-ai/live-image-scan.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=120;
const origin='https://www.slbusinessindex.com';
const reply=(status:number,body:unknown)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const fail=(status:number,code:string)=>reply(status,{status:code,canSubmit:false,score:0,maxScore:0});
const uuid=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v);
const ext:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','application/pdf':'pdf'};
type Slot={key:string;mime:string;bytes:number};
type Frozen={ownerId:string;applicationId:string;state:string;revision:number;consentRecorded:boolean;form:{registered:boolean;identifier:string;owner:string;business:string;tinNumber:string};slots:Slot[];receipt:unknown;asOf:string};
let pool:Pool|undefined;
function database(){
 const connectionString=process.env.SLBI_DOCUMENT_AI_LIVE_DATABASE_URL;
 if(!connectionString)throw Error('unavailable');
 if(!pool){pool=new Pool({connectionString,max:2,connectionTimeoutMillis:3000,statement_timeout:5000,query_timeout:6000,idleTimeoutMillis:10000,allowExitOnIdle:true,application_name:'slbi-br-v2-scan'});pool.on('error',()=>{});}
 return pool;
}
async function inspectImage(source:{bytes:Buffer;mime:string},{maxBytes}:{maxBytes:number}){
 if(!Buffer.isBuffer(source.bytes)||source.bytes.length>maxBytes||!['image/jpeg','image/png'].includes(source.mime))return null;
 try{
  const decoder=sharp(source.bytes,{failOn:'warning',limitInputPixels:16000000,animated:false});
  const m=await decoder.metadata();
  if((source.mime==='image/jpeg'?m.format!=='jpeg':m.format!=='png')||!m.width||!m.height||m.width<80||m.height<80||(m.pages??1)!==1)return null;
  const bytes=await decoder.rotate().flatten({background:'#ffffff'}).resize({width:2400,height:2400,fit:'inside',withoutEnlargement:true}).jpeg({quality:90}).toBuffer();
  if(bytes.length>maxBytes)return null;
  // Re-encode strips source metadata and non-image payload; not a malware-scan guarantee.
  return {inspected:true,bytes,mime:'image/jpeg'};
 }catch{return null;}
}
export async function POST(req:Request){
 if(process.env.SLBI_BR_V2_PRIVATE_INTAKE_ENABLED!=='true'||!liveScanConfig(process.env).ready||!process.env.SLBI_DOCUMENT_AI_LIVE_DATABASE_URL)return fail(503,'SCAN_DISABLED');
 if(req.headers.get('origin')!==origin||new URL(req.url).origin!==origin||req.headers.get('sec-fetch-site')!=='same-origin')return fail(403,'ORIGIN_DENIED');
 if(req.headers.get('content-type')?.split(';')[0]!=='application/json')return fail(415,'INVALID_REQUEST');
 try{
  const client=await createClient();
  const {data:{user},error}=await client.auth.getUser();
  if(error||!user||!user.email_confirmed_at)return fail(401,'SIGN_IN_REQUIRED');
  if(!req.body)return fail(400,'INVALID_REQUEST');
  const reader=req.body.getReader();let size=0;const chunks:Uint8Array[]=[];
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2048){await reader.cancel();return fail(413,'INVALID_REQUEST');}chunks.push(value);}}finally{reader.releaseLock();}
  const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if(!body||Object.keys(body).sort().join(',')!=='applicationId,consent'||!uuid(body.applicationId)||body.consent!==true)return fail(400,'INVALID_REQUEST');
  const id=body.applicationId as string,ownerId=user.id;
  const consent=await client.rpc('slbi_br_v2_scan_consent',{p_id:id});
  if(consent.error||consent.data!==true)return fail(409,'SCAN_UNAVAILABLE');
  const db=database();
  const loaded=await db.query('SELECT brv2_private.scan_load($1::uuid,$2::uuid) AS draft',[ownerId,id]);
  const draft=loaded.rows[0]?.draft as Frozen|null;
  if(!draft||draft.ownerId!==ownerId||draft.applicationId!==id||draft.state!=='UPLOADING'||!Array.isArray(draft.slots))return fail(409,'SCAN_UNAVAILABLE');
  if(draft.receipt&&typeof draft.receipt==='object')return reply(200,{...draft.receipt,canSubmit:true});
  const result=await verifyPrivateEvidence({
   env:process.env,actor:{id:ownerId,emailConfirmed:true,serverAuthenticated:true},applicationId:id,
   loadEvidence:async()=>{
    const files=[];
    for(const s of draft.slots.filter(x=>['proof','tin','portrait'].includes(x.key))){
     if(!['image/png','image/jpeg'].includes(s.mime)||!Number.isSafeInteger(s.bytes)||s.bytes<1||s.bytes>10485760)return null;
     const path=ownerId+'/'+id+'/'+s.key+'.'+ext[s.mime];
     const {data,error}=await client.storage.from('br-v2-private-intake').download(path);
     if(error||!data||data.size!==s.bytes)return null;
     const bytes=Buffer.from(await data.arrayBuffer());
     files.push({key:s.key,mime:s.mime,bytes,sha256:createHash('sha256').update(bytes).digest('hex'),immutable:true});
    }
    return {...draft,files};
   },
   inspectImage,transport:fetch,
   reserve:async({maxDailyRequests,maxMonthlyUsd,maxOutputTokens})=>{
    const q=await db.query('SELECT brv2_private.scan_reserve($1::uuid,$2::uuid,$3::integer,$4::integer,$5::integer) AS ok',[ownerId,id,maxDailyRequests,maxMonthlyUsd,maxOutputTokens]);return q.rows[0]?.ok===true;
   },
   recordReceipt:async({digests,report})=>{
    const q=await db.query('SELECT brv2_private.scan_record($1::uuid,$2::uuid,$3::jsonb,$4::jsonb) AS ok',[ownerId,id,JSON.stringify(digests),JSON.stringify(report)]);return q.rows[0]?.ok===true;
   }
  });
  return reply(result.canSubmit?200:result.status==='CORRECTION_REQUIRED'?422:503,result);
 }catch{return fail(503,'SCAN_UNAVAILABLE');}
}
