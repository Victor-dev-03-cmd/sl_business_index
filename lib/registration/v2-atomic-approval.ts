// Isolated atomic approval command. All inputs are trusted repository snapshots,
// never client role claims. No DB, email provider or public route is connected.
import {adminDecision,type DecisionActor,type ManualConfirmation} from './v2-admin-decision.ts';
import type {CaseState} from './v2-verification-workflow.ts';
import type {Kind} from './v2-foundation.ts';
import {tinReadiness} from './v2-tin-policy.ts';
export type Locale='en'|'ta'|'si';
export type ApprovalRecord=Readonly<{draftId:string;ownerId:string;companyId:string;kind:Kind;name:string;locale:Locale;submittedAt:number;tinNumberPresent:boolean;case:CaseState}>;
export type ApprovalEvent=Readonly<{id:string;type:'business_approved';draftId:string;companyId:string;ownerId:string;locale:Locale;state:'pending'}>;
export type ApprovedCompany=Readonly<{id:string;draftId:string;ownerId:string;name:string;published:true;verifiedBadge:boolean;plan:'Basic';monthlyPrice:0}>;
export type ApprovalReceipt=Readonly<{draftId:string;companyId:string;adminId:string;requestId:string;approvedAt:number;revision:number;verifiedBadge:boolean}>;
export type ApprovalState=Readonly<{application:ApprovalRecord;company:ApprovedCompany|null;vendorAccess:boolean;outbox:readonly ApprovalEvent[];receipt:ApprovalReceipt|null}>;
export type ApprovalCommand=Readonly<{requestId:string;expectedRevision:number;actor:DecisionActor|null;confirmation:ManualConfirmation|null;now:number}>;
function authorizeActor(s:ApprovalState,actor:DecisionActor|null){
 if(!actor||actor.active!==true||actor.principal!=='human_admin'||actor.canApproveBusiness!==true||!actor.userId||actor.userId===s.application.ownerId)throw Error('forbidden');
 return actor.userId;
}
// Returns an immutable next snapshot. Persistent adapter MUST lock and commit
// case, listing, membership, Basic entitlement, receipt and outbox together.
// Unique constraints must cover draft/company and outbox event; do not downgrade
// an existing paid company or overwrite unrelated user roles.
export function approveBusiness(s:ApprovalState,command:ApprovalCommand):ApprovalState{
 const adminId=authorizeActor(s,command.actor),a=s.application,c=a.case;
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(command.requestId)||!Number.isSafeInteger(command.expectedRevision)||command.expectedRevision<0||!Number.isSafeInteger(command.now)||command.now<0)throw Error('invalid_command');
 if(!a.draftId||!a.ownerId||!a.companyId||a.draftId!==c.draftId||a.ownerId!==c.ownerId||!['registered','individual'].includes(a.kind)||!['en','ta','si'].includes(a.locale)||!a.name.trim()||a.name.length>160)throw Error('invalid_application');
 if(s.receipt){
  if(c.status==='approved'&&s.receipt.requestId===command.requestId&&s.receipt.adminId===adminId&&s.receipt.draftId===a.draftId&&s.receipt.companyId===a.companyId&&s.receipt.revision===command.expectedRevision+1&&s.company?.id===a.companyId&&s.company.draftId===a.draftId&&s.company.ownerId===a.ownerId&&s.vendorAccess===true&&s.outbox.filter(e=>e.id==='business_approved:'+a.draftId).length===1)return s;
  throw Error('already_decided');
 }
 if(c.revision!==command.expectedRevision||c.revision>=Number.MAX_SAFE_INTEGER)throw Error('revision_conflict');
 if(s.company!==null||s.outbox.some(e=>e.id==='business_approved:'+a.draftId))throw Error('inconsistent_state');
 if(a.submittedAt>command.now||tinReadiness(a.kind,a.submittedAt,a.tinNumberPresent)!=='ready')throw Error('tin_requirement');
 const intent=adminDecision(c,a.kind,command.actor,command.confirmation,'approve',command.now);
 const revision=c.revision+1;
 const company:ApprovedCompany={id:a.companyId,draftId:a.draftId,ownerId:a.ownerId,name:a.name.trim(),published:true,verifiedBadge:intent.badgeEligible,plan:'Basic',monthlyPrice:0};
 const event:ApprovalEvent={id:'business_approved:'+a.draftId,type:'business_approved',draftId:a.draftId,companyId:a.companyId,ownerId:a.ownerId,locale:a.locale,state:'pending'};
 return {application:{...a,case:{...c,revision,status:'approved',reason:null,badgeEligible:intent.badgeEligible}},company,vendorAccess:true,outbox:[...s.outbox,event],receipt:{draftId:a.draftId,companyId:a.companyId,adminId,requestId:command.requestId,approvedAt:command.now,revision,verifiedBadge:intent.badgeEligible}};
}
export function publicApprovedCompany(s:ApprovalState){
 const a=s.application,c=s.company;
 if(a.case.status!=='approved'||!c||!c.published||c.draftId!==a.draftId||c.ownerId!==a.ownerId||!s.receipt||s.receipt.companyId!==c.id||s.receipt.revision!==a.case.revision)return null;
 return {id:c.id,name:c.name,verifiedBadge:c.verifiedBadge===true&&a.kind==='registered'};
}
const templates={en:{subject:'Your business registration is approved',body:'Your business listing is approved. Open your vendor dashboard to manage your Basic plan.'},ta:{subject:'உங்கள் வணிகப் பதிவு அங்கீகரிக்கப்பட்டது',body:'உங்கள் வணிகப் பதிவு அங்கீகரிக்கப்பட்டுள்ளது. Basic திட்டத்தை நிர்வகிக்க Vendor Dashboard-ஐத் திறக்கவும்.'},si:{subject:'ඔබේ ව්‍යාපාර ලියාපදිංචිය අනුමත කර ඇත',body:'ඔබේ ව්‍යාපාර ලැයිස්තුව අනුමත කර ඇත. Basic සැලැස්ම කළමනාකරණය කිරීමට වෙළෙන්දාගේ උපකරණ පුවරුව විවෘත කරන්න.'}} as const;
export function approvalEmail(locale:Locale){if(!Object.hasOwn(templates,locale))throw Error('invalid_locale');return {...templates[locale]};}
