// DIA-LIVE candidate: server-only image analysis; no automatic identity or ownership decision.
// Provider transport, content inspection and durable quota are injected by a trusted server adapter.
// No route, storage access, approval, logs, or raw extracted text in the returned report.
import {CLASSIFICATION_PROMPT,CLASSIFICATION_SCHEMA,evaluateClassification} from './classification.mjs';
import {EXTRACTION_PROMPT,extractionSchema,evaluateExtraction} from './extraction.mjs';
import {comparePrintedNames} from './name-matching.mjs';
import {evaluateNicExtraction} from './nic-rules.mjs';
import {evaluateBrRules,evaluateTinRules} from './br-tin-rules.mjs';
export const LIVE_SCAN_VERSION='dia-live-scan-01';
const MODEL='gemini-3.5-flash-lite';
const MAX_BYTES=10*1024*1024;
const safe=(status,checks={},reason=status)=>({version:LIVE_SCAN_VERSION,status,reason,checks,score:Object.values(checks).filter(v=>v==='MATCH').length,maxScore:Object.values(checks).filter(v=>v==='MATCH'||v==='MISMATCH'||v==='REVIEW').length,official_verification:'NOT_CHECKED',recommended_action:'MANUAL_REVIEW'});
function limit(s,max){return typeof s==='string'&&/^\d+$/.test(s)&&Number(s)>0&&Number(s)<=max?Number(s):0;}
export function liveScanConfig(env={}){
 const get=k=>env['SLBI_DOCUMENT_AI_'+k],daily=limit(get('MAX_DAILY_REQUESTS'),100),monthly=limit(get('MAX_MONTHLY_USD'),10),bytes=limit(get('MAX_FILE_BYTES'),MAX_BYTES);
 return {ready:env.VERCEL_ENV==='production'&&get('ENABLED')==='true'&&get('REAL_DATA_ENABLED')==='true'&&get('LIVE_SCAN_ENABLED')==='true'&&get('PRIVACY_REVIEW_APPROVED')==='true'&&get('ESCALATION_ENABLED')==='false'&&get('PROVIDER')==='gemini'&&get('MODEL')===MODEL&&typeof get('GEMINI_API_KEY')==='string'&&!!get('GEMINI_API_KEY').trim()&&!!daily&&!!monthly&&!!bytes,daily,monthly,bytes};
}
const obs=f=>f?.state==='VISIBLE'&&Array.isArray(f.observations)?f.observations.map(o=>o.text):[];
const identifier=s=>typeof s==='string'?s.normalize('NFC').trim().replace(/ +/g,' ').toUpperCase():'';
const exactIdentifier=(field,entered)=>{const a=obs(field);return a.length!==1||!identifier(entered)?'REVIEW':identifier(a[0])===identifier(entered)?'MATCH':'MISMATCH';};
function nameMatch(field,entered,initials=true){
 const a=obs(field);
 if(a.length!==1)return 'REVIEW';
 const v=comparePrintedNames(entered,a[0],{allowInitials:initials});
 return v==='EXACT_TEXT_CANDIDATE'?'MATCH':v==='TEXT_DIFFERS_REVIEW'?'MISMATCH':'REVIEW';
}
export function compareExtractedForm({family,classification,extraction,form,asOf}={}){
 if(!form||typeof form.identifier!=='string'||typeof form.owner!=='string'||typeof form.business!=='string')return safe('INVALID_FORM');
 const c=evaluateClassification(family,classification);
 if(c.status!=='ANALYSIS_COMPLETE')return safe(c.status==='NEEDS_REUPLOAD'||c.status==='UNSUPPORTED_DOCUMENT'||c.reason==='EXPECTED_DOCUMENT_MISMATCH'?'CORRECTION_REQUIRED':'MANUAL_REVIEW_REQUIRED',{},c.reason);
 const e=evaluateExtraction(family,classification,extraction);
 if(e.report.status!=='ANALYSIS_COMPLETE')return safe('MANUAL_REVIEW_REQUIRED',{},e.report.reason);
 const f=e.restricted_fields,t=classification.document_type;
 const checks={document_type:'MATCH',image_readability:'MATCH'};
 if(family==='NIC'){
  checks.reference_number=exactIdentifier(f.nic_number,form.identifier);
  checks.owner_name=nameMatch(f.full_name,form.owner);
  const rules=evaluateNicExtraction(classification,extraction,asOf);
  // Rule outcomes are advisory; never interpret them as official authenticity.
  if(Object.values(rules.checks).includes('MISMATCH'))checks.document_rules='MISMATCH';
  else if(rules.status==='MANUAL_REVIEW')checks.document_rules='REVIEW';
 }else if(family==='BR'){
  checks.reference_number=exactIdentifier(f.registration_number,form.identifier);
  checks.business_name=nameMatch(f.business_name,form.business,false);
  if(t==='BR_SOLE_PROPRIETOR')checks.owner_name=nameMatch(f.owner_name,form.owner);
  else checks.owner_authority='REVIEW'; // company/partnership authority requires staff evidence
  const rules=evaluateBrRules(classification,extraction,asOf);
  if(Object.values(rules.checks).includes('MISMATCH'))checks.document_rules='MISMATCH';
  else if(rules.reasons.some(reason=>reason!=='PROVINCIAL_NUMBER_FORMAT_UNCONFIRMED'&&reason!=='CORPORATE_OWNERSHIP_EVIDENCE_REQUIRED'))checks.document_rules='REVIEW';
 }else if(family==='TIN'){
  checks.reference_number=exactIdentifier(f.tin_number,form.tinNumber);
  checks.taxpayer_relationship='REVIEW';
  const rules=evaluateTinRules(classification,extraction,asOf);
  if(Object.values(rules.checks).includes('MISMATCH')||Object.values(rules.checks).includes('FORMAT_MISMATCH'))checks.document_rules='MISMATCH';
  else if(rules.status==='MANUAL_REVIEW')checks.document_rules='REVIEW';
 }else return safe('INVALID_FAMILY');
 // Email ownership is not established by a BR/NIC. Address difference is not a hard failure.
 const status=Object.values(checks).includes('MISMATCH')?'CORRECTION_REQUIRED':Object.values(checks).includes('REVIEW')?'MANUAL_REVIEW_REQUIRED':'MATCHED_FOR_ADMIN_REVIEW';
 return {...safe(status,checks),email_document_link:'NOT_CHECKED',address:'NOT_SCORED'};
}
async function boundedJson(response){
 const reader=response.body?.getReader();if(!reader)throw Error('missing response');
 const chunks=[];let n=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>65536){await reader.cancel();throw Error('response too large');}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
async function call({transport,reserve,env,cfg,image,prompt,schema,maxOutputTokens}){
 // Must reserve separately BEFORE each provider request, even when later parsing fails.
 if(await reserve({maxDailyRequests:cfg.daily,maxMonthlyUsd:cfg.monthly,maxOutputTokens})!==true)throw Error('quota');
 const response=await transport('https://generativelanguage.googleapis.com/v1beta/models/'+MODEL+':generateContent',{
 method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000),
 headers:{'Content-Type':'application/json','x-goog-api-key':env.SLBI_DOCUMENT_AI_GEMINI_API_KEY},
 body:JSON.stringify({systemInstruction:{parts:[{text:prompt}]},contents:[{role:'user',parts:[{text:'Inspect only this document image. Return the specified JSON.'},{inlineData:{mimeType:image.mime,data:image.bytes.toString('base64')}}]}],generationConfig:{candidateCount:1,maxOutputTokens,responseMimeType:'application/json',responseJsonSchema:schema}})
 });
 if(!response.ok){void response.body?.cancel().catch(()=>{});throw Error('provider unavailable');}
 const data=await boundedJson(response),c=data?.candidates;
 if(!Array.isArray(c)||c.length!==1||c[0].finishReason!=='STOP')throw Error('invalid response');
 const parts=c[0].content?.parts;
 if(!Array.isArray(parts))throw Error('invalid parts');
 const visible=parts.filter(p=>p?.thought!==true);
 if(visible.length!==1||typeof visible[0].text!=='string')throw Error('invalid output');
 return JSON.parse(visible[0].text);
}
export async function scanDocumentImage({env={},context,source,inspectImage,reserve,transport}={}){
 const cfg=liveScanConfig(env);
 // A caller must obtain consent and owner-scoped immutable evidence on the server.
 // Browser-supplied claims must never be accepted as this trusted context.
 if(!cfg.ready)return safe('SCAN_DISABLED');
 if(context?.authorizedOwner!==true||context?.consentRecorded!==true||context?.immutableEvidence!==true||!['BR','NIC','TIN'].includes(context.family)||typeof inspectImage!=='function'||typeof reserve!=='function'||typeof transport!=='function')return safe('SCAN_UNAVAILABLE');
 try{
  // The inspector must decode, bound dimensions, strip metadata, scan and re-encode.
  const image=await inspectImage(source,{maxBytes:cfg.bytes});
  if(!image||image.inspected!==true||!Buffer.isBuffer(image.bytes)||image.bytes.length<1||image.bytes.length>cfg.bytes||!['image/png','image/jpeg'].includes(image.mime))return safe('CORRECTION_REQUIRED',{},'INVALID_IMAGE');
  const common={transport,reserve,env,cfg,image};
  const classification=await call({...common,prompt:CLASSIFICATION_PROMPT,schema:CLASSIFICATION_SCHEMA,maxOutputTokens:512});
  const c=evaluateClassification(context.family,classification);
  if(c.status!=='ANALYSIS_COMPLETE')return safe(c.status==='NEEDS_REUPLOAD'||c.status==='UNSUPPORTED_DOCUMENT'||c.reason==='EXPECTED_DOCUMENT_MISMATCH'?'CORRECTION_REQUIRED':'MANUAL_REVIEW_REQUIRED',{},c.reason);
  const schema=extractionSchema(classification.document_type);if(!schema)return safe('MANUAL_REVIEW_REQUIRED');
  const extraction=await call({...common,prompt:EXTRACTION_PROMPT,schema,maxOutputTokens:4096});
  return compareExtractedForm({family:context.family,classification,extraction,form:context.form,asOf:context.asOf});
 }catch{return safe('SCAN_UNAVAILABLE');}
}
