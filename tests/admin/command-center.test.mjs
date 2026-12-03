import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {overviewWindow,dayKey,completeRows,dailyCounts,topGroups} from '../../lib/admin/command-center.mjs';
test('Sri Lanka midnight and 7/30/90 day ranges are accurate',()=>{
 const now=Date.parse('2026-12-02T21:00:00Z');
 assert.equal(dayKey('2026-12-02T18:29:59Z'),'2026-12-02');
 assert.equal(dayKey('2026-12-02T18:30:00Z'),'2026-12-03');
 for(const n of [7,30,90]){
  const w=overviewWindow(n,now);
  assert.equal(w.days.length,n);assert.equal(w.days.at(-1),'2026-12-03');
  assert.equal(w.end,'2026-12-02T21:00:00.000Z');
 }
 assert.equal(overviewWindow(7,now).start,'2026-11-26T18:30:00.000Z');
 assert.throws(()=>overviewWindow(365,now));
});
test('partial, failed and uncounted queries never become complete totals',()=>{
 const data=[{created_at:'2026-12-03T00:00:00Z'}];
 assert.equal(completeRows({data,count:2,error:null}),null);
 assert.equal(completeRows({data,count:null,error:null}),null);
 assert.equal(completeRows({data,count:1,error:{code:'error'}}),null);
 assert.deepEqual(completeRows({data,count:1,error:null}),data);
 assert.deepEqual(completeRows({data:[],count:0,error:null}),[]);
});
test('zero-filled real daily counts and bounded ranking distinguish unavailable data',()=>{
 const rows=[{created_at:'2026-12-02T18:29:59Z',city:'Jaffna'},{created_at:'2026-12-02T18:30:00Z',city:'Colombo'},{created_at:'2026-12-03T01:00:00Z',city:' Jaffna '}];
 assert.deepEqual(dailyCounts(rows,['2026-12-01','2026-12-02','2026-12-03']),[0,1,2]);
 assert.equal(dailyCounts(null,['2026-12-03']),null);
 assert.deepEqual(topGroups(rows,'city',1),[{name:'Jaffna',value:2}]);
 assert.equal(topGroups(null,'city'),null);
});
test('overview source keeps staff authentication, RLS, and private cache boundary',()=>{
 const src=readFileSync(new URL('../../app/api/admin/overview/route.ts',import.meta.url),'utf8');
 assert.ok(src.indexOf('auth.getUser()')<src.indexOf("client.from('analytics_logs')"));
 assert.match(src,/\['admin','ceo'\]\.includes\(profile\.role\)/);
 assert.match(src,/profile\.role==='admin'\?client\.from\('analytics_logs'\)/);
 assert.match(src,/private, no-store/);
 assert.doesNotMatch(src,/service_role|\.from\('invoices'\)|\.update\(|\.insert\(|\.delete\(/);
});
test('main page keeps management on demand and real dashboard API',()=>{
 const src=readFileSync(new URL('../../app/admin/dashboard/page.tsx',import.meta.url),'utf8');
 assert.match(src,/dynamic\(\(\)=>import\("\.\/LegacyBusinessManagement"\)/);
 assert.match(src,/\/api\/admin\/overview\?days=/);
 assert.match(src,/enabled:staff&&!management/);
 assert.match(src,/Platform-wide financial totals require a verified billing aggregate/);
});

test('admin overview shares owner portal tokens and stays light on OS dark preference',()=>{
 const src=readFileSync(new URL('../../app/admin/dashboard/page.tsx',import.meta.url),'utf8');
 assert.match(src,/import \{neo\} from "\.\.\/\.\.\/vendor\/components\/neumorphic"/);
 assert.match(src,/data-admin-appearance="light"/);
 assert.match(src,/neo\.hero/);
 assert.match(src,/neo\.card/);
 assert.doesNotMatch(src,/\bdark:/);
 assert.match(src,/h-\[200px\] w-full min-w-0 sm:h-\[230px\]/);
});
test('professional admin navigation keeps all routes and demand-driven navigation',()=>{
 const src=readFileSync(new URL('../../app/admin/layout.tsx',import.meta.url),'utf8');
 const menu=src.slice(src.indexOf('const adminMenuItems'),src.indexOf('const adminSections'));
 const sections=src.slice(src.indexOf('const adminSections'),src.indexOf('const mobileQuickNav'));
 const names=[...menu.matchAll(/name: "([^"]+)"/g)].map(m=>m[1]);
 assert.equal(names.length,18);
 for(const name of names)assert.ok(sections.includes(JSON.stringify(name)),name+' is missing');
 assert.match(src,/data-admin-portal="professional"/);
 assert.match(src,/href=\{item.href\} prefetch=\{false\}/);
 assert.match(src,/searchResults\.map/);
 assert.match(src,/aria-current=\{isActive\?"page":undefined\}/);
 assert.match(src,/mobileDrawerOpen&&<div/);
});
