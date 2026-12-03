import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {directoryBuckets,visibleVisitorBuckets,orbitMatrix,projectPoint} from '../../lib/admin/live-intelligence-map.mjs';
test('only approved public listings with usable coordinates become coarse aggregate cells',()=>{
 const result=directoryBuckets([
 {status:'approved',latitude:9.61,longitude:80.01},
 {status:'approved',latitude:9.62,longitude:80.03},
 {status:'pending',latitude:9.62,longitude:80.03},
 {status:'approved',latitude:null,longitude:80.03},
 {status:'approved',latitude:0,longitude:0},
 ]);
 assert.equal(result.total,4);assert.equal(result.unmapped,2);
 assert.equal(result.buckets.length,1);assert.equal(result.buckets[0].count,2);
 assert.deepEqual(Object.keys(result.buckets[0]).sort(),['count','name','x','y']);
 assert.equal(directoryBuckets(null),null);
});
test('regional visitor buckets suppress small and unknown groups',()=>{
 const rows=[{name:'Northern Province',count:4,x:305,y:132},{name:'Western Province',count:5,x:257,y:378},{name:'Unknown',count:10,x:300,y:200},{name:'Central Province',count:7}];
 assert.deepEqual(visibleVisitorBuckets(rows,['Northern Province','Western Province','Central Province']),[{name:'Western Province',count:5,x:257,y:378}]);
});
test('map orbit preserves center and returns to initial heading after 360 degrees',()=>{
 const a=orbitMatrix(18,27,1),b=orbitMatrix(378,27,1);
 for(const k of Object.keys(a))assert.ok(Math.abs(a[k]-b[k])<1e-9);
 const center=projectPoint(a,336,274);
 assert.ok(Math.abs(center.x-350)<1e-8);assert.ok(Math.abs(center.y-210)<1e-8);
 assert.ok(Math.abs(orbitMatrix(0,70,1).d)<Math.abs(orbitMatrix(0,0,1).d));
});
test('map UI reuses existing sources and does not invent email location or collect GPS',()=>{
 const ui=readFileSync(new URL('../../app/admin/dashboard/LiveIntelligenceMap.tsx',import.meta.url),'utf8');
 const api=readFileSync(new URL('../../app/api/admin/overview/route.ts',import.meta.url),'utf8');
 assert.match(ui,/useLiveActivity\(\)/);
 assert.match(ui,/enabled:mode==="traffic"/);
 assert.match(ui,/refetchIntervalInBackground:false/);
 assert.match(ui,/Email location is unavailable/);
 assert.match(ui,/visibleVisitorBuckets/);
 assert.doesNotMatch(ui,/navigator\.geolocation|tracking.pixel|target_email/);
 assert.match(api,/directoryMap:directoryBuckets\(b\)/);
 assert.doesNotMatch(api,/\.from\('marketing_email_test_sends'\)/);
});
