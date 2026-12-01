// DIA-01.03: fixed synthetic probe only; no upload, no customer data.
import {readDocumentAiConfig,runSyntheticProbe} from './dia01.mjs';
import {createSyntheticReservation} from './quota.mjs';
const ORIGIN='https://www.slbusinessindex.com';
// One durable receipt per reviewed probe version. No caller-supplied attempt ID.
const ATTEMPT='d1a01003-0000-4000-8000-000000000001';
const reply=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff'}});
const denied=(status,code)=>reply(status,{status:code,official_verification:'NOT_CHECKED',recommended_action:'MANUAL_REVIEW'});
export async function handleSyntheticProbe(request,{env={},authorize,query,transport}={}){
  if(env.VERCEL_ENV!=='production'||env.SLBI_DOCUMENT_AI_SYNTHETIC_PROBE_ENABLED!=='true'||!readDocumentAiConfig(env).ready)
    return denied(503,'DISABLED');
  if(request.method!=='POST')return denied(405,'METHOD_NOT_ALLOWED');
  const url=new URL(request.url);
  if(url.origin!==ORIGIN||url.search||request.headers.get('origin')!==ORIGIN||
     request.headers.get('sec-fetch-site')!=='same-origin'||request.headers.get('x-slbi-synthetic-probe')!=='1')
    return denied(403,'ORIGIN_OR_INTENT_DENIED');
  if(request.body!==null||!['0',null].includes(request.headers.get('content-length'))||request.headers.has('transfer-encoding'))
    return denied(400,'BODY_NOT_ALLOWED');
  if(typeof authorize!=='function'||typeof query!=='function'||typeof transport!=='function')return denied(503,'DEPENDENCY_UNAVAILABLE');
  let access;
  try{access=await authorize();}catch{return denied(503,'AUTH_UNAVAILABLE');}
  if(access==='unauthenticated')return denied(401,'SIGN_IN_REQUIRED');
  if(access==='forbidden')return denied(403,'ADMIN_REQUIRED');
  if(access!=='authorized')return denied(503,'AUTH_UNAVAILABLE');
  const result=await runSyntheticProbe({env,transport,reserve:createSyntheticReservation(query,ATTEMPT)});
  const code=result.status==='SYNTHETIC_ANALYSIS_COMPLETE'?200:result.status==='QUOTA_DENIED'?429:503;
  return reply(code,result);
}
