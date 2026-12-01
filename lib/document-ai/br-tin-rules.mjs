// DIA-03.02 isolated BR/TIN consistency rules. No registry calls, IO or approval.
import {evaluateExtraction} from './extraction.mjs';
export const BR_TIN_RULE_VERSION='dia-03.02.0';
const result=(family,checks,reasons)=>({schema_version:BR_TIN_RULE_VERSION,family,checks,reasons,status:reasons.length?'MANUAL_REVIEW':'ANALYSIS_COMPLETE',official_verification:'NOT_CHECKED',recommended_action:'MANUAL_REVIEW'});
const single=f=>f?.state==='VISIBLE'&&f.observations?.length===1?f.observations[0].text:null;
const leap=y=>y%4===0&&(y%100!==0||y%400===0);
function date(s){
 if(typeof s!=='string'||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(s))return false;
 const [y,m,d]=s.split('-').map(Number);
 return y>0&&m>=1&&m<=12&&d>=1&&d<=[31,leap(y)?29:28,31,30,31,30,31,31,30,31,30,31][m-1];
}
function dateCheck(f,asOf,checks,reasons){
 checks.registration_date='NOT_CHECKED';
 if(f?.state!=='VISIBLE')return;
 const s=single(f);
 if(!date(asOf)){reasons.push('TRUSTED_DATE_UNAVAILABLE');return;}
 if(!date(s)){checks.registration_date='AMBIGUOUS';reasons.push('REGISTRATION_DATE_UNPARSED');return;}
 if(s>asOf){checks.registration_date='MISMATCH';reasons.push('REGISTRATION_DATE_IN_FUTURE');return;}
 checks.registration_date='CONSISTENT';
}
export function evaluateBrRules(classification,untrusted,asOf){
 const extracted=evaluateExtraction('BR',classification,untrusted);
 const checks={classification:'NOT_CHECKED',number:'NOT_CHECKED',registration_date:'NOT_CHECKED',ownership:'NOT_CHECKED',issuer_registry:'NOT_CHECKED'};
 if(extracted.report.status!=='ANALYSIS_COMPLETE'||!extracted.restricted_fields)return result('BR',checks,['EXTRACTION_NOT_READY']);
 const f=extracted.restricted_fields,t=classification.document_type;
 checks.classification='CANDIDATE_ONLY';
 const reasons=[];
 const n=single(f.registration_number);
 // No exhaustive official prefix/length inventory. Shape is only a conservative observation.
 // Preserve original text in restricted extraction; never emit the value from these rules.
 if(typeof n!=='string'||n.length>100||!/^[A-Za-z0-9\p{L}\p{M}\p{Nd} .\/_-]+$/u.test(n)||!/\p{Nd}/u.test(n)){
   checks.number='UNRECOGNIZED';reasons.push('BR_NUMBER_REVIEW_REQUIRED');
 }else if(t==='BR_CORPORATE'){
   const compact=n.trim().replace(/ +/g,'');
   if(/^PV[0-9]+$/i.test(compact))checks.number='OBSERVED_PV_PATTERN';
   else {checks.number='UNCONFIRMED_FORMAT';reasons.push('CORPORATE_NUMBER_FORMAT_UNCONFIRMED');}
 }else{
   checks.number='FORMAT_UNCONFIRMED';reasons.push('PROVINCIAL_NUMBER_FORMAT_UNCONFIRMED');
 }
 if(t==='BR_CORPORATE'){
   checks.ownership='SUPPORTING_EVIDENCE_REQUIRED';reasons.push('CORPORATE_OWNERSHIP_EVIDENCE_REQUIRED');
 }else checks.ownership='PRINTED_NAME_PRESENT_NOT_VERIFIED';
 dateCheck(f.registration_date,asOf,checks,reasons);
 return result('BR',checks,reasons);
}
export function evaluateTinRules(classification,untrusted,asOf){
 const checks={classification:'NOT_CHECKED',number:'NOT_CHECKED',registration_date:'NOT_CHECKED',taxpayer_type:'NOT_CHECKED',issuer_registry:'NOT_CHECKED'};
 const extracted=evaluateExtraction('TIN',classification,untrusted);
 if(extracted.report.status!=='ANALYSIS_COMPLETE'||!extracted.restricted_fields)return result('TIN',checks,['EXTRACTION_NOT_READY']);
 checks.classification='CANDIDATE_ONLY';
 const f=extracted.restricted_fields,n=single(f.tin_number),reasons=[];
 // IRD SEC/2025/04 specifies nine digits. No unverified checksum or taxpayer category inference.
 if(typeof n==='string'&&/^[0-9]{9}$/.test(n.trim()))checks.number='FORMAT_MATCH';
 else{checks.number='FORMAT_MISMATCH';reasons.push('TIN_NINE_DIGIT_FORMAT_MISMATCH');}
 dateCheck(f.registration_date,asOf,checks,reasons);
 // Taxpayer category/relationship must come from independent evidence, not name guessing.
 checks.taxpayer_type='UNCONFIRMED';reasons.push('TAXPAYER_RELATIONSHIP_UNCONFIRMED');
 return result('TIN',checks,reasons);
}
// Optional vs mandatory is trusted application policy, not a legal conclusion or provider input.
// This helper has no default, date-based policy or activation effect.
export function evaluateTinPresence(presence,policy){
 if(!['PRESENT','ABSENT'].includes(presence)||!['OPTIONAL','REQUIRED'].includes(policy))return result('TIN',{},['TIN_POLICY_OR_PRESENCE_UNCONFIRMED']);
 if(presence==='PRESENT')return result('TIN',{presence:'PRESENT'},['TIN_ANALYSIS_REQUIRED']);
 if(policy==='REQUIRED')return result('TIN',{presence:'ABSENT'},['TIN_REQUIRED_BY_APPLICATION_POLICY']);
 return result('TIN',{presence:'OPTIONAL_NOT_PROVIDED'},[]);
}
