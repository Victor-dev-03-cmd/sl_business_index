// Isolated authority boundary. No real approval, publication, email or badge mutation.
import type {CaseState} from './v2-verification-workflow.ts';
export type AssistantReport=Readonly<{qr:'not_present'|'decoded'|'unreadable';officialCheck:'not_checked'|'matched'|'mismatch'|'unavailable';ocr:'not_checked'|'candidate_match'|'candidate_mismatch'|'manual_required'}>;
// Decoder output is untrusted. Never follow a QR URL, call a registry, or execute its contents.
// Do not return QR payload or identifier in report. Decoding alone is not authenticity.
export function qrScanStatus(decoded:string|null,detected:boolean):AssistantReport['qr']{
 if(detected!==true)return 'not_present';
 return typeof decoded==='string'&&decoded.trim().length>0&&decoded.length<=4096?'decoded':'unreadable';
}
export type DecisionActor=Readonly<{userId:string;principal:'human_admin'|'ai_service'|'owner'|'reviewer';active:boolean;canApproveBusiness:boolean}>;
export type ManualConfirmation=Readonly<{draftId:string;revision:number;adminId:string;confirmedAt:number;originalEvidenceReviewed:boolean;identityConfirmed:boolean;ownershipConfirmed:boolean;legalConfirmed:boolean}>;
export type ApprovalIntent=Readonly<{draftId:string;revision:number;adminId:string;decision:'approve'|'reject';badgeEligible:boolean}>;
// Actor and confirmation are trusted server records, never user-supplied claims.
// An approval intent is not persistence; BR07 must commit atomically after rechecking revision.
export function adminDecision(c:CaseState,kind:'registered'|'individual',actor:DecisionActor|null,confirmation:ManualConfirmation|null,decision:'approve'|'reject',now:number):ApprovalIntent{
 if(!actor||actor.principal!=='human_admin'||actor.active!==true||actor.canApproveBusiness!==true||!actor.userId||actor.userId===c.ownerId)throw Error('forbidden');
 if(!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(c.revision)||c.revision<0||!['registered','individual'].includes(kind)||!['approve','reject'].includes(decision))throw Error('invalid_decision');
 if(c.status!=='ready_for_decision'&&!(decision==='reject'&&c.status==='submitted'))throw Error('invalid_transition');
 if(!confirmation||confirmation.draftId!==c.draftId||confirmation.revision!==c.revision||confirmation.adminId!==actor.userId||!Number.isSafeInteger(confirmation.confirmedAt)||confirmation.confirmedAt<0||confirmation.confirmedAt>now||confirmation.originalEvidenceReviewed!==true)throw Error('manual_confirmation_required');
 if(decision==='approve'&&(confirmation.identityConfirmed!==true||confirmation.ownershipConfirmed!==true||(kind==='registered'&&confirmation.legalConfirmed!==true)))throw Error('manual_confirmation_required');
 return {draftId:c.draftId,revision:c.revision,adminId:actor.userId,decision,badgeEligible:decision==='approve'&&kind==='registered'&&confirmation.legalConfirmed===true&&confirmation.identityConfirmed===true&&confirmation.ownershipConfirmed===true};
}
