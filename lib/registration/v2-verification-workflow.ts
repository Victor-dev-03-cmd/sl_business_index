// Synthetic moderation workflow. Inputs must be trusted server records; no live writes.
import {verificationRecommendation,type VerificationInput} from './v2-hybrid-verification.ts';
import {mayAccess,type VerifiedActor,type StoredEvidence,type ReviewAssignment} from './v2-evidence-access.ts';
import {prepareReview} from './v2-review-preparation.ts';
import type {TrustedDraft} from './v2-private-storage.ts';
export type CaseState=Readonly<{draftId:string;ownerId:string;revision:number;status:'submitted'|'correction_requested'|'ready_for_decision'|'approved'|'rejected';reason:'identity_mismatch'|'legal_mismatch'|'ownership_mismatch'|'missing_evidence'|null;badgeEligible:boolean}>;
export type ReviewContext=Readonly<{actor:VerifiedActor;draft:TrustedDraft;assignment:ReviewAssignment|null;records:readonly StoredEvidence[];identifierPresent:boolean;submittedAt:number;tinNumberPresent:boolean;now:number}>;
function checkRevision(c:CaseState,expected:number){if(!Number.isSafeInteger(expected)||expected<0||c.revision!==expected||expected>=Number.MAX_SAFE_INTEGER)throw Error('revision_conflict');}
function authorize(c:CaseState,x:ReviewContext){
 if(c.draftId!==x.draft.id||c.ownerId!==x.draft.owner||x.actor.role!=='reviewer'||!x.records.some(r=>mayAccess(x.actor,x.draft,r,'status',x.assignment,x.now)))throw Error('not_found');
}
export function prepareDecision(c:CaseState,expected:number,x:ReviewContext,findings:VerificationInput):CaseState{
 checkRevision(c,expected);authorize(c,x);
 if(c.status!=='submitted'||findings.draftId!==c.draftId||findings.reviewerId!==x.actor.userId||findings.kind!==x.draft.kind||findings.now!==x.now)throw Error('invalid_transition');
 if(prepareReview(x.actor,x.draft,x.assignment,x.records,x.identifierPresent,x.submittedAt,x.tinNumberPresent,x.now).status!=='ready')throw Error('evidence_not_ready');
 const result=verificationRecommendation(findings);
 if(result.status!=='eligible_for_admin_decision')throw Error('manual_review_required');
 return {...c,revision:c.revision+1,status:'ready_for_decision',reason:null,badgeEligible:false};
}
export function requestCorrection(c:CaseState,expected:number,x:ReviewContext,reason:Exclude<CaseState['reason'],null>):CaseState{
 checkRevision(c,expected);authorize(c,x);
 if(!['submitted','ready_for_decision'].includes(c.status)||!['identity_mismatch','legal_mismatch','ownership_mismatch','missing_evidence'].includes(reason))throw Error('invalid_transition');
 return {...c,revision:c.revision+1,status:'correction_requested',reason,badgeEligible:false};
}
export function resubmitCase(c:CaseState,expected:number,actor:VerifiedActor|null):CaseState{
 checkRevision(c,expected);
 if(!actor||actor.active!==true||actor.role!=='owner'||actor.userId!==c.ownerId)throw Error('not_found');
 if(c.status!=='correction_requested')throw Error('invalid_transition');
 // Future transaction must invalidate previous findings, assignments and replaced receipts.
 return {...c,revision:c.revision+1,status:'submitted',reason:null,badgeEligible:false};
}
// Badge candidate only: authenticated admin approval for current revision must be
// checked from a trusted repository; payment and subscription are irrelevant.
export function badgeEligibility(c:CaseState,kind:TrustedDraft['kind'],approval:{draftId:string;revision:number;adminApproved:boolean;legalMatched:boolean;identityMatched:boolean;ownershipMatched:boolean}|null):boolean{
 return kind==='registered'&&c.status==='approved'&&!!approval&&approval.draftId===c.draftId&&approval.revision===c.revision&&approval.adminApproved===true&&approval.legalMatched===true&&approval.identityMatched===true&&approval.ownershipMatched===true;
}
