import test from 'node:test';
import assert from 'node:assert/strict';
import {DOCUMENT_TYPES,PROVINCES,CLASSIFICATION_SCHEMA,parseClassification,evaluateClassification} from '../../lib/document-ai/classification.mjs';
// Fabricated enum responses only, no certificate artwork or PII.
const base={document_type:'BR_CORPORATE',issuer:'ROC',province:null,form:'FORM_2A',quality:'READABLE',visible_title:true,qr_present:null};
const make=(patch={})=>({...base,...patch});
test('corporate national and Form 1 supporting are distinct',()=>{
 assert.equal(evaluateClassification('BR',base).status,'ANALYSIS_COMPLETE');
 const form1=make({document_type:'CORPORATE_SUPPORTING_DOCUMENT',form:'FORM_1'});
 assert.equal(evaluateClassification('BR',form1).reason,'EXPECTED_DOCUMENT_MISMATCH');
 assert.equal(evaluateClassification('SUPPORTING',form1).status,'ANALYSIS_COMPLETE');
 assert.equal(evaluateClassification('BR',make({province:'NORTHERN'})).reason,'CONFLICTING_OR_MISSING_EVIDENCE');
});
test('all nine provincial enum fixtures and two registration families',()=>{
 for(const province of PROVINCES)for(const document_type of ['BR_SOLE_PROPRIETOR','BR_PARTNERSHIP']){
 const c=make({province,document_type,issuer:'PROVINCIAL_BUSINESS_NAMES',form:'UNKNOWN',qr_present:false});
 assert.equal(evaluateClassification('BR',c).status,'ANALYSIS_COMPLETE');
 assert.equal(evaluateClassification('BR',{...c,province:null}).reason,'PROVINCE_UNKNOWN');
 }
});
test('old/new NIC and TIN separate; QR absence does not reject',()=>{
 for(const document_type of ['NIC_OLD','NIC_NEW','TIN']){
 const tin=document_type==='TIN';
 const c=make({document_type,issuer:tin?'IRD':'DRP',form:'NOT_APPLICABLE',qr_present:false});
 assert.equal(evaluateClassification(tin?'TIN':'NIC',c).status,'ANALYSIS_COMPLETE');
 assert.equal(evaluateClassification('BR',c).reason,'EXPECTED_DOCUMENT_MISMATCH');
 }
});
test('unrelated, ambiguous, wrong quality and contradictions are not approvals',()=>{
 const other=make({document_type:'OTHER',issuer:'NOT_APPLICABLE',form:'NOT_APPLICABLE',visible_title:false});
 assert.equal(evaluateClassification('NIC',other).status,'UNSUPPORTED_DOCUMENT');
 for(const document_type of ['UNKNOWN','BR_UNKNOWN_FORMAT','NIC_UNKNOWN_FORMAT'])assert.equal(evaluateClassification('BR',make({document_type})).status,'MANUAL_REVIEW');
 for(const quality of ['CROPPED','UNREADABLE'])assert.equal(evaluateClassification('BR',make({quality})).status,'NEEDS_REUPLOAD');
 assert.equal(evaluateClassification('BR',make({quality:'UNKNOWN'})).status,'MANUAL_REVIEW');
 assert.equal(evaluateClassification('BR',make({visible_title:null})).status,'MANUAL_REVIEW');
 assert.equal(evaluateClassification('BR',make({issuer:'IRD'})).status,'MANUAL_REVIEW');
});
test('strict JSON, PII and model-provided approval disallowed',()=>{
 for(const bad of [null,[],{},make({name:'fixture'}),make({overall_status:'APPROVED'}),make({qr_present:'true'}),make({province:'OTHER'}),make({document_type:'UNKNOWN_NEW'})]){
 assert.equal(parseClassification(bad),null);
 assert.equal(evaluateClassification('BR',bad).reason,'INVALID_PROVIDER_OUTPUT');
 }
 assert.equal(evaluateClassification('INVALID',base).reason,'INVALID_EXPECTED_FAMILY');
 assert.equal(CLASSIFICATION_SCHEMA.properties.document_type.enum.length,DOCUMENT_TYPES.length);
});
test('no class can issue official verification or approval',()=>{
 for(const document_type of DOCUMENT_TYPES){
 const r=evaluateClassification('BR',make({document_type}));
 assert.equal(r.official_verification,'NOT_CHECKED');assert.equal(r.recommended_action,'MANUAL_REVIEW');
 }
});
