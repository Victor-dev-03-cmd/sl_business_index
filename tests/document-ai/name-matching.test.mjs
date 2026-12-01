import test from 'node:test';
import assert from 'node:assert/strict';
import {comparePrintedNames,evaluateCrossDocuments} from '../../lib/document-ai/name-matching.mjs';
import {extractionSchema} from '../../lib/document-ai/extraction.mjs';
const o=(text,language='und')=>({text,language,printed_side:'UNKNOWN'});
const f=(...texts)=>({state:'VISIBLE',observations:texts.map(x=>typeof x==='string'?o(x):x)});
const base={document_type:'BR_CORPORATE',issuer:'ROC',province:null,form:'FORM_2A',quality:'READABLE',visible_title:true,qr_present:null};
function doc(type,patch,fields){
 const c={...base,document_type:type,...patch};
 return {classification:c,extraction:{document_type:type,fields:Object.fromEntries(extractionSchema(type).properties.fields.required.map(k=>[k,fields[k]??{state:'MISSING',observations:null}]))}};
}
const nic=doc('NIC_OLD',{issuer:'DRP',form:'NOT_APPLICABLE'},{full_name:f('Example Person'),nic_number:f('SYNTHETIC-ID'),date_of_birth:f('2000-01-01')});
const br=doc('BR_SOLE_PROPRIETOR',{issuer:'PROVINCIAL_BUSINESS_NAMES',province:'NORTHERN',form:'UNKNOWN'},{business_name:f('Example Shop'),registration_number:f('SYNTHETIC-BR'),owner_name:f('Example Person')});
const corp=doc('BR_CORPORATE',{}, {business_name:f('Example Company'),registration_number:f('SYNTHETIC-PV')});
const support=(company='Example Company')=>doc('CORPORATE_SUPPORTING_DOCUMENT',{form:'FORM_1'},{business_name:f(company),director_names:f('Example Person')});
const tin=(name)=>doc('TIN',{issuer:'IRD',form:'NOT_APPLICABLE'},{taxpayer_name:f(name),tin_number:f('SYNTHETIC-TIN')});
test('conservative Unicode exact text for Latin Tamil Sinhala',()=>{
 for(const [a,b] of [[' EXAMPLE  Person ','example person'],['மாதிரி பெயர்','மாதிரி பெயர்'],['ආදර්ශ නම','ආදර්ශ නම'],['Café Example','Cafe\u0301 Example']])assert.equal(comparePrintedNames(a,b),'EXACT_TEXT_CANDIDATE');
 assert.equal(comparePrintedNames('Example Person','Person Example'),'TEXT_DIFFERS_REVIEW');
 assert.equal(comparePrintedNames('Example Person','Example Persons'),'TEXT_DIFFERS_REVIEW');
});
test('initials separate, no initials-only or company expansion',()=>{
 assert.equal(comparePrintedNames('E. Person','Example Person'),'INITIALS_CANDIDATE');
 assert.equal(comparePrintedNames('E. P.','Example Person'),'TEXT_DIFFERS_REVIEW');
 assert.equal(comparePrintedNames('E. Person','Example Person',{allowInitials:false}),'TEXT_DIFFERS_REVIEW');
 assert.equal(comparePrintedNames('Example Person','Example Company'),'TEXT_DIFFERS_REVIEW');
});
test('cross-script and mixed-script never matched automatically',()=>{
 assert.equal(comparePrintedNames('Example Person','மாதிரி பெயர்'),'CROSS_SCRIPT_REVIEW');
 assert.equal(comparePrintedNames('Example Person','ආදර්ශ නම'),'CROSS_SCRIPT_REVIEW');
 for(const bad of ['Example\u202e Person','Exаmple Person','Example123',null,''])assert.equal(comparePrintedNames(bad,'Example Person'),'UNSUPPORTED_OR_MISSING_NAME');
});
test('sole proprietor exact text is evidence only; multiple partners ambiguous',()=>{
 let r=evaluateCrossDocuments({nic,br});
 assert.equal(r.checks.nic_br,'EXACT_TEXT_CANDIDATE');
 const partner=doc('BR_PARTNERSHIP',{issuer:'PROVINCIAL_BUSINESS_NAMES',province:'WESTERN',form:'UNKNOWN'},{business_name:f('Example Shop'),registration_number:f('SYNTHETIC-BR'),partner_names:f('Example Person','Other Person')});
 r=evaluateCrossDocuments({nic,br:partner});
 assert.equal(r.checks.nic_br,'MULTIPLE_OBSERVATIONS_REVIEW');
 assert.equal(r.ownership_verified,false);
});
test('corporate BR cannot substitute for personal or appointment evidence',()=>{
 let r=evaluateCrossDocuments({nic,br:corp});
 assert.equal(r.checks.nic_br,'NOT_APPLICABLE_COMPANY_CERTIFICATE');
 assert.ok(r.reasons.includes('CORPORATE_SUPPORTING_EVIDENCE_REQUIRED'));
 r=evaluateCrossDocuments({nic,br:corp,supporting:support()});
 assert.equal(r.checks.corporate_supporting_person,'EXACT_TEXT_CANDIDATE');
 assert.equal(r.ownership_verified,false);
 r=evaluateCrossDocuments({nic,br:corp,supporting:support('Other Company')});
 assert.equal(r.checks.corporate_supporting_person,'SUPPORTING_COMPANY_LINK_UNCONFIRMED');
});
test('individual and corporate TIN compare different targets only with explicit context',()=>{
 assert.equal(evaluateCrossDocuments({nic,br:corp,tin:tin('Example Company'),taxpayerRelationship:'COMPANY'}).checks.tin_name,'EXACT_TEXT_CANDIDATE');
 assert.equal(evaluateCrossDocuments({nic,br:corp,tin:tin('Example Person'),taxpayerRelationship:'INDIVIDUAL'}).checks.tin_name,'EXACT_TEXT_CANDIDATE');
 assert.equal(evaluateCrossDocuments({nic,br:corp,tin:tin('Example Company')}).checks.tin_relationship,'UNCONFIRMED');
 assert.equal(evaluateCrossDocuments({nic,br,tin:tin('Example Shop'),taxpayerRelationship:'COMPANY'}).checks.tin_relationship,'UNCONFIRMED');
});
test('invalid extraction or missing evidence cannot authorize; results exclude raw data',()=>{
 const r=evaluateCrossDocuments({nic,br:{...br,classification:{...br.classification,quality:'CROPPED'}},tin:tin('Example Person'),taxpayerRelationship:'INDIVIDUAL'});
 assert.ok(r.reasons.includes('BR_EXTRACTION_NOT_READY'));
 for(const result of [r,evaluateCrossDocuments({nic,br:corp,supporting:support(),tin:tin('Example Company'),taxpayerRelationship:'COMPANY'}),evaluateCrossDocuments()]){
 assert.equal(result.status,'MANUAL_REVIEW');assert.equal(result.identity_verified,false);assert.equal(result.ownership_verified,false);assert.equal(result.official_verification,'NOT_CHECKED');
 for(const s of ['Example Person','Example Company','SYNTHETIC','2000-01-01'])assert.ok(!JSON.stringify(result).includes(s));
 }
});
