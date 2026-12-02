import test from 'node:test';
import assert from 'node:assert/strict';
import {submitIntakeWithTransport} from '../../lib/registration/v2-private-intake-core.mjs';
const applicationId='00000000-0000-4000-8000-000000000001',ownerId='00000000-0000-4000-8000-000000000002';
const payload={registered:true,identifier:'FICTIONAL'};
const files={proof:new File(['fixture'],'sample.png',{type:'image/png'}),logo:new File(['logo'],'brand.png',{type:'image/png'})};
function harness(uploaded=[],status='UPLOADING'){
 const calls=[];
 return {calls,request:async body=>{calls.push(['request',body]);return body.action==='begin'?{ok:true,status,applicationId,ownerId,uploaded}:{ok:true,status:'RECEIVED'};},upload:async(path,file,mime)=>calls.push(['upload',path,file.name,mime])};
}
test('actual upload transport executes begin, each private object, then confirmed receipt',async()=>{
 const h=harness();await submitIntakeWithTransport(payload,files,applicationId,h);
 assert.equal(h.calls[0][1].action,'begin');
 assert.deepEqual(h.calls[0][1].slots.map(x=>x.key),['logo','proof']);
 assert.equal(h.calls[1][1],ownerId+'/'+applicationId+'/logo.png');
 assert.equal(h.calls[2][1],ownerId+'/'+applicationId+'/proof.png');
 assert.equal(h.calls[3][1].action,'finish');
});
test('retry skips only server-confirmed slots; received replay avoids new upload',async()=>{
 const h=harness(['logo']);await submitIntakeWithTransport(payload,files,applicationId,h);
 assert.deepEqual(h.calls.filter(x=>x[0]==='upload').map(x=>x[1]),[ownerId+'/'+applicationId+'/proof.png']);
 const received=harness([],'RECEIVED');await submitIntakeWithTransport(payload,files,applicationId,received);assert.equal(received.calls.length,1);
});
test('failed upload never reports receipt; invalid slot or owner path fails closed',async()=>{
 const h=harness();await assert.rejects(submitIntakeWithTransport(payload,files,applicationId,{...h,upload:async()=>{throw Error('UPLOAD_INCOMPLETE');}}));
 assert.equal(h.calls.length,1);
 const malformed=harness(['unknown']);await assert.rejects(submitIntakeWithTransport(payload,files,applicationId,malformed),/INVALID_RECEIPT/);
 await assert.rejects(submitIntakeWithTransport(payload,{proof:new File(['x'],'x.svg',{type:'image/svg+xml'})},applicationId,h),/INVALID_FILES/);
 await assert.rejects(submitIntakeWithTransport(payload,files,applicationId,{...h,request:async()=>({ok:true,status:'UPLOADING',applicationId,ownerId:'../other',uploaded:[]})}),/INTAKE_UNAVAILABLE/);
});
