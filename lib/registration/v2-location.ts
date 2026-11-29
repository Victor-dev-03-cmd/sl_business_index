// BR-V2-04 isolated location contract. No persistence or publication authority.
import { isPlausibleSriLankaPin, validateBusinessLocation } from '../businessLocation.ts';
import { buildVendorEnteredArea } from '../businessPinFallback.ts';
import type { PreciseFix } from '../location/precise-geolocation.ts';
export type LocationKind = 'physical' | 'home' | 'online' | 'service';
export type Pin = Readonly<{lat:number;lng:number;source:'gps'|'manual';accuracyMeters:number|null;confirmed:boolean}>;
export const REGISTRATION_GPS_ACCURACY_METERS = 100;
export function gpsCandidate(fix: PreciseFix, now=Date.now()): Pin {
  if (!isPlausibleSriLankaPin(fix.lat,fix.lng) || !Number.isFinite(fix.accuracyMeters) || fix.accuracyMeters<0 || fix.accuracyMeters>REGISTRATION_GPS_ACCURACY_METERS || !Number.isFinite(fix.timestamp) || !Number.isFinite(now) || now-fix.timestamp>120000 || fix.timestamp-now>30000) throw new Error('gps_not_precise');
  return {lat:fix.lat,lng:fix.lng,source:'gps',accuracyMeters:fix.accuracyMeters,confirmed:false};
}
export function manualCandidate(lat:number,lng:number): Pin {
  if (!isPlausibleSriLankaPin(lat,lng)) throw new Error('invalid_pin');
  return {lat,lng,source:'manual',accuracyMeters:null,confirmed:false};
}
export function confirmCandidate(pin:Pin): Pin {
  if (!isPlausibleSriLankaPin(pin.lat,pin.lng)) throw new Error('invalid_pin');
  return {...pin,confirmed:true};
}
export type LocationDraft = Readonly<{kind:LocationKind;district:string;locality:string;address:string;pin:Pin|null;publishHomeAddress:boolean}>;
export function validateLocation(d:LocationDraft): string|null {
  if (!['physical','home','online','service'].includes(d.kind)) return 'invalid_kind';
  if (d.kind==='online') return d.pin===null?null:'unexpected_pin';
  const area=buildVendorEnteredArea(d.locality,d.district);
  if (!area) return 'invalid_area';
  if (d.kind==='service') return d.pin===null?null:'unexpected_pin';
  if (!d.pin || !d.pin.confirmed) return 'confirm_pin';
  return validateBusinessLocation({...d.pin,address:area},d.address,d.pin.confirmed);
}
// Caller supplies trusted moderation and entitlement state; never client assertions.
// No arbitrary address or precise coordinates for online/service/private home listings.
export function publicLocation(d:LocationDraft, gate:{approved:boolean;entitled:boolean}) {
  if(gate.approved!==true||gate.entitled!==true||validateLocation(d)) return null;
  if(d.kind==='online') return {kind:d.kind};
  const district=d.district;
  if(d.kind==='service'||(d.kind==='home'&&d.publishHomeAddress!==true)) return {kind:d.kind,district};
  if(!d.pin) return null;
  return {kind:d.kind,district,locality:d.locality.trim(),address:d.address.trim(),lat:d.pin.lat,lng:d.pin.lng};
}
