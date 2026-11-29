// Isolated evidence policy. Not an upload endpoint, identity verification or malware scanner.
import type {Kind} from './v2-foundation.ts';
export type EvidenceKind='br_certificate'|'br_equivalent'|'nic_image'|'personal_photo';
export const MAX_EVIDENCE_BYTES=10*1024*1024;
export type EvidenceReceipt=Readonly<{ownerId:string;draftId:string;kind:EvidenceKind;state:'quarantined'|'accepted_for_review'|'rejected'}>;
export function requiredEvidence(kind:Kind){
 if(kind==='registered')return {identifier:'br' as const,oneOf:['br_certificate','br_equivalent'] as const,optional:[] as const,tin:'scheduled_platform_policy' as const};
 if(kind==='individual')return {identifier:'nic' as const,oneOf:['nic_image'] as const,optional:['personal_photo'] as const,tin:'scheduled_platform_policy' as const};
 throw new Error('invalid_identity_kind');
}
// Receipt must be derived from a trusted owner-scoped repository, never a submitted client assertion.
export function evidenceReady(kind:Kind,ownerId:string,draftId:string,identifierPresent:boolean,receipts:readonly EvidenceReceipt[]):boolean{
 const policy=requiredEvidence(kind);
 if(!ownerId||!draftId||identifierPresent!==true)return false;
 return receipts.some(r=>r.ownerId===ownerId&&r.draftId===draftId&&r.state==='accepted_for_review'&&policy.oneOf.some(k=>k===r.kind));
}
export type AllowedMime='image/jpeg'|'image/png'|'application/pdf';
function detectedMime(bytes:Uint8Array):AllowedMime|null{
 const starts=(signature:readonly number[])=>signature.every((v,i)=>bytes[i]===v);
 if(starts([0xff,0xd8,0xff]))return 'image/jpeg';
 if(starts([137,80,78,71,13,10,26,10]))return 'image/png';
 if(starts([37,80,68,70,45]))return 'application/pdf';
 return null;
}
// Bounded byte preflight only. Actual uploads require streaming size enforcement,
// full decoding, malware quarantine, trusted receipt creation and private storage.
export function preflightEvidence(kind:EvidenceKind,declaredMime:string,bytes:Uint8Array):{mime:AllowedMime;size:number;state:'quarantined'}{
 if(!['br_certificate','br_equivalent','nic_image','personal_photo'].includes(kind))throw new Error('invalid_evidence_kind');
 if(!(bytes instanceof Uint8Array)||bytes.length===0||bytes.length>MAX_EVIDENCE_BYTES)throw new Error('invalid_file_size');
 const mime=detectedMime(bytes);
 if(!mime||mime!==declaredMime)throw new Error('invalid_file_type');
 if((kind==='nic_image'||kind==='personal_photo')&&mime==='application/pdf')throw new Error('image_required');
 return {mime,size:bytes.length,state:'quarantined'};
}
