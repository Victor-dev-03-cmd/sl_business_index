import test from 'node:test';
import assert from 'node:assert/strict';
import {checkNicConsistency,evaluateNicExtraction} from '../../lib/document-ai/nic-rules.mjs';
// Algorithmic fixtures, unverified and not sourced from issued identity cards.
// All results must stay free of raw identity numbers, DOB and encoded gender values.
const base={number:'000010000V',printedDob:'2000-01-01',printedGender:'ஆண்',expectedType:'NIC_OLD',asOf:'2026-12-02'};
const run=(patch={})=>checkNicConsistency({...base,...patch});
test('old format including lowercase X/V, new format, no guessed century',()=>{
 assert.equal(run().status,'ANALYSIS_COMPLETE');
 assert.equal(run({number:'000010000x',printedDob:'1900-01-01'}).checks.year,'MATCH');
 assert.equal(run({number:'200000100000',expectedType:'NIC_NEW',printedGender:'පිරිමි'}).status,'ANALYSIS_COMPLETE');
 assert.equal(run({number:'200050100000',expectedType:'NIC_NEW',printedGender:'பெண்'}).checks.gender,'MATCH');
});
test('strict lengths, subtype, bad characters, out-of-range day blocks',()=>{
 for(const number of ['123','000010000A','20000010000X','2000001000000','００００１００００V'])assert.equal(run({number}).checks.format,'MISMATCH');
 assert.ok(run({expectedType:'NIC_NEW'}).reasons.includes('DOCUMENT_SUBTYPE_MISMATCH'));
 for(const block of ['000','367','500','867','999'])assert.ok(run({number:'00'+block+'0000V'}).reasons.includes('DAY_BLOCK_OUT_OF_RANGE'));
});
test('strict civil dates and leap-year rules, no ambiguous date parsing',()=>{
 assert.equal(run({number:'000600000V',printedDob:'2000-02-29'}).checks.day,'MATCH');
 assert.equal(run({number:'000600000V',printedDob:'1900-02-29'}).checks.day,'NOT_CHECKED');
 assert.ok(run({printedDob:'01/02/2000'}).reasons.includes('PRINTED_DOB_MISSING_OR_AMBIGUOUS'));
 assert.ok(run({printedDob:'2027-01-01'}).reasons.includes('PRINTED_DOB_IN_FUTURE'));
 assert.ok(run({asOf:null}).reasons.includes('TRUSTED_DATE_UNAVAILABLE'));
});
test('non-leap calendar convention differences go to review, not false rejection',()=>{
 for(const block of ['060','061']){
 const r=run({number:'01'+block+'0000V',printedDob:'2001-03-01'});
 assert.equal(r.checks.day,'AMBIGUOUS');assert.equal(r.status,'MANUAL_REVIEW');
 }
 assert.equal(run({number:'010620000V',printedDob:'2001-03-01'}).checks.day,'MISMATCH');
 assert.equal(run({number:'003660000V',printedDob:'2000-12-31'}).checks.day,'MATCH');
});
test('year, printed gender mismatches and unknown values reported without inference',()=>{
 assert.ok(run({printedDob:'2001-01-01'}).reasons.includes('BIRTH_YEAR_MISMATCH'));
 assert.ok(run({printedGender:'female'}).reasons.includes('PRINTED_GENDER_MISMATCH'));
 for(const printedGender of [null,'unknown','other'])assert.ok(run({printedGender}).reasons.includes('PRINTED_GENDER_MISSING_OR_UNRECOGNIZED'));
 assert.equal(run({number:'209900100000',expectedType:'NIC_NEW'}).checks.year,'MISMATCH');
});
test('integration requires a valid NIC extraction, no raw identifiers in result',()=>{
 const c={document_type:'NIC_OLD',issuer:'DRP',province:null,form:'NOT_APPLICABLE',quality:'READABLE',visible_title:true,qr_present:null};
 const obs=text=>({state:'VISIBLE',observations:[{text,language:'und',printed_side:'FRONT'}]});
 const d={document_type:'NIC_OLD',fields:{full_name:obs('SYNTHETIC FIXTURE'),nic_number:obs(base.number),date_of_birth:obs(base.printedDob),printed_gender:obs(base.printedGender)}};
 const r=evaluateNicExtraction(c,d,base.asOf);
 assert.equal(r.status,'ANALYSIS_COMPLETE');
 assert.equal(r.official_verification,'NOT_CHECKED');
 assert.equal(r.recommended_action,'MANUAL_REVIEW');
 assert.equal(r.checks.checksum,'NOT_IMPLEMENTED');
 for(const raw of [base.number,base.printedDob,base.printedGender,'SYNTHETIC FIXTURE'])assert.ok(!JSON.stringify(r).includes(raw));
 assert.equal(evaluateNicExtraction({...c,quality:'CROPPED'},d,base.asOf).status,'MANUAL_REVIEW');
});
