// Actual private registration intake client. No AI, publication or billing.
import {supabase} from '@/lib/supabaseClient';
import type {LocationDisclosure} from './v2-location-privacy';
export type IntakeAsset='logo'|'cover'|'proof'|'tin'|'portrait';
export type IntakePayload={
 business:string;category:string;description:string;owner:string;email:string;phone:string;website:string;hours:string;identifier:string;tinNumber:string;
 registered:boolean;location:LocationDisclosure;branches:LocationDisclosure[];plan:'Basic'|'Plus'|'Pro';annual:boolean;
};
import {submitIntakeWithTransport,type IntakeTransportReply} from './v2-private-intake-core.mjs';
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
