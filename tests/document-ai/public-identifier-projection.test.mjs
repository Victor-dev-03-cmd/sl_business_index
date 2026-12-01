import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('public business detail query and serialized projection omit registration identifier',()=>{
 const source=readFileSync(new URL('../../app/business/[slug]/page.tsx',import.meta.url),'utf8');
 assert.doesNotMatch(source,/registration_number/);
 assert.match(source,/logo_url,is_registered,is_verified/);
 assert.match(source,/is_registered: data\.is_registered/);
 assert.match(source,/\.select\(columns\)/);
});
