import test from 'node:test';
import assert from 'node:assert/strict';
import {createSyntheticReservation} from '../../lib/document-ai/quota.mjs';
const args={maxDailyRequests:100,maxMonthlyUsd:10,maxOutputTokens:256};
test('reservation uses parameterized SQL and a single attempt even when concurrent',async()=>{
 let calls=0; const r=createSyntheticReservation(async(q,p)=>{calls++;assert.match(q,/reserve_probe\(\$1::uuid,\$2::integer,\$3::integer\)/);assert.equal(p[1],100);assert.equal(p[2],10);return {rows:[{reserved:true}]};});
 assert.deepEqual(await Promise.all([r(args),r(args)]),[true,false]);assert.equal(calls,1);
});
test('missing or excessive quota, wrong token ceiling denied without query',async()=>{
 for(const x of [{},{...args,maxDailyRequests:101},{...args,maxMonthlyUsd:11},{...args,maxOutputTokens:257}]){const r=createSyntheticReservation(()=>{throw new Error('must not query');});assert.equal(await r(x),false);assert.equal(await r(args),false);}
});
test('query failure or nonliteral boolean fails closed',async()=>{
 for(const fn of [async()=>{throw new Error('private database error');},async()=>({rows:[{reserved:'true'}]}),async()=>({rows:[]}),async()=>({rows:[{reserved:false}]})])assert.equal(await createSyntheticReservation(fn)(args),false);
});
