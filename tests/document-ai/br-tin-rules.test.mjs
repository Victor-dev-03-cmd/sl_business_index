import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateBrRules,evaluateTinRules,evaluateTinPresence} from '../../lib/document-ai/br-tin-rules.mjs';
import {extractionSchema} from '../../lib/document-ai/extraction.mjs';
import {PROVINCES} from '../../lib/document-ai/classification.mjs';
const base={document_type:'BR_CORPORATE',issuer:'ROC',province:null,form:'FORM_2A',quality:'READABLE',visible_title:true,qr_present:false};
const asOf='2026-12-02';
const visible=text=>({state:'VISIBLE',observations:[{text,language:'und',printed_side:'UNKNOWN'}]});
function fixture(type,fields={}){return {document_type:type,fields:Object.fromEntries(extractionSchema(type).properties.fields.required.map(k=>[k,k in fields?visible(fields[k]):{state:'MISSING',observations:null}]))};}
const br=(fields={})=>fixture('BR_CORPORATE',{business_name:'SYNTHETIC COMPANY',registration_number:'PV 00000000',...fields});
const tinC={...base,document_type:'TIN',issuer:'IRD',form:'NOT_APPLICABLE'};
const tin=(fields={})=>fixture('TIN',{taxpayer_name:'SYNTHETIC TAXPAYER',tin_number:'000000000',...fields});
test('national corporate pattern never proves ownership or authenticity',()=>{
 const r=evaluateBrRules(base,br(),asOf);
 assert.equal(r.checks.number,'OBSERVED_PV_PATTERN');
 assert.ok(r.reasons.includes('CORPORATE_OWNERSHIP_EVIDENCE_REQUIRED'));
 assert.equal(r.status,'MANUAL_REVIEW');
 assert.equal(r.official_verification,'NOT_CHECKED');
 assert.equal(r.recommended_action,'MANUAL_REVIEW');
 assert.equal(evaluateBrRules(base,br({registration_number:'PB 000'}),asOf).checks.number,'UNCONFIRMED_FORMAT');
});
test('all nine provinces and both provincial types remain format-unconfirmed',()=>{
 for(const province of PROVINCES)for(const document_type of ['BR_SOLE_PROPRIETOR','BR_PARTNERSHIP']){
 const c={...base,document_type,issuer:'PROVINCIAL_BUSINESS_NAMES',province,form:'UNKNOWN'};
 const d=fixture(document_type,{business_name:'SYNTHETIC BUSINESS',registration_number:'மா/00/000', [document_type==='BR_PARTNERSHIP'?'partner_names':'owner_name']:'SYNTHETIC PERSON'});
 const r=evaluateBrRules(c,d,asOf);assert.equal(r.checks.number,'FORMAT_UNCONFIRMED');assert.equal(r.status,'MANUAL_REVIEW');
 }
});
test('unknown/contradictory, Form 1 or missing core evidence not accepted as BR',()=>{
 for(const c of [{...base,issuer:'IRD'},{...base,quality:'CROPPED'},{...base,document_type:'CORPORATE_SUPPORTING_DOCUMENT',form:'FORM_1'}])assert.equal(evaluateBrRules(c,br(),asOf).reasons[0],'EXTRACTION_NOT_READY');
 assert.equal(evaluateBrRules(base,fixture('BR_CORPORATE',{business_name:'FIXTURE'}),asOf).reasons[0],'EXTRACTION_NOT_READY');
 assert.equal(evaluateBrRules(base,br({registration_number:'invalid'}),asOf).checks.number,'UNRECOGNIZED');
});
test('TIN nine digits, no QR requirement or inference of taxpayer relationship',()=>{
 const r=evaluateTinRules(tinC,tin(),asOf);assert.equal(r.checks.number,'FORMAT_MATCH');assert.equal(r.checks.taxpayer_type,'UNCONFIRMED');
 for(const n of ['12345678','1234567890','123-456-789','１２３４５６７８９','ABCDEFGHI'])assert.equal(evaluateTinRules(tinC,tin({tin_number:n}),asOf).checks.number,'FORMAT_MISMATCH');
 assert.equal(evaluateTinRules({...tinC,issuer:'ROC'},tin(),asOf).reasons[0],'EXTRACTION_NOT_READY');
});
test('literal dates only: future, invalid, ambiguous and trusted date missing',()=>{
 for(const [s,expected] of [['2024-02-29','CONSISTENT'],['2025-02-29','AMBIGUOUS'],['01/02/2025','AMBIGUOUS'],['2027-01-01','MISMATCH']]){
 assert.equal(evaluateBrRules(base,br({registration_date:s}),asOf).checks.registration_date,expected);
 assert.equal(evaluateTinRules(tinC,tin({registration_date:s}),asOf).checks.registration_date,expected);
 }
 assert.ok(evaluateTinRules(tinC,tin({registration_date:'2025-01-01'}),null).reasons.includes('TRUSTED_DATE_UNAVAILABLE'));
});
test('TIN policy has no default or automatic date transition',()=>{
 assert.equal(evaluateTinPresence('ABSENT','OPTIONAL').checks.presence,'OPTIONAL_NOT_PROVIDED');
 assert.equal(evaluateTinPresence('ABSENT','REQUIRED').status,'MANUAL_REVIEW');
 assert.equal(evaluateTinPresence('PRESENT','OPTIONAL').status,'MANUAL_REVIEW');
 assert.equal(evaluateTinPresence('ABSENT',undefined).status,'MANUAL_REVIEW');
});
test('safe results contain no raw names, numbers or dates and never authorize',()=>{
 for(const r of [evaluateBrRules(base,br({registration_date:'2025-01-01'}),asOf),evaluateTinRules(tinC,tin(),asOf),evaluateTinPresence('ABSENT','OPTIONAL')]){
 const json=JSON.stringify(r);for(const text of ['SYNTHETIC','00000000','2025-01-01','APPROVED'])assert.ok(!json.includes(text));
 assert.equal(r.recommended_action,'MANUAL_REVIEW');assert.equal(r.official_verification,'NOT_CHECKED');
 }
});
