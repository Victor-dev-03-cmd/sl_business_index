import {quote,type PlanId} from './v2-plans.ts';
import {isPlausibleSriLankaPin} from '../businessLocation.ts';
export type BranchPreview=Readonly<{id:string;confirmed:boolean}>;
export function addBranch(plan:PlanId,rows:readonly BranchPreview[],id:string):BranchPreview[]{
 if(!id.trim()||rows.some(r=>r.id===id)||!quote(plan,false,rows.length+1).allowed)throw new Error('branch_limit_or_duplicate');
 return [...rows,{id,confirmed:false}];
}
export function branchSummary(plan:PlanId,rows:readonly BranchPreview[]){
 return {count:rows.length,allowed:quote(plan,false,rows.length).allowed,confirmed:rows.filter(r=>r.confirmed===true).length};
}
// Isolated discovery candidate. These gates must come from trusted server records, never a client.
export type DiscoveryLocation=Readonly<{companyId:string;locationId:string;approved:boolean;entitled:boolean;kind:'physical'|'home'|'online'|'service';publicPin:boolean;lat:number;lng:number}>;
export function nearestPublicLocations(rows:readonly DiscoveryLocation[],origin:{lat:number;lng:number},radiusKm:number){
 if(!isPlausibleSriLankaPin(origin.lat,origin.lng)||!Number.isFinite(radiusKm)||radiusKm<=0)return [];
 const rad=Math.PI/180;
 const distance=(lat:number,lng:number)=>{const dLat=(lat-origin.lat)*rad,dLng=(lng-origin.lng)*rad;const a=Math.sin(dLat/2)**2+Math.cos(origin.lat*rad)*Math.cos(lat*rad)*Math.sin(dLng/2)**2;return 6371*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,a))));};
 const nearest=new Map<string,{companyId:string;locationId:string;distanceKm:number;lat:number;lng:number}>();
 for(const row of rows){
  if(!row.companyId||!row.locationId||row.approved!==true||row.entitled!==true||row.publicPin!==true||row.kind!=='physical'||!isPlausibleSriLankaPin(row.lat,row.lng))continue;
  const distanceKm=distance(row.lat,row.lng);
  if(distanceKm>radiusKm)continue;
  const old=nearest.get(row.companyId);
  if(!old||distanceKm<old.distanceKm||(distanceKm===old.distanceKm&&row.locationId<old.locationId))nearest.set(row.companyId,{companyId:row.companyId,locationId:row.locationId,distanceKm,lat:row.lat,lng:row.lng});
 }
 return [...nearest.values()].sort((a,b)=>a.distanceKm-b.distanceKm||a.companyId.localeCompare(b.companyId));
}
