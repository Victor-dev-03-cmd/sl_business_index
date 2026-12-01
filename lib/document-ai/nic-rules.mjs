// DIA-03.01 isolated NIC consistency checks, never issuer authentication.
// No I/O, no persistence, no full identifiers or inferred personal attributes returned.
import {evaluateExtraction} from './extraction.mjs';
export const NIC_RULE_VERSION='dia-03.01.0';
const leap=y=>y%4===0&&(y%100!==0||y%400===0);
const lengths=y=>[31,leap(y)?29:28,31,30,31,30,31,31,30,31,30,31];
function dateParts(value){
 if(typeof value!=='string'||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value))return null;
 const [y,m,d]=value.split('-').map(Number);
 if(y<1||m<1||m>12||d<1||d>lengths(y)[m-1])return null;
 return {y,m,d};
}
function ordinal(date,fixed){
 const days=fixed?[31,29,31,30,31,30,31,31,30,31,30,31]:lengths(date.y);
 return days.slice(0,date.m-1).reduce((a,b)=>a+b,0)+date.d;
}
const genders=new Map([['male','M'],['female','F'],['ஆண்','M'],['பெண்','F'],['පිරිමි','M'],['ස්ත්‍රී','F'],['ගැහැණු','F']]);
function readGender(value){
 return typeof value==='string'?genders.get(value.normalize('NFC').trim().toLowerCase())??null:null;
}
const result=(format,checks,reasons)=>({schema_version:NIC_RULE_VERSION,format,checks,reasons,status:reasons.length?'MANUAL_REVIEW':'ANALYSIS_COMPLETE',official_verification:'NOT_CHECKED',recommended_action:'MANUAL_REVIEW'});
// asOf is a trusted backend civil date, mandatory. No century guessing or age-based denial.
export function checkNicConsistency({number,printedDob,printedGender,expectedType,asOf}={}){
 const checks={format:'NOT_CHECKED',year:'NOT_CHECKED',day:'NOT_CHECKED',gender:'NOT_CHECKED',checksum:'NOT_IMPLEMENTED'};
 const reasons=[];
 const now=dateParts(asOf);
 if(!now)return result(null,checks,['TRUSTED_DATE_UNAVAILABLE']);
 const n=typeof number==='string'?number.trim():'';
 const old=/^[0-9]{9}[vVxX]$/.test(n),modern=/^[0-9]{12}$/.test(n);
 if(!old&&!modern){checks.format='MISMATCH';return result(null,checks,['NIC_FORMAT_UNRECOGNIZED']);}
 const format=old?'NIC_OLD':'NIC_NEW'; checks.format='MATCH';
 if(expectedType!==format){checks.format='MISMATCH';reasons.push('DOCUMENT_SUBTYPE_MISMATCH');}
 const block=Number(n.slice(old?2:4,old?5:7));
 const female=block>=501&&block<=866;
 const valid=female||(block>=1&&block<=366);
 if(!valid){checks.day='MISMATCH';reasons.push('DAY_BLOCK_OUT_OF_RANGE');return result(format,checks,reasons);}
 const day=female?block-500:block;
 const year=Number(n.slice(0,old?2:4));
 if(modern&&(year<1||year>now.y)){checks.year='MISMATCH';reasons.push('ENCODED_YEAR_OUT_OF_RANGE');}
 const dob=dateParts(printedDob);
 if(!dob){reasons.push('PRINTED_DOB_MISSING_OR_AMBIGUOUS');}
 else if(printedDob>asOf){checks.year='MISMATCH';reasons.push('PRINTED_DOB_IN_FUTURE');}
 else{
  checks.year=(old?dob.y%100:dob.y)===year?'MATCH':'MISMATCH';
  if(checks.year==='MISMATCH')reasons.push('BIRTH_YEAR_MISMATCH');
  // Official primary source for exact legacy calendar convention not confirmed.
  // Only assert match when both candidate conventions agree. Do not reject if one matches.
  const calendar=ordinal(dob,false),fixed=ordinal(dob,true);
  if(day===calendar&&day===fixed)checks.day='MATCH';
  else if(day===calendar||day===fixed){checks.day='AMBIGUOUS';reasons.push('CALENDAR_CONVENTION_UNCONFIRMED');}
  else{checks.day='MISMATCH';reasons.push('BIRTH_DAY_MISMATCH');}
 }
 const g=readGender(printedGender);
 if(g===null)reasons.push('PRINTED_GENDER_MISSING_OR_UNRECOGNIZED');
 else{checks.gender=g===(female?'F':'M')?'MATCH':'MISMATCH';if(checks.gender==='MISMATCH')reasons.push('PRINTED_GENDER_MISMATCH');}
 return result(format,checks,reasons);
}
function single(field){
 return field?.state==='VISIBLE'&&field.observations?.length===1?field.observations[0].text:null;
}
export function evaluateNicExtraction(classification,untrusted,asOf){
 const extracted=evaluateExtraction('NIC',classification,untrusted);
 if(extracted.report.status!=='ANALYSIS_COMPLETE'||!extracted.restricted_fields)return result(null,{},['EXTRACTION_NOT_READY']);
 const f=extracted.restricted_fields;
 return checkNicConsistency({number:single(f.nic_number),printedDob:single(f.date_of_birth),printedGender:single(f.printed_gender),expectedType:classification.document_type,asOf});
}
