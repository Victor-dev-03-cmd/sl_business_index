// BR10 isolated public projections. No live routes, DB, indexing or publication grant.
// All inputs must be approved public fields from trusted server records.
import {eligiblePublicBranches,type Organization} from './v2-organization.ts';
import type {CompanyEntitlement} from './v2-company-billing.ts';
import {physicalDisclosure,areaDisclosure,type LocationDisclosure} from './v2-location-privacy.ts';
import type {AddressFields} from './v2-address.ts';
import type {Pin} from './v2-location.ts';
import type {AreaPreview} from './v2-location-types.ts';
import {nearestPublicLocations} from './v2-branches.ts';
import {getPublicBusinessCanonical,getPublicBusinessJsonLd} from '../seo/public-business.ts';
type LocationInput=Readonly<{kind:'physical';fields:AddressFields;pin:Pin|null;consent:boolean}>|Readonly<{kind:'home'|'online'|'service';area:AreaPreview}>;
export type PublicCompanyInput=Readonly<{companyId:string;legacyBusinessId:string;legacySlug:string|null;name:string;category:string;approved:boolean;registered:boolean;badgeConfirmed:boolean}>;
export type PublicBranchInput=Readonly<{companyId:string;branchId:string;publicFieldsApproved:boolean;location:LocationInput}>;
export type PublicBranch=Readonly<{id:string;name:string;kind:'hq'|'branch';url:string;location:LocationDisclosure}>;
export type PublicProfile=Readonly<{id:string;name:string;category:string;url:string;verifiedBadge:boolean;branches:readonly PublicBranch[]}>;
const safeSlug=(s:string)=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(s);
const safeText=(s:string,max:number)=>typeof s==='string'&&s.trim().length>0&&s.length<=max&&!/[\u0000-\u001f\u007f]/u.test(s);
export function projectPublicCompany(o:Organization,e:CompanyEntitlement|null,p:PublicCompanyInput,rows:readonly PublicBranchInput[],now:number):PublicProfile|null{
 if(!o.id||o.id!==p.companyId||o.approved!==true||p.approved!==true||!safeSlug(p.legacyBusinessId)||!safeText(p.name,160)||!safeText(p.category,100))return null;
 // Keep existing canonical slug/id rather than invent a new company route.
 if(p.legacySlug!==null&&!safeSlug(p.legacySlug))return null;
 const eligible=eligiblePublicBranches(o,e,now);
 if(!eligible.some(b=>b.kind==='hq'))return null;
 const url=getPublicBusinessCanonical({id:p.legacyBusinessId,slug:p.legacySlug});
 const branches:PublicBranch[]=[];
 for(const b of eligible){
  if(!safeSlug(b.id)||!safeText(b.name,160))continue;
  const matches=rows.filter(r=>r.companyId===o.id&&r.branchId===b.id);
  if(matches.length!==1||matches[0].publicFieldsApproved!==true)continue;
  const input=matches[0].location;
  const location=input.kind==='physical'?physicalDisclosure(input.fields,input.pin,input.consent):areaDisclosure(input.kind,input.area);
  if(!location)continue;
  // Proposed stable branch path; no live branch route yet.
  branches.push({id:b.id,name:b.name,kind:b.kind,url:b.kind==='hq'?url:url+'/branches/'+encodeURIComponent(b.id),location});
 }
 if(!branches.some(b=>b.kind==='hq'))return null;
 return {id:o.id,name:p.name.trim(),category:p.category.trim(),url,verifiedBadge:p.registered===true&&p.badgeConfirmed===true,branches};
}
// Feed only previously gated public projections. No home/online/service precise pins.
export function publicDiscovery(profiles:readonly PublicProfile[],origin:{lat:number;lng:number},radiusKm:number,category?:string){
 const selected=profiles.filter(p=>!category||p.category.toLocaleLowerCase('en-US')===category.trim().toLocaleLowerCase('en-US'));
 const rows=selected.flatMap(p=>p.branches.flatMap(b=>b.location.kind==='physical'?[{companyId:p.id,locationId:b.id,approved:true,entitled:true,kind:'physical' as const,publicPin:true,lat:b.location.lat,lng:b.location.lng}]:[]));
 return nearestPublicLocations(rows,origin,radiusKm).map(r=>{const p=selected.find(p=>p.id===r.companyId)!;const b=p.branches.find(b=>b.id===r.locationId)!;return {...r,name:p.name,branchName:b.name,url:b.url,verifiedBadge:p.verifiedBadge};});
}
export function publicMapPins(p:PublicProfile){
 return p.branches.flatMap(b=>b.location.kind==='physical'?[{id:b.id,name:b.name,lat:b.location.lat,lng:b.location.lng,url:b.url}]:[]);
}
// Only physical locations receive LocalBusiness geo/address. Nonphysical locations
// remain Organization entries without private addresses; no fabricated ratings/hours.
export function publicStructuredData(p:PublicProfile){
 return p.branches.map(b=>{
  if(b.location.kind!=='physical')return {'@context':'https://schema.org','@type':'Organization','@id':b.url+'#business',name:b.kind==='hq'?p.name:b.name,url:b.url};
  const location=b.location;
  const result=getPublicBusinessJsonLd({id:b.id,name:b.kind==='hq'?p.name:b.name,category:p.category,status:'approved',address:location.address,latitude:location.lat,longitude:location.lng});
  return {...result,'@id':b.url+'#business',url:b.url};
 });
}
export function candidateSitemap(profiles:readonly PublicProfile[]){
 return [...new Set(profiles.flatMap(p=>[p.url,...p.branches.map(b=>b.url)]))].sort().map(url=>({url}));
}
