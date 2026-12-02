// Trusted server orchestration contract for the upcoming authenticated private intake route.
// Must load exact immutable bytes and the frozen registration payload from owner-scoped storage.
// A successful response requires an atomic persisted receipt, never a client score.
import {createHash} from 'node:crypto';
import {liveScanConfig,scanDocumentImage} from './live-image-scan.mjs';
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);
const fail=status=>({status,canSubmit:false,documents:[],score:0,maxScore:0,official_verification:'NOT_CHECKED'});
export async function verifyPrivateEvidence({env={},actor,applicationId,loadEvidence,inspectImage,reserve,transport,recordReceipt}={}){
 if(!liveScanConfig(env).ready)return fail('SCAN_DISABLED');
 if(actor?.emailConfirmed!==true||actor?.serverAuthenticated!==true||!uuid(actor.id)||!uuid(applicationId)||typeof loadEvidence!=='function'||typeof recordReceipt!=='function')return fail('SCAN_UNAVAILABLE');
 try{
  const d=await loadEvidence({ownerId:actor.id,applicationId});
  if(!d||d.ownerId!==actor.id||d.applicationId!==applicationId||d.state!=='UPLOADING'||d.consentRecorded!==true||!Number.isSafeInteger(d.revision)||d.revision<1||typeof d.form?.registered!=='boolean'||!Array.isArray(d.files))return fail('SCAN_UNAVAILABLE');
  const required=d.form.registered?['proof']:['proof','portrait'];
  if(d.form.tinNumber)required.push('tin');
  if(required.some(key=>d.files.filter(f=>f.key===key).length!==1))return fail('CORRECTION_REQUIRED');
  const documents=[],digests={};
  for(const key of required){
   const f=d.files.find(f=>f.key===key);
   if(!Buffer.isBuffer(f.bytes)||f.bytes.length<1||f.bytes.length>10485760||f.immutable!==true||createHash('sha256').update(f.bytes).digest('hex')!==f.sha256)return fail('SCAN_UNAVAILABLE');
   digests[key]=f.sha256;
   if(key==='portrait'){
    // No biometric matching or transmission of a standalone selfie to Gemini.
    const p=await inspectImage(f,{maxBytes:10485760});
    if(p?.inspected!==true||!Buffer.isBuffer(p.bytes)||!p.bytes.length||!['image/jpeg','image/png'].includes(p.mime))return fail('CORRECTION_REQUIRED');
    documents.push({family:'PORTRAIT',status:'MANUAL_REVIEW_REQUIRED',reason:'HUMAN_PHOTO_REVIEW',checks:{},score:0,maxScore:0});continue;
   }
   const family=key==='tin'?'TIN':d.form.registered?'BR':'NIC';
   const report=await scanDocumentImage({env,context:{authorizedOwner:true,consentRecorded:true,immutableEvidence:true,family,form:d.form,asOf:d.asOf},source:f,inspectImage,reserve,transport});
   documents.push({family,...report});
   if(['SCAN_UNAVAILABLE','SCAN_DISABLED','CORRECTION_REQUIRED'].includes(report.status))return {...fail(report.status),documents};
  }
  // Uncertain fields go to staff only if a usable document and exact reference match exist.
  // Corporate/partnership authority and portrait are always reserved for staff.
  if(documents.some(r=>r.family!=='PORTRAIT'&&(r.checks?.document_type!=='MATCH'||r.checks?.image_readability!=='MATCH'||r.checks?.reference_number!=='MATCH')))return {...fail('CORRECTION_REQUIRED'),documents};
  const score=documents.reduce((s,r)=>s+r.score,0),maxScore=documents.reduce((s,r)=>s+r.maxScore,0);
  const report={status:'READY_FOR_ADMIN_REVIEW',documents,score,maxScore,official_verification:'NOT_CHECKED'};
  // Atomic CAS must confirm owner, app revision, digests and frozen payload at write time.
  // Until the DB adapter exists, this cannot return canSubmit:true in production.
  const persisted=await recordReceipt({ownerId:actor.id,applicationId,revision:d.revision,digests,report});
  if(persisted!==true)return fail('SCAN_UNAVAILABLE');
  return {...report,canSubmit:true};
 }catch{return fail('SCAN_UNAVAILABLE');}
}
