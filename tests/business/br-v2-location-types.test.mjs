import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyArea,validateAreaPreview,LOCATION_KINDS} from '../../lib/registration/v2-location-types.ts';
test('four distinct location types',()=>assert.deepEqual(LOCATION_KINDS,['physical','online','service','home']));
test('online requires acknowledgement and no physical or service location',()=>{const d={...emptyArea(),acknowledged:true};assert.equal(validateAreaPreview('online',d),true);assert.equal(validateAreaPreview('online',{...d,district:'Jaffna'}),false);assert.equal(validateAreaPreview('online',emptyArea()),false);});
test('home preview requires valid broad area only',()=>{const d={...emptyArea(),province:'Northern',district:'Jaffna',locality:'யாழ்ப்பாணம்',acknowledged:true};assert.equal(validateAreaPreview('home',d),true);assert.equal(validateAreaPreview('home',{...d,province:'Western'}),false);assert.equal(validateAreaPreview('home',{...d,acknowledged:false}),false);});
test('service coverage requires unique known districts and acknowledgement',()=>{const d={...emptyArea(),coverage:['Jaffna','Colombo'],acknowledged:true};assert.equal(validateAreaPreview('service',d),true);for(const coverage of [[],['Jaffna','Jaffna'],['Fake']])assert.equal(validateAreaPreview('service',{...d,coverage}),false);assert.equal(validateAreaPreview('service',{...d,acknowledged:false}),false);});
test('physical cannot bypass map validation via broad area helper',()=>assert.equal(validateAreaPreview('physical',{...emptyArea(),acknowledged:true}),false));
