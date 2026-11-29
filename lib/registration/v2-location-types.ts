import {districtsFor} from './v2-address.ts';
import {buildVendorEnteredArea,SRI_LANKAN_DISTRICTS} from '../businessPinFallback.ts';
export const LOCATION_KINDS=['physical','online','service','home'] as const;
export type PreviewKind=typeof LOCATION_KINDS[number];
export type AreaPreview=Readonly<{province:string;district:string;locality:string;coverage:readonly string[];acknowledged:boolean}>;
export const emptyArea=():AreaPreview=>({province:'',district:'',locality:'',coverage:[],acknowledged:false});
// UI-only validation: home preview deliberately does not collect a private address.
export function validateAreaPreview(kind:PreviewKind,d:AreaPreview):boolean {
 if(kind==='physical')return false; // physical uses confirmed address/pin contract instead
 if(d.acknowledged!==true)return false;
 if(kind==='online')return d.province===''&&d.district===''&&d.locality===''&&d.coverage.length===0;
 if(kind==='home')return districtsFor(d.province).includes(d.district)&&!!buildVendorEnteredArea(d.locality,d.district)&&d.coverage.length===0;
 if(kind==='service')return d.province===''&&d.district===''&&d.locality===''&&d.coverage.length>0&&new Set(d.coverage).size===d.coverage.length&&d.coverage.every(x=>SRI_LANKAN_DISTRICTS.some(y=>y===x));
 return false;
}
