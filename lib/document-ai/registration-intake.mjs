// DIA-04.01: isolated private evidence intake contract. No live uploads or persistence.
import {randomUUID} from 'node:crypto';
export const INTAKE_VERSION='dia-04.01.0';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
const revision=x=>Number.isSafeInteger(x)&&x>=1&&x<Number.MAX_SAFE_INTEGER;
const families=['BR','NIC','TIN','SUPPORTING'];
const allowedMime=['image/png','image/jpeg'];
const exact=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const deny=reason=>({ok:false,reason,provider_dispatch:false});
const digest=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const bucket='document-evidence-private';
function scope(actor,draft){
 // These are trusted server records, not request payload. No live adapter exists.
 return actor?.verifiedByServer===true&&actor?.role==='OWNER'&&uuid(actor.id)&&uuid(draft?.id)&&draft.ownerId===actor.id&&revision(draft.revision)&&['DRAFT','CORRECTION_REQUIRED'].includes(draft.status);
}
export function prepareEvidenceIntent(actor,draft,request,serverId=randomUUID){
 if(!scope(actor,draft))return deny('NOT_AVAILABLE');
 if(!exact(request,['revision','family','mime','bytes']))return deny('INVALID_REQUEST');
 if(request.revision!==draft.revision)return deny('STALE_REVISION');
 if(!families.includes(request.family)||!allowedMime.includes(request.mime)||!Number.isSafeInteger(request.bytes)||request.bytes<1||request.bytes>10485760)return deny('INVALID_FILE_METADATA');
 const id=serverId();
 if(!uuid(id))return deny('SERVER_ID_UNAVAILABLE');
 const ext=request.mime==='image/png'?'png':'jpg';
 return {ok:true,provider_dispatch:false,intent:{id,ownerId:actor.id,applicationId:draft.id,revision:draft.revision,family:request.family,bucket,path:actor.id+'/'+draft.id+'/'+draft.revision+'/'+id+'.'+ext,mime:request.mime,bytes:request.bytes,state:'PREPARED',syntheticOnly:true}};
}
// Storage evidence MUST come from server-side inspection, never a client assertion.
// Returning a candidate is not a signed upload URL, write, or atomic commit.
export function confirmSyntheticEvidence(actor,draft,intent,observed){
 if(!scope(actor,draft))return deny('NOT_AVAILABLE');
 if(!intent||intent.ownerId!==actor.id||intent.applicationId!==draft.id||intent.revision!==draft.revision)return deny('NOT_AVAILABLE');
 if(!uuid(intent.id)||intent.state!=='PREPARED'||intent.syntheticOnly!==true||!families.includes(intent.family)||!allowedMime.includes(intent.mime)||!Number.isSafeInteger(intent.bytes)||intent.bytes<1||intent.bytes>10485760)return deny('INVALID_INTENT');
 const expected=actor.id+'/'+draft.id+'/'+draft.revision+'/'+intent.id+(intent.mime==='image/png'?'.png':'.jpg');
 if(intent.bucket!==bucket||intent.path!==expected)return deny('INVALID_INTENT');
 if(!exact(observed,['verifiedByServer','syntheticFixture','bucket','path','mime','bytes','sha256'])||observed.verifiedByServer!==true||observed.syntheticFixture!==true||observed.bucket!==bucket||observed.path!==expected||observed.mime!==intent.mime||observed.bytes!==intent.bytes||!digest(observed.sha256))return deny('EVIDENCE_NOT_CONFIRMED');
 // Adapter must persist only under atomic compare-and-swap and unique receipt; no live adapter.
 return {ok:true,provider_dispatch:false,expected_revision:draft.revision,evidence:{id:intent.id,ownerId:actor.id,applicationId:draft.id,revision:draft.revision,family:intent.family,bucket,path:expected,mime:intent.mime,bytes:intent.bytes,sha256:observed.sha256,state:'SYNTHETIC_READY',syntheticOnly:true}};
}
export function prepareAnalysisManifest(actor,draft,records,policy){
 if(!scope(actor,draft))return deny('NOT_AVAILABLE');
 if(!Array.isArray(records)||records.length>4||!['REGISTERED','UNREGISTERED'].includes(policy?.registrationType)||!['OPTIONAL','REQUIRED'].includes(policy?.tinPolicy))return deny('POLICY_OR_EVIDENCE_INVALID');
 const seen=new Set(),hashes=new Set();
 for(const r of records){
  if(!r||r.ownerId!==actor.id||r.applicationId!==draft.id||r.revision!==draft.revision)return deny('NOT_AVAILABLE');
  if(!uuid(r.id)||r.state!=='SYNTHETIC_READY'||r.syntheticOnly!==true||!families.includes(r.family)||!digest(r.sha256)||seen.has(r.family)||hashes.has(r.sha256))return deny('EVIDENCE_NOT_CONFIRMED');
  seen.add(r.family);hashes.add(r.sha256);
 }
 const required=policy.registrationType==='REGISTERED'?['BR']:['NIC'];
 if(policy.tinPolicy==='REQUIRED')required.push('TIN');
 const missing=required.filter(x=>!seen.has(x));
 return {ok:true,schema_version:INTAKE_VERSION,missing_families:missing,status:missing.length?'EVIDENCE_INCOMPLETE':'MANUAL_REVIEW_READY',provider_dispatch:false,real_data_allowed:false,official_verification:'NOT_CHECKED',recommended_action:'MANUAL_REVIEW'};
}
// Strict applicant-facing projection: no identifiers, paths, hashes, document fields or raw provider results.
export function intakePublicSummary(manifest){
 if(manifest?.ok!==true||!['EVIDENCE_INCOMPLETE','MANUAL_REVIEW_READY'].includes(manifest.status)||!Array.isArray(manifest.missing_families)||manifest.missing_families.some(x=>!families.includes(x)))return {status:'MANUAL_REVIEW',provider_dispatch:false};
 return {status:manifest.status,missing_families:[...new Set(manifest.missing_families)],provider_dispatch:false,official_verification:'NOT_CHECKED',recommended_action:'MANUAL_REVIEW'};
}
