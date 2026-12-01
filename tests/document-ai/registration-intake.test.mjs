import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareEvidenceIntent,confirmSyntheticEvidence,prepareAnalysisManifest,intakePublicSummary} from '../../lib/document-ai/registration-intake.mjs';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const actor={id:id(1),role:'OWNER',verifiedByServer:true},draft={id:id(2),ownerId:actor.id,revision:1,status:'DRAFT'};
const request={revision:1,family:'BR',mime:'image/png',bytes:100};
const intent=prepareEvidenceIntent(actor,draft,request,()=>id(3)).intent;
const observed={verifiedByServer:true,syntheticFixture:true,bucket:intent.bucket,path:intent.path,mime:intent.mime,bytes:intent.bytes,sha256:'a'.repeat(64)};
const evidence=confirmSyntheticEvidence(actor,draft,intent,observed).evidence;
const policy={registrationType:'REGISTERED',tinPolicy:'OPTIONAL'};
test('owner and revision bound private opaque intent; no upload or dispatch',()=>{
 const r=prepareEvidenceIntent(actor,draft,request,()=>id(3));
 assert.equal(r.ok,true);assert.equal(r.provider_dispatch,false);
 assert.equal(r.intent.bucket,'document-evidence-private');assert.equal(r.intent.path,actor.id+'/'+draft.id+'/1/'+id(3)+'.png');
 assert.equal(prepareEvidenceIntent({...actor,id:id(9)},draft,request).reason,'NOT_AVAILABLE');
 assert.equal(prepareEvidenceIntent({...actor,verifiedByServer:false},draft,request).reason,'NOT_AVAILABLE');
 assert.equal(prepareEvidenceIntent(actor,{...draft,status:'APPROVED'},request).reason,'NOT_AVAILABLE');
 assert.equal(prepareEvidenceIntent(actor,draft,{...request,revision:2}).reason,'STALE_REVISION');
});
test('arbitrary paths, extra metadata and unsupported files denied',()=>{
 for(const patch of [{path:'../other'},{mime:'application/pdf'},{mime:'image/svg+xml'},{bytes:10485761},{bytes:0},{family:'OTHER'}])assert.equal(prepareEvidenceIntent(actor,draft,{...request,...patch}).ok,false);
});
test('server inspection must match exact metadata, synthetic provenance and digest',()=>{
 assert.equal(confirmSyntheticEvidence(actor,draft,intent,observed).ok,true);
 for(const patch of [{syntheticFixture:false},{verifiedByServer:false},{path:'different'},{mime:'image/jpeg'},{bytes:101},{sha256:'bad'},{bucket:'public'}])assert.equal(confirmSyntheticEvidence(actor,draft,intent,{...observed,...patch}).ok,false);
 assert.equal(confirmSyntheticEvidence(actor,draft,{...intent,path:'../other'},observed).ok,false);
 assert.equal(confirmSyntheticEvidence(actor,{...draft,revision:2},intent,observed).ok,false);
});
test('manifest rejects other owner/application/revision, duplicates and real evidence',()=>{
 for(const patch of [{ownerId:id(9)},{applicationId:id(9)},{revision:2},{syntheticOnly:false},{state:'PREPARED'}])assert.equal(prepareAnalysisManifest(actor,draft,[{...evidence,...patch}],policy).ok,false);
 assert.equal(prepareAnalysisManifest(actor,draft,[evidence,evidence],policy).ok,false);
 assert.equal(prepareAnalysisManifest(actor,draft,[evidence,{...evidence,id:id(4),family:'NIC'}],policy).ok,false);
});
test('registered BR and unregistered NIC fallback with explicit TIN policy',()=>{
 assert.equal(prepareAnalysisManifest(actor,draft,[evidence],policy).status,'MANUAL_REVIEW_READY');
 assert.deepEqual(prepareAnalysisManifest(actor,draft,[evidence],{registrationType:'UNREGISTERED',tinPolicy:'REQUIRED'}).missing_families,['NIC','TIN']);
 assert.deepEqual(prepareAnalysisManifest(actor,draft,[],{registrationType:'REGISTERED',tinPolicy:'REQUIRED'}).missing_families,['BR','TIN']);
 assert.equal(prepareAnalysisManifest(actor,draft,[],{registrationType:'REGISTERED'}).ok,false);
});
test('safe status projection never exposes private evidence or authorizes provider',()=>{
 const m=prepareAnalysisManifest(actor,draft,[evidence],policy);
 assert.equal(m.real_data_allowed,false);assert.equal(m.provider_dispatch,false);
 const s=intakePublicSummary({...m,path:intent.path,sha256:observed.sha256,raw:'PRIVATE'});
 assert.equal(s.recommended_action,'MANUAL_REVIEW');assert.equal(s.provider_dispatch,false);
 for(const x of [intent.path,observed.sha256,'PRIVATE',actor.id])assert.ok(!JSON.stringify(s).includes(x));
});
