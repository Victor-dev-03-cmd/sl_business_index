import test from 'node:test';
import assert from 'node:assert/strict';
import {ADMIN_USER_FIELDS,ADMIN_USER_PAGE_SIZE,userSearchFilter,userPageRange} from '../../lib/admin/user-directory-query.mjs';

test('directory returns ten rows per page with only display fields',()=>{
 assert.equal(ADMIN_USER_PAGE_SIZE,10);
 assert.equal(ADMIN_USER_FIELDS,'id,full_name,username,role,created_at');
 assert.deepEqual(userPageRange(1),[0,9]);
 assert.deepEqual(userPageRange(2),[10,19]);
 assert.deepEqual(userPageRange(5),[40,49]);
 for(const value of [0,-1,1.2,NaN,Infinity,Number.MAX_SAFE_INTEGER])assert.deepEqual(userPageRange(value),[0,9]);
});
test('empty search does not emit a filter, input is trimmed and bounded',()=>{
 assert.equal(userSearchFilter('  '),null);
 assert.equal(userSearchFilter(null),null);
 assert.equal(userSearchFilter('  test  '),'full_name.ilike."%test%",username.ilike."%test%",email.ilike."%test%"');
 assert.equal(userSearchFilter('a'.repeat(101)),userSearchFilter('a'.repeat(100)));
});
test('wildcards, quotation marks, commas and parentheses stay within literal operands',()=>{
 const value='a%_,"(x)'+String.fromCharCode(92);
 const expected='%a'+String.fromCharCode(92,92)+'%'+String.fromCharCode(92,92)+'_,'+String.fromCharCode(92)+'"(x)'+String.fromCharCode(92,92,92,92)+'%';
 const filter=userSearchFilter(value);
 assert.equal(filter,['full_name','username','email'].map(c=>c+'.ilike."'+expected+'"').join(','));
});
