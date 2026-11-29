// Isolated company entitlement contract. No checkout, payment, settlement or live subscription writes.
import {PLANS,type PlanId} from './v2-plans.ts';
export type CompanyEntitlement=Readonly<{companyId:string;plan:PlanId;state:'active'|'expired'|'cancelled';startsAt:number;endsAt:number|null}>;
export function effectivePlan(companyId:string,e:CompanyEntitlement|null,now:number):PlanId{
 if(!companyId||!Number.isSafeInteger(now)||now<0)throw Error('invalid_context');
 if(!e||e.companyId!==companyId||e.state!=='active'||!Number.isSafeInteger(e.startsAt)||e.startsAt<0||e.startsAt>now)return 'Basic';
 if(e.plan==='Basic')return 'Basic';
 if((e.plan!=='Plus'&&e.plan!=='Pro')||typeof e.endsAt!=='number'||!Number.isSafeInteger(e.endsAt)||e.endsAt<=now||e.endsAt<=e.startsAt)return 'Basic';
 return e.plan;
}
export function companyQuote(plan:PlanId,cycle:'monthly'|'annual'){
 const p=PLANS.find(p=>p.id===plan);if(!p||!['monthly','annual'].includes(cycle))throw Error('invalid_plan');
 return {plan,cycle,currency:'LKR' as const,amount:p.monthly*(cycle==='annual'?12:1),additionalLimit:p.additional};
}
export type Settlement=Readonly<{companyId:string;plan:'Plus'|'Pro';cycle:'monthly'|'annual';currency:'LKR';amount:number;reference:string;status:'settled';startsAt:number;endsAt:number}>;
export type BillingState=Readonly<{companyId:string;revision:number;entitlement:CompanyEntitlement|null;usedReferences:readonly string[]}>;
 // Only a trusted settlement repository may produce the settlement record. No user-supplied payment flags.
 // Period dates are authoritative settlement terms; live adapter must verify provider, invoice and period.
export function applySettlement(s:BillingState,expected:number,payment:Settlement,now:number):BillingState{
 if(s.revision!==expected||!Number.isSafeInteger(expected)||expected<0||expected>=Number.MAX_SAFE_INTEGER)throw Error('revision_conflict');
 if(!Number.isSafeInteger(now)||now<0||!s.companyId||payment.companyId!==s.companyId||payment.status!=='settled'||!['Plus','Pro'].includes(payment.plan)||payment.currency!=='LKR'||!payment.reference.trim()||s.usedReferences.includes(payment.reference))throw Error('invalid_settlement');
 const q=companyQuote(payment.plan,payment.cycle);
 if(payment.amount!==q.amount||!Number.isSafeInteger(payment.startsAt)||!Number.isSafeInteger(payment.endsAt)||payment.startsAt<0||payment.startsAt>now||payment.endsAt<=now||payment.endsAt<=payment.startsAt)throw Error('invalid_settlement');
 if(s.entitlement&&s.entitlement.state==='active'&&s.entitlement.endsAt!==null&&s.entitlement.endsAt>now)throw Error('active_period_requires_review');
 return {...s,revision:expected+1,entitlement:{companyId:s.companyId,plan:payment.plan,state:'active',startsAt:payment.startsAt,endsAt:payment.endsAt},usedReferences:[...s.usedReferences,payment.reference]};
}
