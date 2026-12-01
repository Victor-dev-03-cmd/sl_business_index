import test from 'node:test';
import assert from 'node:assert/strict';
import {handleAdminReviewPreview} from '../../lib/document-ai/admin-review-preview.mjs';
const url='https://www.slbusinessindex.com/api/admin/document-ai/review-preview';
test('staff authorization is required and unavailable fails closed',async()=>{
 for(const [access,status] of [['unauthenticated',401],['forbidden',403],['unavailable',503],['admin',503]])assert.equal((await handleAdminReviewPreview(new Request(url),async()=>access)).status,status);
 assert.equal((await handleAdminReviewPreview(new Request(url),async()=>{throw Error('PRIVATE');})).status,503);
});
test('no application identifiers or write methods accepted',async()=>{
 let calls=0;const auth=async()=>{calls++;return 'authorized';};
 assert.equal((await handleAdminReviewPreview(new Request(url+'?application=other'),auth)).status,400);
 assert.equal((await handleAdminReviewPreview(new Request(url,{method:'POST'}),auth)).status,405);
 assert.equal(calls,0);
});
test('authorized response is fixed synthetic read-only summary, no raw data or decision authority',async()=>{
 const res=await handleAdminReviewPreview(new Request(url),async()=> 'authorized');
 assert.equal(res.status,200);assert.match(res.headers.get('cache-control'),/no-store/);
 const r=await res.json();assert.equal(r.examples.length,4);assert.equal(r.can_approve,false);assert.equal(r.provider_dispatch,false);assert.equal(r.real_data_allowed,false);assert.equal(r.official_verification,'NOT_CHECKED');assert.equal(r.recommended_action,'MANUAL_REVIEW');
 assert.equal(r.examples[0].status,'CORRECTION_REQUIRED');assert.equal(r.examples[1].status,'MANUAL_REVIEW_READY');assert.deepEqual(r.examples[2].missing_families,['NIC']);assert.deepEqual(r.examples[3].missing_families,['TIN']);
 for(const x of ['PV 00000000','SYNTHETIC EXAMPLE COMPANY','00000000-0000','document-evidence-private','sha256','restricted_fields'])assert.ok(!JSON.stringify(r).includes(x));
});
