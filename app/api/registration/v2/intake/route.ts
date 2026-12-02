import {createClient} from '@/lib/supabase/server';
import {NextResponse} from 'next/server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const reply=(status:number,body:unknown)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const fail=(status:number,code:string)=>reply(status,{ok:false,status:code});
const uuid=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v);
export async function POST(req:Request){
 // Server-side gate plus independent database gate; never use service-role credentials.
 if(process.env.SLBI_BR_V2_PRIVATE_INTAKE_ENABLED!=='true')return fail(503,'INTAKE_NOT_ENABLED');
 if(req.headers.get('origin')!=='https://www.slbusinessindex.com'||new URL(req.url).origin!=='https://www.slbusinessindex.com'||req.headers.get('sec-fetch-site')!=='same-origin')return fail(403,'ORIGIN_DENIED');
 if(req.headers.get('content-type')?.split(';')[0]!=='application/json')return fail(415,'INVALID_REQUEST');
 try{
  const client=await createClient();
  const {data:{user},error:authError}=await client.auth.getUser();
  if(authError||!user||!user.email_confirmed_at)return fail(401,'SIGN_IN_REQUIRED');
  // Bounded JSON metadata only; document bytes go directly to private Storage.
  if(!req.body)return fail(400,'INVALID_REQUEST');
  const reader=req.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
  let total=0,raw='';
  try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>65536){await reader.cancel();return fail(413,'REQUEST_TOO_LARGE');}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();}
  finally{reader.releaseLock();}
  let body;try{body=JSON.parse(raw);}catch{return fail(400,'INVALID_REQUEST');}
  if(!body||Array.isArray(body)||!uuid(body.applicationId))return fail(400,'INVALID_REQUEST');
  if(body.action==='begin'&&Object.keys(body).sort().join(',')==='action,applicationId,payload,slots'){
   const {data,error}=await client.rpc('slbi_br_v2_begin',{p_id:body.applicationId,p_payload:body.payload,p_slots:body.slots});
   if(error||!data||!['UPLOADING','RECEIVED'].includes(data.status))return fail(409,'APPLICATION_NOT_AVAILABLE');
   return reply(200,{ok:true,status:data.status,applicationId:body.applicationId,ownerId:user.id,uploaded:data.uploaded??[]});
  }
  if(body.action==='abandon'&&Object.keys(body).sort().join(',')==='action,applicationId'){
   const {data,error}=await client.rpc('slbi_br_v2_abandon_scan',{p_id:body.applicationId});
   if(error||data!==true)return fail(409,'APPLICATION_NOT_AVAILABLE');
   return reply(200,{ok:true,status:'ABANDONED'});
  }
  if(body.action==='finish'&&Object.keys(body).sort().join(',')==='action,applicationId'){
   const {data,error}=await client.rpc('slbi_br_v2_finish',{p_id:body.applicationId});
   if(error||data!=='RECEIVED')return fail(409,'UPLOAD_INCOMPLETE');
   return reply(200,{ok:true,status:'RECEIVED'});
  }
  return fail(400,'INVALID_REQUEST');
 }catch{return fail(503,'INTAKE_UNAVAILABLE');}
}
