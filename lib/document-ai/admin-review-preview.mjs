// DIA-05: staff-only synthetic review summary. No live applications or actions.
import {registrationDemo} from './registration-workflow.mjs';
const cases=[['CROPPED','Cropped BR'],['CORRECTED','Replacement BR'],['MISSING_NIC','Missing NIC'],['REQUIRED_TIN','Missing required TIN']];
const reply=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff'}});
export async function handleAdminReviewPreview(request,authorize){
 if(request.method!=='GET')return reply(405,{status:'METHOD_NOT_ALLOWED'});
 if(new URL(request.url).search)return reply(400,{status:'INVALID_REQUEST'});
 if(typeof authorize!=='function')return reply(503,{status:'UNAVAILABLE'});
 let access;
 try{access=await authorize();}catch{return reply(503,{status:'UNAVAILABLE'});}
 if(access==='unauthenticated')return reply(401,{status:'SIGN_IN_REQUIRED'});
 if(access==='forbidden')return reply(403,{status:'STAFF_REQUIRED'});
 if(access!=='authorized')return reply(503,{status:'UNAVAILABLE'});
 const examples=cases.map(([scenario,label])=>{
 const r=registrationDemo(scenario);
 return {label,status:r.status,documents:r.documents.map(d=>({family:d.family,status:d.status,feedback:d.feedback})),missing_families:r.missing_families};
 });
 return reply(200,{status:'SYNTHETIC_PREVIEW',examples,official_verification:'NOT_CHECKED',recommended_action:'MANUAL_REVIEW',provider_dispatch:false,real_data_allowed:false,can_approve:false});
}
