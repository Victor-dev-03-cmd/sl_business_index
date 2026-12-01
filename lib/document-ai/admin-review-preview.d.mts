export type ReviewAccess='authorized'|'unauthenticated'|'forbidden'|'unavailable';
export type ReviewExample={label:string;status:string;documents:{family:string;status:string;feedback:string}[];missing_families:string[]};
export type ReviewPreview={status:'SYNTHETIC_PREVIEW';examples:ReviewExample[];official_verification:'NOT_CHECKED';recommended_action:'MANUAL_REVIEW';provider_dispatch:false;real_data_allowed:false;can_approve:false};
export function handleAdminReviewPreview(request:Request,authorize:()=>Promise<ReviewAccess>):Promise<Response>;
