import test from 'node:test';
import assert from 'node:assert/strict';
import {addBranch,branchSummary,nearestPublicLocations} from '../../lib/registration/v2-branches.ts';
test('Basic zero, Plus three, Pro beyond three; downgrade retains rows',()=>{assert.throws(()=>addBranch('Basic',[],'a'));let rows=[];for(let i=0;i<3;i++)rows=addBranch('Plus',rows,String(i));assert.throws(()=>addBranch('Plus',rows,'4'));assert.throws(()=>addBranch('Pro',rows,'1'));assert.equal(addBranch('Pro',rows,'4').length,4);assert.deepEqual(branchSummary('Basic',rows),{count:3,allowed:false,confirmed:0});});
const row={companyId:'a',locationId:'hq',approved:true,entitled:true,kind:'physical',publicPin:true,lat:9.66,lng:80.01};
const origin={lat:9.66,lng:80.01};
test('nearest eligible physical location per company and radius',()=>{const rows=[{...row,locationId:'far',lat:9.68},row,{...row,companyId:'b',locationId:'b1',lat:9.67},{...row,companyId:'c',lat:7}];assert.deepEqual(nearestPublicLocations(rows,origin,5).map(x=>x.locationId),['hq','b1']);});
test('exclude private, unapproved, unentitled, online and service pins',()=>{const rows=[{...row,approved:false},{...row,entitled:false},{...row,publicPin:false},{...row,kind:'home'},{...row,kind:'online'},{...row,kind:'service'},{...row,lat:0}];assert.deepEqual(nearestPublicLocations(rows,origin,5),[]);assert.deepEqual(nearestPublicLocations([row],origin,NaN),[]);});
test('discovery projection excludes injected private fields',()=>{const [x]=nearestPublicLocations([{...row,address:'private',owner:'private'}],origin,5);assert.deepEqual(Object.keys(x).sort(),['companyId','distanceKm','lat','lng','locationId']);});
