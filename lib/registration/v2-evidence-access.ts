// Isolated server-side authorization contract; not an endpoint or actual signed URL issuer.
import type {PrivateObject,TrustedDraft} from './v2-private-storage.ts';
export type StoredEvidence=Omit<PrivateObject,'state'>&Readonly<{state:'quarantined'|'accepted_for_review'|'rejected'}>;
export type VerifiedActor=Readonly<{userId:string;active:boolean;role:'owner'|'reviewer';canReviewIdentity:boolean}>;
export type ReviewAssignment=Readonly<{reviewerId:string;draftId:string;expiresAt:number;revoked:boolean}>;
export type AccessAction='status'|'read_document';
export type AccessAudit=Readonly<{actorId:string;draftId:string;action:AccessAction;decision:'allow'|'deny';at:number}>;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Actor, draft, evidence, assignment and time must come from trusted server sources.
// Client input must never supply roles, permissions, assignments or evidence state.
export function mayAccess(actor:VerifiedActor|null,draft:TrustedDraft,record:StoredEvidence,action:AccessAction,assignment:ReviewAssignment|null,now:number):boolean{
 if(!actor||actor.active!==true||!UUID.test(actor.userId)||!UUID.test(draft.id)||!UUID.test(draft.owner)||!UUID.test(record.objectKey)||!Number.isFinite(now)||now<0)return false;
 if(record.ownerId!==draft.owner||record.draftId!==draft.id)return false;
 if(draft.status!=='draft'&&draft.status!=='submitted')return false;
 const permittedKind=draft.kind==='registered'?['br_certificate','br_equivalent']:draft.kind==='individual'?['nic_image','personal_photo']:[];
 if(!permittedKind.includes(record.kind)||!['quarantined','accepted_for_review','rejected'].includes(record.state))return false;
 if(action!=='status'&&action!=='read_document')return false;
 const owner=actor.role==='owner'&&actor.userId===draft.owner;
 const reviewer=actor.role==='reviewer'&&actor.userId!==draft.owner&&actor.canReviewIdentity===true&&draft.status==='submitted'&&assignment!==null&&assignment.reviewerId===actor.userId&&assignment.draftId===draft.id&&assignment.revoked===false&&Number.isFinite(assignment.expiresAt)&&assignment.expiresAt>now;
 if(!owner&&!reviewer)return false;
 return action==='status'||record.state==='accepted_for_review';
}
// Require durable audit acknowledgement before any successful response. An actual
// server adapter must supply a persistent append-only audit sink, not a client callback.
// No object keys, raw identifiers, URLs, bytes or filenames in audit events.
export async function authorizeEvidenceAccess(actor:VerifiedActor|null,draft:TrustedDraft,record:StoredEvidence,action:AccessAction,assignment:ReviewAssignment|null,now:number,appendAudit:(event:AccessAudit)=>Promise<void>){
 if(!mayAccess(actor,draft,record,action,assignment,now)||!actor)throw new Error('not_found');
 try{await appendAudit({actorId:actor.userId,draftId:draft.id,action,decision:'allow',at:now});}catch{throw new Error('access_unavailable');}
 if(action==='status')return {kind:record.kind,state:record.state} as const;
 // Internal server-only grant, NOT a public response. Future adapter must re-check
 // authorization at access time, stream bytes or issue narrowly scoped expiring access.
 return {objectKey:record.objectKey,expiresAt:Math.min(now+60_000,actor.role==='reviewer'?assignment!.expiresAt:Infinity)} as const;
}
