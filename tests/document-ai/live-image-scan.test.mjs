import test from 'node:test';
import assert from 'node:assert/strict';
import {compareExtractedForm,scanDocumentImage,liveScanConfig} from '../../lib/document-ai/live-image-scan.mjs';
import {extractionSchema} from '../../lib/document-ai/extraction.mjs';
const env={VERCEL_ENV:'production',SLBI_DOCUMENT_AI_ENABLED:'true',SLBI_DOCUMENT_AI_REAL_DATA_ENABLED:'true',SLBI_DOCUMENT_AI_LIVE_SCAN_ENABLED:'true',SLBI_DOCUMENT_AI_PRIVACY_REVIEW_APPROVED:'true',SLBI_DOCUMENT_AI_ESCALATION_ENABLED:'false',SLBI_DOCUMENT_AI_PROVIDER:'gemini',SLBI_DOCUMENT_AI_MODEL:'gemini-3.5-flash-lite',SLBI_DOCUMENT_AI_GEMINI_API_KEY:'fictional-key',SLBI_DOCUMENT_AI_MAX_DAILY_REQUESTS:'10',SLBI_DOCUMENT_AI_MAX_MONTHLY_USD:'1',SLBI_DOCUMENT_AI_MAX_FILE_BYTES:'10485760'};
const c={document_type:'BR_SOLE_PROPRIETOR',issuer:'PROVINCIAL_BUSINESS_NAMES',province:'NORTHERN',form:'OTHER',quality:'READABLE',visible_title:true,qr_present:null};
const form={identifier:'SAMPLE/001',business:'Example Trading',owner:'Example Person',email:'fixture@example.invalid',tinNumber:''};
const observation=text=>({state:'VISIBLE',observations:[{text,language:'und',printed_side:'FRONT'}]});
const doc=(type,fields)=>({document_type:type,fields:Object.fromEntries(extractionSchema(type).properties.fields.required.map(k=>[k,k in fields?observation(fields[k]):{state:'MISSING',observations:null}]))});
const e=doc(c.document_type,{registration_number:form.identifier,business_name:form.business,owner_name:form.owner});
const context={authorizedOwner:true,consentRecorded:true,immutableEvidence:true,family:'BR',form,asOf:'2026-12-02'};
const response=x=>new Response(JSON.stringify({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(x)}]}}]}));
test('matching BR counts observed fields, not authenticity; no raw data returned',()=>{
 const r=compareExtractedForm({family:'BR',classification:c,extraction:e,form,asOf:context.asOf});
 assert.equal(r.status,'MATCHED_FOR_ADMIN_REVIEW');assert.equal(r.score,5);assert.equal(r.maxScore,5);
 assert.equal(r.official_verification,'NOT_CHECKED');assert.equal(r.email_document_link,'NOT_CHECKED');assert.equal(r.address,'NOT_SCORED');
 for(const v of Object.values(form).filter(Boolean))assert.ok(!JSON.stringify(r).includes(v));
});
test('wrong number or same-script name mismatch requires correction; cross-script requires review',()=>{
 for(const patch of [{identifier:'SAMPLE/002'},{owner:'Different Person'},{business:'Different Trading'}])assert.equal(compareExtractedForm({family:'BR',classification:c,extraction:e,form:{...form,...patch},asOf:context.asOf}).status,'CORRECTION_REQUIRED');
 assert.equal(compareExtractedForm({family:'BR',classification:c,extraction:e,form:{...form,owner:'மாதிரி பெயர்'},asOf:context.asOf}).status,'MANUAL_REVIEW_REQUIRED');
});
test('corporate certificate is not owner proof; NIC matching and mismatch use real rule contract',()=>{
 const corporate={...c,document_type:'BR_CORPORATE',issuer:'ROC',province:null,form:'FORM_2A'};
 assert.equal(compareExtractedForm({family:'BR',classification:corporate,extraction:doc('BR_CORPORATE',{registration_number:'PV 00001',business_name:form.business}),form:{...form,identifier:'PV 00001'},asOf:context.asOf}).status,'MANUAL_REVIEW_REQUIRED');
 const nic={...c,document_type:'NIC_NEW',issuer:'DRP',province:null,form:'NOT_APPLICABLE'};
 const ne=doc('NIC_NEW',{nic_number:'200000100001',full_name:form.owner,date_of_birth:'2000-01-01',printed_gender:'male'});
 const input={family:'NIC',classification:nic,extraction:ne,form:{...form,identifier:'200000100001'},asOf:context.asOf};
 assert.equal(compareExtractedForm(input).status,'MATCHED_FOR_ADMIN_REVIEW');
 assert.equal(compareExtractedForm({...input,form:{...input.form,identifier:'200000100002'}}).status,'CORRECTION_REQUIRED');
});
test('strict activation and trusted server provenance are required before any IO',async()=>{
 assert.equal(liveScanConfig(env).ready,true);
 const never=()=>{throw Error('unexpected call');};
 for(const key of ['SLBI_DOCUMENT_AI_ENABLED','SLBI_DOCUMENT_AI_REAL_DATA_ENABLED','SLBI_DOCUMENT_AI_LIVE_SCAN_ENABLED','SLBI_DOCUMENT_AI_PRIVACY_REVIEW_APPROVED']){
  const r=await scanDocumentImage({env:{...env,[key]:'false'},context,inspectImage:never,reserve:never,transport:never});assert.equal(r.status,'SCAN_DISABLED');
 }
 for(const key of ['authorizedOwner','consentRecorded','immutableEvidence']){
  const r=await scanDocumentImage({env,context:{...context,[key]:false},inspectImage:never,reserve:never,transport:never});assert.equal(r.status,'SCAN_UNAVAILABLE');
 }
});
test('Gemini classification then extraction use independent quota and no form PII in requests',async()=>{
 const events=[],responses=[c,e];
 const result=await scanDocumentImage({env,context,source:null,inspectImage:async()=>({inspected:true,mime:'image/png',bytes:Buffer.from('synthetic')}),reserve:async()=>{events.push('reserve');return true;},transport:async(url,init)=>{events.push('transport');assert.ok(url.startsWith('https://generativelanguage.googleapis.com/'));for(const v of Object.values(form).filter(Boolean))assert.ok(!init.body.includes(v));return response(responses.shift());}});
 assert.deepEqual(events,['reserve','transport','reserve','transport']);assert.equal(result.status,'MATCHED_FOR_ADMIN_REVIEW');
});
test('unrelated image, quota denial, unsafe inspection and provider failure never succeed',async()=>{
 const other={...c,document_type:'OTHER',issuer:'NOT_APPLICABLE',province:null,form:'NOT_APPLICABLE',visible_title:false};
 const base={env,context,source:null,inspectImage:async()=>({inspected:true,mime:'image/png',bytes:Buffer.from('synthetic')}),reserve:async()=>true};
 let calls=0;
 const r=await scanDocumentImage({...base,transport:async()=>{calls++;return response(other);}});assert.equal(r.status,'CORRECTION_REQUIRED');assert.equal(calls,1);
 assert.equal((await scanDocumentImage({...base,reserve:async()=>false,transport:async()=>{calls++;return response(c);}})).status,'SCAN_UNAVAILABLE');assert.equal(calls,1);
 assert.equal((await scanDocumentImage({...base,inspectImage:async()=>({inspected:false}),transport:async()=>{calls++;return response(c);}})).status,'CORRECTION_REQUIRED');assert.equal(calls,1);
 assert.equal((await scanDocumentImage({...base,transport:async()=>new Response('',{status:429})})).status,'SCAN_UNAVAILABLE');
 assert.equal((await scanDocumentImage({...base,transport:async()=>response({bad:true})})).status,'MANUAL_REVIEW_REQUIRED');
});

import {createHash} from 'node:crypto';
import {verifyPrivateEvidence} from '../../lib/document-ai/private-evidence-scan.mjs';
test('admin submission requires an owner-bound immutable evidence receipt',async()=>{
 const ownerId='00000000-0000-4000-8000-000000000011',applicationId='00000000-0000-4000-8000-000000000012',bytes=Buffer.from('fictional-image');
 const sha256=createHash('sha256').update(bytes).digest('hex');
 const draft={ownerId,applicationId,state:'UPLOADING',consentRecorded:true,revision:1,form:{...form,registered:true},asOf:context.asOf,files:[{key:'proof',immutable:true,bytes,sha256}]};
 let records=0;
 const run=async(patch={})=>{
  const responses=[c,e];
  return verifyPrivateEvidence({env,actor:{id:ownerId,emailConfirmed:true,serverAuthenticated:true},applicationId,loadEvidence:async()=>draft,inspectImage:async()=>({inspected:true,mime:'image/png',bytes}),reserve:async()=>true,transport:async()=>response(responses.shift()),recordReceipt:async(receipt)=>{records++;assert.equal(receipt.ownerId,ownerId);assert.equal(receipt.revision,1);assert.equal(receipt.digests.proof,sha256);return true;},...patch});
 };
 assert.equal((await run()).canSubmit,true);assert.equal(records,1);
 assert.equal((await run({recordReceipt:async()=>false})).canSubmit,false);
 assert.equal((await run({loadEvidence:async()=>({...draft,ownerId:applicationId})})).canSubmit,false);
 assert.equal((await run({loadEvidence:async()=>({...draft,files:[{...draft.files[0],sha256:'0'.repeat(64)}]})})).canSubmit,false);
 assert.equal((await run({loadEvidence:async()=>({...draft,form:{...draft.form,registered:false}})})).canSubmit,false);
 assert.equal(records,1);
});
