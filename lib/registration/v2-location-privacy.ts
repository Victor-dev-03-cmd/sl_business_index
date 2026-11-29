import {validateAreaPreview,type AreaPreview,type PreviewKind} from './v2-location-types.ts';
import {validateAddress,type AddressFields} from './v2-address.ts';
import type {Pin} from './v2-location.ts';
export type LocationDisclosure =
 | {kind:'online'}
 | {kind:'home';district:string}
 | {kind:'service';districts:string[]}
 | {kind:'physical';district:string;locality:string;address:string;lat:number;lng:number};
// Preview only: never authorizes publication. Do not serialize raw draft objects.
export function areaDisclosure(kind:Exclude<PreviewKind,'physical'>,area:AreaPreview):LocationDisclosure|null {
 if(!validateAreaPreview(kind,area))return null;
 if(kind==='online')return {kind};
 if(kind==='home')return {kind,district:area.district};
 if(kind==='service')return {kind,districts:[...area.coverage].sort()};
 return null;
}
export function physicalDisclosure(fields:AddressFields,pin:Pin|null,consent:boolean):LocationDisclosure|null {
 if(consent!==true||!pin||validateAddress(fields,pin)!==null)return null;
 return {kind:'physical',district:fields.district,locality:fields.locality.trim(),address:fields.address.trim(),lat:pin.lat,lng:pin.lng};
}
