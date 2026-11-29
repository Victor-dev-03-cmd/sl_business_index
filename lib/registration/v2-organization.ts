// Synthetic organization and branch RBAC. Trusted repository inputs only.
import {PLANS,type PlanId} from './v2-plans.ts';
import {effectivePlan,type CompanyEntitlement} from './v2-company-billing.ts';
export type MemberRole='owner'|'hq_admin'|'branch_manager'|'staff';
export type Membership=Readonly<{companyId:string;userId:string;role:MemberRole;branchId:string|null;active:boolean}>;
export type Branch=Readonly<{id:string;companyId:string;name:string;kind:'hq'|'branch';status:'pending'|'approved'|'inactive'}>;
export type Organization=Readonly<{id:string;ownerId:string;approved:boolean;revision:number;branches:readonly Branch[]}>;
export type Capability='read_branch'|'edit_branch'|'add_branch'|'manage_members'|'manage_billing';
export function canCompany(actorId:string|null,m:Membership|null,o:Organization,action:Capability,branchId?:string):boolean{
 if(!actorId||!m||m.active!==true||m.userId!==actorId||m.companyId!==o.id||o.approved!==true)return false;
 const branch=o.branches.find(b=>b.id===branchId&&b.companyId===o.id);
 const scoped=!!branch&&branch.id===m.branchId;
 if(m.role==='owner'&&m.userId!==o.ownerId)return false;
 if(m.role==='owner'||m.role==='hq_admin'){
  if(m.branchId!==null)return false;
  if(action==='manage_billing'||action==='manage_members')return m.role==='owner';
  if(action==='add_branch')return true;
  return (action==='read_branch'||action==='edit_branch')&&!!branch;
 }
 if(m.role==='branch_manager')return scoped&&(action==='read_branch'||action==='edit_branch');
 if(m.role==='staff')return scoped&&action==='read_branch';
 return false;
}
export function branchCapacity(plan:PlanId,branches:readonly Branch[]){
 const p=PLANS.find(p=>p.id===plan);if(!p)throw Error('invalid_plan');
 const reserved=branches.filter(b=>b.kind==='branch'&&b.status!=='inactive').length;
 return {reserved,limit:p.additional,canAdd:p.additional===null||reserved<p.additional,overLimit:p.additional!==null&&reserved>p.additional};
}
export function addCompanyBranch(o:Organization,actorId:string|null,m:Membership|null,expected:number,e:CompanyEntitlement|null,now:number,id:string,name:string):Organization{
 if(!canCompany(actorId,m,o,'add_branch'))throw Error('forbidden');
 if(!Number.isSafeInteger(expected)||expected<0||expected>=Number.MAX_SAFE_INTEGER||o.revision!==expected)throw Error('revision_conflict');
 if(!id.trim()||id.length>128||!name.trim()||name.trim().length>160||o.branches.some(b=>b.id===id)||o.branches.filter(b=>b.kind==='hq'&&b.companyId===o.id).length!==1||o.branches.some(b=>b.companyId!==o.id))throw Error('invalid_branch');
 if(!branchCapacity(effectivePlan(o.id,e,now),o.branches).canAdd)throw Error('branch_limit');
 return {...o,revision:expected+1,branches:[...o.branches,{id,companyId:o.id,name:name.trim(),kind:'branch',status:'pending'}]};
}
// Proposal only: retain all records, fail closed for extra locations on unresolved over-limit.
// No automatic deletion, suspension or downgrade is connected. Owner selection/grace pending.
export function eligiblePublicBranches(o:Organization,e:CompanyEntitlement|null,now:number){
 if(o.approved!==true||o.branches.some(b=>b.companyId!==o.id)||new Set(o.branches.map(b=>b.id)).size!==o.branches.length||o.branches.filter(b=>b.kind==='hq').length!==1)return [];
 const cap=branchCapacity(effectivePlan(o.id,e,now),o.branches);
 return o.branches.filter(b=>b.status==='approved'&&(b.kind==='hq'||!cap.overLimit)).map(b=>({id:b.id,companyId:b.companyId,name:b.name,kind:b.kind}));
}
export function branchSelector(o:Organization,actorId:string|null,m:Membership|null){
 return o.branches.filter(b=>canCompany(actorId,m,o,'read_branch',b.id)).map(b=>({id:b.id,name:b.name,kind:b.kind,status:b.status}));
}
