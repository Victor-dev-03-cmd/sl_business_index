import test from 'node:test';
import assert from 'node:assert/strict';
import {handleSyntheticProbe} from '../../lib/document-ai/probe-handler.mjs';
const env={VERCEL_ENV:'production',...Object.fromEntries(Object.entries({SYNTHETIC_PROBE_ENABLED:'true',ENABLED:'true',REAL_DATA_ENABLED:'false',ESCALATION_ENABLED:'false',PROVIDER:'gemini',MODEL:'gemini-3.5-flash-lite',GEMINI_API_KEY:'fixture-key',MAX_DAILY_REQUESTS:'100',MAX_MONTHLY_USD:'10',MAX_FILE_BYTES:'10485760'}).map(([k,v])=>['SLBI_DOCUMENT_AI_'+k,v]))};
const origin='https://www.slbusinessindex.com';
function req(options={},url=origin+'/api/admin/document-ai/synthetic-probe'){return new Request(url,{method:'POST',headers:{origin,'sec-fetch-site':'same-origin','x-slbi-synthetic-probe':'1'},...options});}
function deps(overrides={}){return {env,authorize:async()=> 'authorized',query:async()=>({rows:[{reserved:true}]}),transport:async()=>new Response(JSON.stringify({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({document_type:'OTHER',quality:'READABLE',qr_present:false})}]}}]})),...overrides};}
test('disabled, preview, real data and cross-origin/GET/body/query rejected before any dependencies',async()=>{
 let calls=0;const fail=async()=>{calls++;throw Error('never');};
 const d=deps({authorize:fail,query:fail,transport:fail});
 for(const patch of [{VERCEL_ENV:'preview'},{SLBI_DOCUMENT_AI_SYNTHETIC_PROBE_ENABLED:'false'},{SLBI_DOCUMENT_AI_REAL_DATA_ENABLED:'true'}])assert.equal((await handleSyntheticProbe(req(),{...d,env:{...env,...patch}})).status,503);
 for(const [r,code] of [[req({method:'GET'}),405],[req({headers:{origin:'https://evil.invalid'}}),403],[req({body:'private input'}),400],[req({},origin+'/api/admin/document-ai/synthetic-probe?x=1'),403]])assert.equal((await handleSyntheticProbe(r,d)).status,code);
 assert.equal(calls,0);
});
test('auth denied or fails before reservation and provider',async()=>{
 let calls=0;const deny=async()=>{calls++;throw Error('never');};
 for(const [role,status] of [['unauthenticated',401],['forbidden',403],['unavailable',503],['admin',503]])assert.equal((await handleSyntheticProbe(req(),deps({authorize:async()=>role,query:deny,transport:deny}))).status,status);
 assert.equal((await handleSyntheticProbe(req(),deps({authorize:async()=>{throw Error('sensitive');},query:deny,transport:deny}))).status,503);
 assert.equal(calls,0);
});
test('persistent receipt prevents a second dispatch; no raw secret in result',async()=>{
 const seen=new Set();let sent=0;
 const d=deps({query:async(q,p)=>{assert.match(q,/reserve_probe/);assert.equal(p[0],'d1a01003-0000-4000-8000-000000000001');if(seen.has(p[0]))return {rows:[{reserved:false}]};seen.add(p[0]);return {rows:[{reserved:true}]};},transport:async(url,options)=>{sent++;return deps().transport(url,options);}});
 const a=await handleSyntheticProbe(req(),d),b=await handleSyntheticProbe(req(),d);
 assert.equal(a.status,200);assert.equal(b.status,429);assert.equal(sent,1);
 assert.match(a.headers.get('cache-control'),/no-store/);
 const body=await a.json();assert.equal(body.recommended_action,'MANUAL_REVIEW');assert.equal(body.expected_fixture_match,true);assert.ok(!JSON.stringify(body).includes('fixture-key'));
});
test('database error prevents provider request',async()=>{let sent=0;const a=await handleSyntheticProbe(req(),deps({query:async()=>{throw Error('database-secret');},transport:async()=>{sent++;}}));assert.equal(a.status,429);assert.equal(sent,0);assert.ok(!(await a.text()).includes('database-secret'));});
