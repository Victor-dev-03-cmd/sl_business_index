// Preparation only; no approval, badge, publication, billing or email side effects.
import {mayAccess,type VerifiedActor,type StoredEvidence,type ReviewAssignment} from './v2-evidence-access.ts';
import type {TrustedDraft} from './v2-private-storage.ts';
import {evidenceReady} from './v2-evidence.ts';
import {tinReadiness,type TinPolicy} from './v2-tin-policy.ts';
export type ReviewPreparation=Readonly<{status:'ready'|'blocked';reason:'ready'|'missing_identity_evidence'|'tin_policy_pending'|'tin_evidence_required'}>;
export function prepareReview(actor:VerifiedActor|null,draft:TrustedDraft,assignment:ReviewAssignment|null,records:readonly StoredEvidence[],identifierPresent:boolean,tinPolicy:TinPolicy|null,tinEvidencePresent:boolean,now:number):ReviewPreparation{
 if(actor?.role!=='reviewer'||draft.status!=='submitted'||!records.some(r=>mayAccess(actor,draft,r,'status',assignment,now)))throw Error('not_found');
 const scoped=records.filter(r=>mayAccess(actor,draft,r,'read_document',assignment,now));
 if(!evidenceReady(draft.kind,draft.owner,draft.id,identifierPresent,scoped))return {status:'blocked',reason:'missing_identity_evidence'};
 const tax=tinReadiness(draft.kind,tinPolicy,tinEvidencePresent,now);
 if(tax!=='ready')return {status:'blocked',reason:tax==='policy_pending'?'tin_policy_pending':'tin_evidence_required'};
 return {status:'ready',reason:'ready'};
}
