// No legal determination is embedded. Production defaults to unresolved.
import type {Kind} from './v2-foundation.ts';
export type TinPolicy=Readonly<{kind:Kind;applicability:'unresolved'|'required'|'not_required';version:string;approved:boolean;sourceRef:string;effectiveAt:number;reviewUntil:number}>;
export type TinResult='policy_pending'|'evidence_required'|'ready';
export function tinReadiness(kind:Kind,policy:TinPolicy|null,verifiedEvidencePresent:boolean,now:number):TinResult{
 if((kind!=='registered'&&kind!=='individual')||!policy||policy.kind!==kind||policy.approved!==true||!policy.version.trim()||!policy.sourceRef.trim()||!Number.isFinite(now)||!Number.isFinite(policy.effectiveAt)||!Number.isFinite(policy.reviewUntil)||now<policy.effectiveAt||now>=policy.reviewUntil)return 'policy_pending';
 if(policy.applicability==='required')return verifiedEvidencePresent===true?'ready':'evidence_required';
 if(policy.applicability==='not_required')return 'ready';
 return 'policy_pending';
}
