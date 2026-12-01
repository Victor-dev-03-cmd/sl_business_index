// Actual private registration intake client. No AI, publication or billing.
import {supabase} from '@/lib/supabaseClient';
import type {LocationDisclosure} from './v2-location-privacy';
export type IntakeAsset='logo'|'cover'|'proof'|'tin'|'portrait';
export type IntakePayload={
 business:string;category:string;description:string;owner:string;email:string;phone:string;website:string;hours:string;identifier:string;tinNumber:string;
 registered:boolean;location:LocationDisclosure;branches:LocationDisclosure[];plan:'Basic'|'Plus'|'Pro';annual:boolean;
};
type Slot={key:IntakeAsset;mime:string;bytes:number};
const keys: IntakeAsset[]=['logo','cover','proof','tin','portrait'];
const ext:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','application/pdf':'pdf'};
const bucket='br-v2-private-intake';
type Reply={ok:boolean;status:string;applicationId?:string;ownerId?:string;uploaded?:IntakeAsset[]};
async function request(body:unknown):Promise<Reply>{
 const r=await fetch('/api/registration/v2/intake',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});
 const data=await r.json() as Reply;
 if(!r.ok||data.ok!==true)throw new Error(data.status||'INTAKE_UNAVAILABLE');
 return data;
}
export async function submitPrivateRegistration(payload:IntakePayload,files:Record<IntakeAsset,File|null>,applicationId:string,onProgress:(status:string)=>void){
 const slots:Slot[]=keys.flatMap(key=>{const file=files[key];return file?[{key,mime:file.type,bytes:file.size}]:[];});
 if(!files.proof||slots.some(s=>!ext[s.mime]||s.bytes<1||s.bytes>10485760))throw new Error('INVALID_FILES');
 onProgress('Preparing secure application…');
 const begun=await request({action:'begin',applicationId,payload,slots});
 if(begun.applicationId!==applicationId||!begun.ownerId)throw new Error('INTAKE_UNAVAILABLE');
 if(begun.status==='RECEIVED')return;
 const uploaded=new Set(begun.uploaded??[]);
 for(const s of slots){
  if(uploaded.has(s.key))continue;
  onProgress('Uploading '+s.key+'…');
  const path=begun.ownerId+'/'+applicationId+'/'+s.key+'.'+ext[s.mime];
  const {error}=await supabase.storage.from(bucket).upload(path,files[s.key]!,{contentType:s.mime,upsert:false});
  if(error)throw new Error('UPLOAD_INCOMPLETE');
 }
 onProgress('Confirming receipt…');
 const done=await request({action:'finish',applicationId});
 if(done.status!=='RECEIVED')throw new Error('INTAKE_INCOMPLETE');
}
