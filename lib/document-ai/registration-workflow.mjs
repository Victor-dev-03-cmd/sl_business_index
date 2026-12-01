// DIA-04.02: isolated registration analysis orchestration and correction plan.
import {prepareAnalysisManifest,prepareEvidenceIntent,confirmSyntheticEvidence} from './registration-intake.mjs';
import {evaluateClassification} from './classification.mjs';
import {evaluateExtraction,extractionSchema} from './extraction.mjs';
import {evaluateNicExtraction} from './nic-rules.mjs';
import {evaluateBrRules,evaluateTinRules} from './br-tin-rules.mjs';
import {evaluateCrossDocuments} from './name-matching.mjs';
export const WORKFLOW_VERSION='dia-04.02.0';
const families=['BR','NIC','TIN','SUPPORTING'];
const deny=()=>({status:'NOT_AVAILABLE',documents:[],missing_families:[],provider_dispatch:false,real_data_allowed:false,official_verification:'NOT_CHECKED',recommended_action:'MANUAL_REVIEW'});
const exact=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
function recordMatches(r){
 const suffix=r.mime==='image/png'?'png':r.mime==='image/jpeg'?'jpg':null;
 return suffix!==null&&r.bucket==='document-evidence-private'&&r.path===r.ownerId+'/'+r.applicationId+'/'+r.revision+'/'+r.id+'.'+suffix&&Number.isSafeInteger(r.bytes)&&r.bytes>0&&r.bytes<=10485760;
}
// Only trusted server-derived actor/draft/records and synthetic analysis envelopes are accepted.
// No real input adapter, network dispatch, queue, write or reviewer approval.
export function evaluateSyntheticRegistration({actor,draft,records,analyses,policy,asOf}={}){
 const manifest=prepareAnalysisManifest(actor,draft,records,policy);
 if(!manifest.ok||!Array.isArray(analyses)||analyses.length>4||!records.every(recordMatches)||new Set(records.map(r=>r.id)).size!==records.length)return deny();
 const used=new Set(),byFamily=new Map();
 for(const a of analyses){
  if(!exact(a,['verifiedByServer','syntheticOnly','ownerId','applicationId','revision','evidenceId','sha256','classification','extraction'])||a.verifiedByServer!==true||a.syntheticOnly!==true||a.ownerId!==actor.id||a.applicationId!==draft.id||a.revision!==draft.revision||used.has(a.evidenceId))return deny();
  const r=records.find(r=>r.id===a.evidenceId&&r.sha256===a.sha256);
  if(!r)return deny();
  used.add(a.evidenceId);byFamily.set(r.family,a);
 }
 const documents=[],matching={};
 for(const r of records){
  const a=byFamily.get(r.family);
  if(!a){documents.push({family:r.family,status:'ANALYSIS_PENDING',feedback:'SYNTHETIC_ANALYSIS_PENDING'});continue;}
  const c=evaluateClassification(r.family,a.classification);
  if(c.status!=='ANALYSIS_COMPLETE'){
   documents.push({family:r.family,status:c.status==='NEEDS_REUPLOAD'||c.status==='UNSUPPORTED_DOCUMENT'||c.reason==='EXPECTED_DOCUMENT_MISMATCH'?'CORRECTION_REQUIRED':'MANUAL_REVIEW',feedback:c.reason});
   continue;
  }
  const e=evaluateExtraction(r.family,a.classification,a.extraction);
  if(e.report.status!=='ANALYSIS_COMPLETE'){
   documents.push({family:r.family,status:'MANUAL_REVIEW',feedback:e.report.reason});
   continue;
  }
  const rule=r.family==='NIC'?evaluateNicExtraction(a.classification,a.extraction,asOf):r.family==='BR'?evaluateBrRules(a.classification,a.extraction,asOf):r.family==='TIN'?evaluateTinRules(a.classification,a.extraction,asOf):null;
  documents.push({family:r.family,status:'MANUAL_REVIEW',feedback:rule?.status==='MANUAL_REVIEW'?'RULE_REVIEW_REQUIRED':'ANALYSIS_CANDIDATE_ONLY'});
  matching[{BR:'br',NIC:'nic',TIN:'tin',SUPPORTING:'supporting'}[r.family]]={classification:a.classification,extraction:a.extraction};
 }
 // Taxpayer relationship deliberately not inferred or accepted from applicant input.
 const cross=evaluateCrossDocuments(matching);
 const missing=[...manifest.missing_families];
 const status=documents.some(d=>d.status==='CORRECTION_REQUIRED')?'CORRECTION_REQUIRED':missing.length?'EVIDENCE_INCOMPLETE':documents.some(d=>d.status==='ANALYSIS_PENDING')?'ANALYSIS_PENDING':'MANUAL_REVIEW_READY';
 return {schema_version:WORKFLOW_VERSION,status,documents,missing_families:missing,matching_review:cross.checks,provider_dispatch:false,real_data_allowed:false,identity_verified:false,ownership_verified:false,official_verification:'NOT_CHECKED',recommended_action:'MANUAL_REVIEW'};
}
// New revision is a proposal only. A future atomic CAS must commit it; no old evidence/result is carried forward.
export function prepareSyntheticCorrection(context,family){
 const report=evaluateSyntheticRegistration(context);
 if(report.status!=='CORRECTION_REQUIRED'||!families.includes(family)||!report.documents.some(d=>d.family===family&&d.status==='CORRECTION_REQUIRED'))return {ok:false,reason:'CORRECTION_NOT_AVAILABLE'};
 return {ok:true,expected_revision:context.draft.revision,next_revision:context.draft.revision+1,replace_family:family,invalidate_all_prior_analysis:true,provider_dispatch:false};
}
// Fixed fictitious fixtures only. No file inputs, network calls or customer data.
const fixtureId=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const observation=text=>({state:'VISIBLE',observations:[{text,language:'und',printed_side:'UNKNOWN'}]});
function fixtureDocument(type,values){
 return {document_type:type,fields:Object.fromEntries(extractionSchema(type).properties.fields.required.map(k=>[k,k in values?observation(values[k]):{state:'MISSING',observations:null}]))};
}
export function createRegistrationDemoContext(scenario){
 if(!['CROPPED','CORRECTED','MISSING_NIC','REQUIRED_TIN'].includes(scenario))return null;
 const actor={id:fixtureId(1),role:'OWNER',verifiedByServer:true};
 const draft={id:fixtureId(2),ownerId:actor.id,revision:scenario==='CORRECTED'?2:1,status:scenario==='CORRECTED'?'CORRECTION_REQUIRED':'DRAFT'};
 const policy={registrationType:scenario==='MISSING_NIC'?'UNREGISTERED':'REGISTERED',tinPolicy:scenario==='REQUIRED_TIN'?'REQUIRED':'OPTIONAL'};
 const records=[],analyses=[];
 if(scenario!=='MISSING_NIC'){
  const {intent}=prepareEvidenceIntent(actor,draft,{revision:draft.revision,family:'BR',mime:'image/png',bytes:100},()=>fixtureId(draft.revision+2));
  const sha256=(draft.revision===2?'b':'a').repeat(64);
  const {evidence}=confirmSyntheticEvidence(actor,draft,intent,{verifiedByServer:true,syntheticFixture:true,bucket:intent.bucket,path:intent.path,mime:intent.mime,bytes:intent.bytes,sha256});
  records.push(evidence);
  analyses.push({verifiedByServer:true,syntheticOnly:true,ownerId:actor.id,applicationId:draft.id,revision:draft.revision,evidenceId:evidence.id,sha256,classification:{document_type:'BR_CORPORATE',issuer:'ROC',province:null,form:'FORM_2A',quality:scenario==='CROPPED'?'CROPPED':'READABLE',visible_title:true,qr_present:null},extraction:fixtureDocument('BR_CORPORATE',{business_name:'SYNTHETIC EXAMPLE COMPANY',registration_number:'PV 00000000'})});
 }
 return {actor,draft,records,analyses,policy,asOf:'2026-12-02'};
}
export function registrationDemo(scenario){
 const ctx=createRegistrationDemoContext(scenario);
 if(!ctx)return deny();
 return evaluateSyntheticRegistration(ctx);
}
