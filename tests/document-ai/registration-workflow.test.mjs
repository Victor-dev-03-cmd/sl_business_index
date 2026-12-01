import test from 'node:test';
import assert from 'node:assert/strict';
import {registrationDemo,createRegistrationDemoContext,evaluateSyntheticRegistration,prepareSyntheticCorrection} from '../../lib/document-ai/registration-workflow.mjs';
test('cropped fixture triggers correction and fresh revision plan',()=>{
 const c=createRegistrationDemoContext('CROPPED');
 const r=evaluateSyntheticRegistration(c);
 assert.equal(r.status,'CORRECTION_REQUIRED');assert.equal(r.documents[0].feedback,'CAPTURE_QUALITY');
 assert.deepEqual(prepareSyntheticCorrection(c,'BR'),{ok:true,expected_revision:1,next_revision:2,replace_family:'BR',invalidate_all_prior_analysis:true,provider_dispatch:false});
 assert.equal(prepareSyntheticCorrection(c,'NIC').ok,false);
});
test('corrected new revision runs classification extraction and BR rules, not approval',()=>{
 const r=registrationDemo('CORRECTED');
 assert.equal(r.status,'MANUAL_REVIEW_READY');assert.equal(r.documents[0].feedback,'RULE_REVIEW_REQUIRED');
 assert.equal(r.ownership_verified,false);assert.equal(r.official_verification,'NOT_CHECKED');
});
test('explicit required family policy and missing analysis',()=>{
 assert.deepEqual(registrationDemo('MISSING_NIC').missing_families,['NIC']);
 assert.deepEqual(registrationDemo('REQUIRED_TIN').missing_families,['TIN']);
 const c=createRegistrationDemoContext('CORRECTED');assert.equal(evaluateSyntheticRegistration({...c,analyses:[]}).status,'ANALYSIS_PENDING');
});
test('old revision, cross-owner/app, changed hash and duplicate envelope fail closed',()=>{
 const c=createRegistrationDemoContext('CORRECTED'),old=createRegistrationDemoContext('CROPPED');
 assert.equal(evaluateSyntheticRegistration({...c,analyses:old.analyses}).status,'NOT_AVAILABLE');
 for(const patch of [{ownerId:'other'},{applicationId:'other'},{sha256:'c'.repeat(64)},{syntheticOnly:false},{verifiedByServer:false},{evidenceId:'different'}]){
 assert.equal(evaluateSyntheticRegistration({...c,analyses:[{...c.analyses[0],...patch}]}).status,'NOT_AVAILABLE');
 }
 assert.equal(evaluateSyntheticRegistration({...c,analyses:[c.analyses[0],c.analyses[0]]}).status,'NOT_AVAILABLE');
 assert.equal(evaluateSyntheticRegistration({...c,records:[{...c.records[0],path:'public/file'}]}).status,'NOT_AVAILABLE');
});
test('no raw identifiers or paths in any demo result, no external dispatch',()=>{
 for(const scenario of ['CROPPED','CORRECTED','MISSING_NIC','REQUIRED_TIN','INVALID']){
 const r=registrationDemo(scenario),s=JSON.stringify(r);
 assert.equal(r.provider_dispatch,false);assert.equal(r.real_data_allowed,false);
 for(const raw of ['PV 00000000','SYNTHETIC EXAMPLE COMPANY','00000000-0000','document-evidence-private','aaaaaa'])assert.ok(!s.includes(raw));
 assert.equal(r.recommended_action,'MANUAL_REVIEW');
 }
});
test('wrong family feedback, invalid extraction manual review',()=>{
 const c=createRegistrationDemoContext('CORRECTED'),a=c.analyses[0];
 const unrelated={...a.classification,document_type:'OTHER',issuer:'NOT_APPLICABLE',form:'NOT_APPLICABLE',visible_title:false};
 assert.equal(evaluateSyntheticRegistration({...c,analyses:[{...a,classification:unrelated}]}).status,'CORRECTION_REQUIRED');
 assert.equal(evaluateSyntheticRegistration({...c,analyses:[{...a,extraction:null}]}).documents[0].status,'MANUAL_REVIEW');
});
