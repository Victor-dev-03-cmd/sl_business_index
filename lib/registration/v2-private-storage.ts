// Isolated private storage contract. No network, upload, signing or production adapter.
import {randomUUID} from 'node:crypto';
import {preflightEvidence,type EvidenceKind,type AllowedMime} from './v2-evidence.ts';
export type TrustedDraft=Readonly<{id:string;owner:string;status:'draft'|'submitted';kind:'registered'|'individual'}>;
export type PrivateObject=Readonly<{ownerId:string;draftId:string;objectKey:string;kind:EvidenceKind;mime:AllowedMime;size:number;state:'quarantined'}>;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Caller must derive actor from verified auth and draft from trusted storage.
export function preparePrivateObject(actorId:string|null,draft:TrustedDraft,kind:EvidenceKind,declaredMime:string,bytes:Uint8Array):PrivateObject {
 if(!actorId||actorId!==draft.owner)throw new Error('not_found');
 if(!UUID.test(actorId)||!UUID.test(draft.id))throw new Error('invalid_scope');
 if(draft.status!=='draft')throw new Error('immutable');
 const allowed=draft.kind==='registered'?['br_certificate','br_equivalent']:draft.kind==='individual'?['nic_image','personal_photo']:[];
 if(!allowed.includes(kind))throw new Error('invalid_evidence_kind');
 const meta=preflightEvidence(kind,declaredMime,bytes);
 return {ownerId:actorId,draftId:draft.id,objectKey:randomUUID(),kind,mime:meta.mime,size:meta.size,state:'quarantined'};
}
// Never include an object locator, identifier, owner id, original name or bytes in public output.
export function publicEvidenceSummary(){return {identityEvidence:'not_public'} as const;}
