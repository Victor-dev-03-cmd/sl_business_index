// Actual private registration intake client. No AI, publication or billing.
import {supabase} from '@/lib/supabaseClient';
import type {LocationDisclosure} from './v2-location-privacy';
export type IntakeAsset='logo'|'cover'|'proof'|'tin'|'portrait';
export type IntakePayload={
 business:string;category:string;description:string;owner:string;email:string;phone:string;website:string;hours:string;identifier:string;tinNumber:string;
 registered:boolean;location:LocationDisclosure;branches:LocationDisclosure[];plan:'Basic'|'Plus'|'Pro';annual:boolean;
};
import {submitIntakeWithTransport,stageIntakeWithTransport,type IntakeTransportReply} from './v2-private-intake-core.mjs';
const bucket='br-v2-private-intake';
async function request(body:unknown):Promise<IntakeTransportReply>{
 const r=await fetch('/api/registration/v2/intake',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});
 const data=await r.json() as IntakeTransportReply;
 if(!r.ok||data.ok!==true)throw new Error(data.status||'INTAKE_UNAVAILABLE');
 return data;
}
export async function submitPrivateRegistration(payload:IntakePayload,files:Record<IntakeAsset,File|null>,applicationId:string,onProgress:(status:string)=>void){
 return submitIntakeWithTransport(payload,files,applicationId,{
  request,onProgress,
  upload:async(path,file,mime)=>{
   const {error}=await supabase.storage.from(bucket).upload(path,file,{contentType:mime,upsert:false});
   if(error)throw new Error('UPLOAD_INCOMPLETE');
  }
 });
}

export async function stagePrivateRegistration(payload:IntakePayload,files:Record<IntakeAsset,File|null>,applicationId:string,onProgress:(status:string)=>void){
 return stageIntakeWithTransport(payload,files,applicationId,{request,onProgress,upload:async(path,file,mime)=>{
  const {error}=await supabase.storage.from(bucket).upload(path,file,{contentType:mime,upsert:false});if(error)throw Error('UPLOAD_INCOMPLETE');
 }});
}
export async function verifyPrivateRegistration(applicationId:string){
 const r=await fetch('/api/registration/v2/verify',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({applicationId,consent:true}),cache:'no-store'});
 const result=await r.json();
 if(!r.ok&&result?.status!=='CORRECTION_REQUIRED')throw Error('SCAN_UNAVAILABLE');
 return result as {status:string;canSubmit:boolean;score:number;maxScore:number};
}
export async function finishPrivateRegistration(applicationId:string){
 const r=await request({action:'finish',applicationId});if(r.status!=='RECEIVED')throw Error('INTAKE_INCOMPLETE');
}
export async function abandonPrivateRegistration(applicationId:string){
 const r=await request({action:'abandon',applicationId});if(r.status!=='ABANDONED')throw Error('INTAKE_UNAVAILABLE');
}

export async function getActivePrivateScan():Promise<string|null>{
 const {data,error}=await supabase.rpc('slbi_br_v2_active_scan');
 if(error||(data!==null&&typeof data!=='string'))throw Error('SCAN_UNAVAILABLE');
 return data;
}
