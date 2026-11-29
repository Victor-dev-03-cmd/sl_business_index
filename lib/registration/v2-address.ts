import {buildVendorEnteredArea} from '../businessPinFallback.ts';
import {validateLocation, type LocationDraft, type Pin} from './v2-location.ts';

export const PROVINCES = {
 Western:['Colombo','Gampaha','Kalutara'],
 Central:['Kandy','Matale','Nuwara Eliya'],
 Southern:['Galle','Matara','Hambantota'],
 Northern:['Jaffna','Kilinochchi','Mannar','Mullaitivu','Vavuniya'],
 Eastern:['Ampara','Batticaloa','Trincomalee'],
 'North Western':['Kurunegala','Puttalam'],
 'North Central':['Anuradhapura','Polonnaruwa'],
 Uva:['Badulla','Moneragala'],
 Sabaragamuwa:['Kegalle','Ratnapura']
} as const;
export type Province = keyof typeof PROVINCES;
export type AddressFields = Readonly<{province:string;district:string;locality:string;address:string}>;
export function districtsFor(province:string): readonly string[] {
 return Object.prototype.hasOwnProperty.call(PROVINCES,province)?PROVINCES[province as Province]:[];
}
export function addressArea(fields:AddressFields):string|null {
 if(!districtsFor(fields.province).includes(fields.district))return null;
 return buildVendorEnteredArea(fields.locality,fields.district);
}
export function invalidateConfirmation(pin:Pin|null):Pin|null {
 return pin?{...pin,confirmed:false}:null;
}
export function validateAddress(fields:AddressFields,pin:Pin|null):string|null {
 if(!addressArea(fields))return 'invalid_area';
 const draft:LocationDraft={kind:'physical',district:fields.district,locality:fields.locality,address:fields.address,pin,publishHomeAddress:false};
 return validateLocation(draft);
}
