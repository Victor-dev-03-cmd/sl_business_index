// OCR preparation only: no OCR execution, provider, upload or raw text logging.
// Trusted private adapter supplies extracted fields after authorized content validation.
export type ExtractedField=Readonly<{value:string;confidence:number}>;
export type Comparison='candidate_match'|'candidate_mismatch'|'manual_required';
export function compareExtracted(expected:string,field:ExtractedField|null,kind:'name'|'identifier'):Comparison{
 if(kind!=='name'&&kind!=='identifier')return 'manual_required';
 if(!field||typeof field.value!=='string'||typeof expected!=='string'||!Number.isFinite(field.confidence)||field.confidence<0.95||field.confidence>1||expected.length>512||field.value.length>512)return 'manual_required';
 const normalize=(v:string)=>kind==='name'?v.normalize('NFC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('en-US'):v.normalize('NFC').trim();
 const a=normalize(expected),b=normalize(field.value);
 if(!a||!b||/[\u0000-\u001f\u007f]/u.test(a+b))return 'manual_required';
 return a===b?'candidate_match':'candidate_mismatch';
}
// A text match is not identity, authenticity or ownership verification.
