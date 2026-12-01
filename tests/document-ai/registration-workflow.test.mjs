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

test('multi-document orchestration invokes NIC, TIN and supporting extraction/matching without leaking fields',()=>{
 const c=createRegistrationDemoContext('CORRECTED');
 const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
 const obs=text=>({state:'VISIBLE',observations:[{text,language:'und',printed_side:'UNKNOWN'}]});
 const extras=[
 ['NIC','NIC_OLD','DRP','NOT_APPLICABLE',{full_name:'SYNTHETIC PERSON',nic_number:'000010000V',date_of_birth:'2000-01-01',printed_gender:'male'},'c'],
 ['TIN','TIN','IRD','NOT_APPLICABLE',{taxpayer_name:'SYNTHETIC EXAMPLE COMPANY',tin_number:'000000000'},'d'],
 ['SUPPORTING','CORPORATE_SUPPORTING_DOCUMENT','ROC','FORM_1',{business_name:'SYNTHETIC EXAMPLE COMPANY',director_names:'SYNTHETIC PERSON'},'e']
 ];
 for(const [i,[family,type,issuer,form,fields,h]] of extras.entries()){
 const base=c.records[0],record={...base,id:id(10+i),family,sha256:h.repeat(64),path:base.ownerId+'/'+base.applicationId+'/'+base.revision+'/'+id(10+i)+'.png'};
 const keys={NIC:['full_name','nic_number','date_of_birth','printed_gender'],TIN:['taxpayer_name','tin_number','registration_date'],SUPPORTING:['business_name','director_names']}[family];
 c.records.push(record);
 c.analyses.push({...c.analyses[0],evidenceId:record.id,sha256:record.sha256,classification:{...c.analyses[0].classification,document_type:type,issuer,form},extraction:{document_type:type,fields:Object.fromEntries(keys.map(k=>[k,k in fields?obs(fields[k]):{state:'MISSING',observations:null}]))}});
 }
 const r=evaluateSyntheticRegistration(c);
 assert.equal(r.status,'MANUAL_REVIEW_READY');
 assert.equal(r.documents.length,4);
 assert.equal(r.documents.find(d=>d.family==='NIC').feedback,'ANALYSIS_CANDIDATE_ONLY');
 assert.equal(r.documents.find(d=>d.family==='TIN').feedback,'RULE_REVIEW_REQUIRED');
 assert.equal(r.matching_review.corporate_supporting_person,'EXACT_TEXT_CANDIDATE');
 assert.equal(r.matching_review.tin_relationship,'UNCONFIRMED');
 assert.equal(r.identity_verified,false);
 assert.ok(!JSON.stringify(r).includes('SYNTHETIC PERSON'));
});
