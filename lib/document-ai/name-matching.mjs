// DIA-03.03: isolated evidence comparison, never identity or ownership authentication.
// No IO, model invocation, persistence, or raw name/identifier output.
import {evaluateExtraction} from './extraction.mjs';
export const MATCHING_VERSION='dia-03.03.0';
const report=(checks,reasons)=>({schema_version:MATCHING_VERSION,status:'MANUAL_REVIEW',checks,reasons,identity_verified:false,ownership_verified:false,official_verification:'NOT_CHECKED',recommended_action:'MANUAL_REVIEW'});
function normalized(text){
 if(typeof text!=='string'||text.length>500||/[\p{Cc}\p{Cf}]/u.test(text))return null;
 const s=text.normalize('NFC').trim().replace(/ +/g,' ').toLowerCase().normalize('NFC');
 if(!s||!/\p{L}/u.test(s)||!/^[\p{L}\p{M} .'\u2019-]+$/u.test(s))return null;
 const scripts=[/\p{Script=Latin}/u,/\p{Script=Tamil}/u,/\p{Script=Sinhala}/u].map((r,i)=>r.test(s)?i:null).filter(i=>i!==null);
 if(scripts.length!==1)return null;
 const allowed=[/^[\p{Script=Latin}\p{M} .'\u2019-]+$/u,/^[\p{Script=Tamil}\p{M} .'\u2019-]+$/u,/^[\p{Script=Sinhala}\p{M} .'\u2019-]+$/u][scripts[0]];
 return allowed.test(s)?{s,script:scripts[0]}:null;
}
// Latin initials only; ordered tokens and at least one complete shared name.
// No fuzzy similarity score, token reordering, transliteration or suffix removal.
function initials(a,b){
 const x=a.split(' '),y=b.split(' ');
 if(x.length!==y.length||x.length<2)return false;
 let shared=0,expanded=0;
 for(let i=0;i<x.length;i++){
  if(x[i]===y[i]){if(/^[a-z]{2,}$/u.test(x[i]))shared++;continue;}
  const first=/^[a-z]\.?$/u.test(x[i]),second=/^[a-z]\.?$/u.test(y[i]);
  if(first===second)return false;
  const short=first?x[i]:y[i],long=first?y[i]:x[i];
  if(!/^[a-z]{2,}$/u.test(long)||short[0]!==long[0])return false;
  expanded++;
 }
 return shared>0&&expanded>0;
}
export function comparePrintedNames(left,right,{allowInitials=true}={}){
 const a=normalized(left),b=normalized(right);
 if(!a||!b)return 'UNSUPPORTED_OR_MISSING_NAME';
 if(a.script!==b.script)return 'CROSS_SCRIPT_REVIEW';
 if(a.s===b.s)return 'EXACT_TEXT_CANDIDATE';
 if(allowInitials&&a.script===0&&initials(a.s,b.s))return 'INITIALS_CANDIDATE';
 return 'TEXT_DIFFERS_REVIEW';
}
const values=f=>f?.state==='VISIBLE'&&Array.isArray(f.observations)?f.observations.map(o=>o.text):[];
function compareFields(a,b,allowInitials=true){
 const x=values(a),y=values(b);
 if(!x.length||!y.length)return 'EVIDENCE_MISSING';
 const pairs=x.flatMap(l=>y.map(r=>comparePrintedNames(l,r,{allowInitials})));
 // Never silently select one of multiple printed names/partners as the owner.
 if(x.length!==1||y.length!==1){
  return pairs.includes('EXACT_TEXT_CANDIDATE')||pairs.includes('INITIALS_CANDIDATE')?'MULTIPLE_OBSERVATIONS_REVIEW':'MULTIPLE_UNRESOLVED_OBSERVATIONS';
 }
 return pairs[0];
}
function extracted(expected,doc){
 if(!doc||typeof doc!=='object')return null;
 const r=evaluateExtraction(expected,doc.classification,doc.extraction);
 return r.report.status==='ANALYSIS_COMPLETE'?r.restricted_fields:null;
}
// Trusted context must be supplied by a future server authorization layer.
// taxpayerRelationship is an independently selected comparison target, NOT verified by this function.
export function evaluateCrossDocuments({nic,br,tin,supporting,taxpayerRelationship}={}){
 const checks={nic_br:'NOT_CHECKED',corporate_supporting_company:'NOT_CHECKED',corporate_supporting_person:'NOT_CHECKED',tin_relationship:'NOT_CHECKED',tin_name:'NOT_CHECKED'};
 const reasons=['HUMAN_IDENTITY_AND_OWNERSHIP_REVIEW_REQUIRED'];
 const n=extracted('NIC',nic),b=extracted('BR',br);
 if(!n)reasons.push('NIC_EXTRACTION_NOT_READY');
 if(!b)reasons.push('BR_EXTRACTION_NOT_READY');
 const type=b?br.classification.document_type:null;
 if(n&&b){
  if(type==='BR_CORPORATE'){
   checks.nic_br='NOT_APPLICABLE_COMPANY_CERTIFICATE';
   const s=extracted('SUPPORTING',supporting);
   if(!s)reasons.push('CORPORATE_SUPPORTING_EVIDENCE_REQUIRED');
   else{
    checks.corporate_supporting_company=compareFields(b.business_name,s.business_name,false);
    checks.corporate_supporting_person=checks.corporate_supporting_company==='EXACT_TEXT_CANDIDATE'?compareFields(n.full_name,s.director_names):'SUPPORTING_COMPANY_LINK_UNCONFIRMED';
    // Matching company names and director names cannot establish a current legal appointment.
    reasons.push('CORPORATE_LINK_AND_AUTHORITY_UNVERIFIED');
   }
  }else{
   checks.nic_br=compareFields(n.full_name,type==='BR_PARTNERSHIP'?b.partner_names:b.owner_name);
  }
 }
 if(tin===null||tin===undefined){checks.tin_relationship='NOT_PROVIDED';}
 else{
  const t=extracted('TIN',tin);
  if(!t)reasons.push('TIN_EXTRACTION_NOT_READY');
  else if(taxpayerRelationship==='INDIVIDUAL'){
   checks.tin_relationship='INDIVIDUAL_COMPARISON_ONLY';
   checks.tin_name=n?compareFields(n.full_name,t.taxpayer_name):'EVIDENCE_MISSING';
  }else if(taxpayerRelationship==='COMPANY'&&type==='BR_CORPORATE'){
   checks.tin_relationship='COMPANY_COMPARISON_ONLY';
   checks.tin_name=compareFields(b.business_name,t.taxpayer_name,false);
  }else{
   checks.tin_relationship='UNCONFIRMED';
   reasons.push('TAXPAYER_RELATIONSHIP_UNCONFIRMED');
  }
 }
 return report(checks,reasons);
}
