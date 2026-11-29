// BR06 synthetic review contract. No official service, database, badge or publication side effect.
import type {Kind} from './v2-foundation.ts';
export type Check='not_checked'|'matched'|'mismatch'|'unavailable';
export type Source='official_registry_manual'|'official_document_manual'|'identity_document_manual';
export type Finding=Readonly<{check:Check;source:Source;reviewedAt:number;reviewerId:string;draftId:string}>;
export type VerificationInput=Readonly<{draftId:string;kind:Kind;reviewerId:string;identity:Finding;legal:Finding|null;ownership:Finding;now:number}>;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function valid(f:Finding,context:VerificationInput,sources:readonly Source[]){
 return f.draftId===context.draftId&&f.reviewerId===context.reviewerId&&sources.includes(f.source)&&['not_checked','matched','mismatch','unavailable'].includes(f.check)&&Number.isSafeInteger(f.reviewedAt)&&f.reviewedAt>=0&&f.reviewedAt<=context.now;
}
// Findings must come from authorized reviewer records, never OCR text or client assertions.
export function verificationRecommendation(x:VerificationInput):{status:'manual_review'|'needs_correction'|'eligible_for_admin_decision';legalRegistrationMatched:boolean;identityMatched:boolean;ownershipMatched:boolean}{
 const blank={status:'manual_review' as const,legalRegistrationMatched:false,identityMatched:false,ownershipMatched:false};
 if(!uuid.test(x.draftId)||!uuid.test(x.reviewerId)||!Number.isSafeInteger(x.now)||x.now<0||!['registered','individual'].includes(x.kind))return blank;
 if(!valid(x.identity,x,['identity_document_manual'])||!valid(x.ownership,x,['official_document_manual','identity_document_manual']))return blank;
 if(x.kind==='registered'&&(!x.legal||!valid(x.legal,x,['official_registry_manual','official_document_manual'])))return blank;
 if(x.kind==='individual'&&x.legal!==null)return blank;
 const legalRegistrationMatched=x.kind==='registered'&&x.legal?.check==='matched';
 const identityMatched=x.identity.check==='matched',ownershipMatched=x.ownership.check==='matched';
 const checks=[x.identity.check,x.ownership.check,...(x.kind==='registered'&&x.legal?[x.legal.check]:[])];
 const status=checks.includes('mismatch')?'needs_correction':checks.every(c=>c==='matched')?'eligible_for_admin_decision':'manual_review';
 return {status,legalRegistrationMatched,identityMatched,ownershipMatched};
}
