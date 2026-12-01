import test from 'node:test';
import assert from 'node:assert/strict';
import {extractionSchema,evaluateExtraction,extractionPublicSummary} from '../../lib/document-ai/extraction.mjs';
const base={document_type:'BR_CORPORATE',issuer:'ROC',province:null,form:'FORM_2A',quality:'READABLE',visible_title:true,qr_present:null};
const absent=(state='MISSING')=>({state,observations:null});
const visible=(text,language='und',printed_side='UNKNOWN')=>({state:'VISIBLE',observations:[{text,language,printed_side}]});
const data=(type,values={})=>({document_type:type,fields:Object.fromEntries(extractionSchema(type).properties.fields.required.map(k=>[k,values[k]??absent()]))});
const corporate=data('BR_CORPORATE',{business_name:{state:'VISIBLE',observations:[{text:'மாதிரி நிறுவனம்',language:'ta',printed_side:'FRONT'},{text:'ආදර්ශ සමාගම',language:'si',printed_side:'FRONT'},{text:'Synthetic Example Company',language:'en',printed_side:'FRONT'}]},registration_number:visible('SYNTHETIC-ONLY')});
test('Tamil Sinhala English literal observations preserved independently',()=>{
 const r=evaluateExtraction('BR',base,corporate);
 assert.equal(r.report.status,'ANALYSIS_COMPLETE');
 assert.deepEqual(r.restricted_fields.business_name,corporate.fields.business_name);
 assert.equal(r.restricted_fields.business_address.observations,null);
 assert.equal(r.report.official_verification,'NOT_CHECKED');
 assert.equal(r.report.recommended_action,'MANUAL_REVIEW');
});
test('missing or unreadable core evidence is manual review, no invented text',()=>{
 for(const state of ['MISSING','UNREADABLE','NOT_APPLICABLE']){
 const r=evaluateExtraction('BR',base,data('BR_CORPORATE',{business_name:absent(state),registration_number:visible('SYNTHETIC-ONLY')}));
 assert.equal(r.report.status,'MANUAL_REVIEW');assert.deepEqual(r.report.missing_fields,['business_name']);assert.equal(r.restricted_fields.business_name.observations,null);
 }
});
test('classification mismatch or poor quality prevents extraction',()=>{
 for(const c of [{...base,quality:'CROPPED'},{...base,issuer:'IRD'},{...base,visible_title:false}]){
 const r=evaluateExtraction('BR',c,corporate);assert.equal(r.report.reason,'CLASSIFICATION_NOT_READY');assert.equal(r.restricted_fields,null);
 }
 assert.equal(evaluateExtraction('NIC',base,corporate).restricted_fields,null);
});
test('corporate, provincial, supporting, old/new NIC and TIN contracts are distinct',()=>{
 const fixtures=[
 ['BR',{...base,document_type:'BR_SOLE_PROPRIETOR',issuer:'PROVINCIAL_BUSINESS_NAMES',province:'NORTHERN',form:'UNKNOWN'},['business_name','registration_number','owner_name']],
 ['BR',{...base,document_type:'BR_PARTNERSHIP',issuer:'PROVINCIAL_BUSINESS_NAMES',province:'WESTERN',form:'UNKNOWN'},['business_name','registration_number','partner_names']],
 ['SUPPORTING',{...base,document_type:'CORPORATE_SUPPORTING_DOCUMENT',form:'FORM_1'},['business_name','director_names']],
 ...['NIC_OLD','NIC_NEW'].map(document_type=>['NIC',{...base,document_type,issuer:'DRP',form:'NOT_APPLICABLE'},['full_name','nic_number','date_of_birth']]),
 ['TIN',{...base,document_type:'TIN',issuer:'IRD',form:'NOT_APPLICABLE'},['taxpayer_name','tin_number']]
 ];
 for(const [expected,c,keys] of fixtures){
 const d=data(c.document_type,Object.fromEntries(keys.map(k=>[k,visible('SYNTHETIC-FIXTURE')])));
 assert.equal(evaluateExtraction(expected,c,d).report.status,'ANALYSIS_COMPLETE');
 }
 assert.equal(extractionSchema('OTHER'),null);assert.equal(extractionSchema('UNKNOWN'),null);assert.equal(extractionSchema('__proto__'),null);
 assert.ok(!extractionSchema('BR_CORPORATE').properties.fields.required.includes('owner_name'));
});
test('strict output rejects injected fields, mismatched types, malformed observations',()=>{
 for(const bad of [
 {...corporate,approval:'APPROVED'}, {...corporate,document_type:'TIN'},
 {...corporate,fields:{...corporate.fields,qr_payload:'bad'}},
 ...[visible(''),visible('x'.repeat(501)),visible('x\u202e'),visible('x','fr'),visible('x','en','SIDE'),{state:'MISSING',observations:[]},{state:'VISIBLE',observations:[]},{state:'VISIBLE',observations:[{text:'x',language:'en',printed_side:'FRONT',confidence:99}]}].map(v=>({...corporate,fields:{...corporate.fields,business_name:v}}))
 ]){
 const r=evaluateExtraction('BR',base,bad);assert.equal(r.report.reason,'INVALID_EXTRACTION_OUTPUT');assert.equal(r.restricted_fields,null);
 }
});
test('public projection never exposes restricted strings or raw response',()=>{
 const s=JSON.stringify(extractionPublicSummary('BR',base,corporate));
 for(const secret of ['மாதிரி நிறுவனம்','ආදර්ශ සමාගම','Synthetic Example Company','SYNTHETIC-ONLY','restricted_fields','observations'])assert.ok(!s.includes(secret));
});
test('dates remain literal, duplicate observations rejected, no language inference',()=>{
 const r=evaluateExtraction('BR',base,{...corporate,fields:{...corporate.fields,registration_date:visible('01/02/20XX')}});
 assert.equal(r.restricted_fields.registration_date.observations[0].text,'01/02/20XX');
 const o=corporate.fields.business_name.observations[0];
 const dup={...corporate,fields:{...corporate.fields,business_name:{state:'VISIBLE',observations:[o,o]}}};
 assert.equal(evaluateExtraction('BR',base,dup).restricted_fields,null);
});
