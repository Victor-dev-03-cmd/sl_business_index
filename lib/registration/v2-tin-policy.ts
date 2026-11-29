// Owner-approved SLBI onboarding policy, not a determination of statutory tax liability.
import type {Kind} from './v2-foundation.ts';
export const SLBI_TIN_POLICY=Object.freeze({version:'slbi-tin-2027-04-01-v1',requiredFrom:Date.parse('2027-04-01T00:00:00+05:30'),sourceRef:'Owner approval 2026-11-29; IRD SEC/PN/IT/2026/06 (specified transactions only)'});
export type TinResult='policy_pending'|'evidence_required'|'ready';
export function tinRequirement(kind:Kind,submittedAt:number):'optional'|'required'|'policy_pending'{
 if((kind!=='registered'&&kind!=='individual')||!Number.isSafeInteger(submittedAt)||submittedAt<0)return 'policy_pending';
 return submittedAt<SLBI_TIN_POLICY.requiredFrom?'optional':'required';
}
// submittedAt must be assigned atomically by trusted server on first submission.
// Retries retain the original submission time; never use client clock or draft creation time.
// Number-present is a trusted, validated private-record assertion, not tax verification.
export function tinReadiness(kind:Kind,submittedAt:number,tinNumberPresent:boolean):TinResult{
 const requirement=tinRequirement(kind,submittedAt);
 if(requirement==='policy_pending')return 'policy_pending';
 return requirement==='required'&&tinNumberPresent!==true?'evidence_required':'ready';
}
