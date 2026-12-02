'use client';
import {useState} from 'react';
import {supabase} from '@/lib/supabaseClient';
type Summary={id:string;name:string;category:string;registered:boolean;receivedAt:string;decision:string|null};
type Detail={id:string;payload:Record<string,unknown>;slots:{key:string;mime:string;bytes:number}[];decision:string|null;scanReport?:{status:string;score:number;maxScore:number;official_verification:string;documents?:{family:string;status:string;reason:string;checks?:Record<string,string>}[]}|null};
const fieldLabels:Record<string,string>={business:'Business name',category:'Category',description:'Description',owner:'Contact name',email:'Email',phone:'Phone',website:'Website',hours:'Hours',identifier:'BR / NIC reference',tinNumber:'TIN',plan:'Requested plan',annual:'Annual preference',registered:'Registered business',location:'Location',branches:'Branch locations'};
const decisionLabels:Record<string,string>={EVIDENCE_REVIEWED:'Evidence reviewed',CORRECTION_REQUIRED:'Correction required'};
export default function PrivateRegistrationReview(){
 const [open,setOpen]=useState(false),[items,setItems]=useState<Summary[]>([]),[detail,setDetail]=useState<Detail|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[loaded,setLoaded]=useState(false);
 async function load(more=false){
  if(busy)return;setBusy(true);setMessage('');setDetail(null);
  try{
   const last=more?items.at(-1):null;
   const {data,error}=await supabase.rpc('slbi_br_v2_staff_list',{p_after:last?.receivedAt??null,p_after_id:last?.id??null});
   if(error||!Array.isArray(data))throw Error('unavailable');
   setItems(old=>more?[...old,...data]:data);setLoaded(true);
   if(more&&!data.length)setMessage('No more applications.');
  }catch{setMessage('Private registration review is unavailable.');}finally{setBusy(false);}
 }
 async function inspect(id:string){
  if(busy)return;setBusy(true);setMessage('');setDetail(null);
  try{const {data,error}=await supabase.rpc('slbi_br_v2_staff_detail',{p_id:id});if(error||!data||data.id!==id)throw Error('unavailable');setDetail(data);}
  catch{setMessage('Application unavailable.');}finally{setBusy(false);}
 }
 async function download(key:string){
  if(!detail||busy)return;setBusy(true);setMessage('');
  try{
   const {data:path,error}=await supabase.rpc('slbi_br_v2_staff_object',{p_id:detail.id,p_key:key});
   if(error||typeof path!=='string')throw Error('unavailable');
   const {data:file,error:downloadError}=await supabase.storage.from('br-v2-private-intake').download(path);
   if(downloadError||!file||file.size>10485760)throw Error('unavailable');
   const url=URL.createObjectURL(new Blob([file],{type:'application/octet-stream'}));
   const a=document.createElement('a');a.href=url;a.download='untrusted-'+key+'.bin';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{setMessage('Document download failed.');}finally{setBusy(false);}
 }
 async function record(decision:'EVIDENCE_REVIEWED'|'CORRECTION_REQUIRED'){
  if(!detail||detail.decision||busy)return;
  if(!window.confirm('Record this evidence review decision? This does not approve or publish a business.'))return;
  setBusy(true);setMessage('');
  try{
   const {data,error}=await supabase.rpc('slbi_br_v2_staff_record_review',{p_id:detail.id,p_decision:decision});
   if(error||data!==true)throw Error('unavailable');
   setItems(old=>old.map(i=>i.id===detail.id?{...i,decision}:i));setDetail({...detail,decision});setMessage('Review recorded. No business was approved or published.');
  }catch{setMessage('Review not recorded. Refresh the application.');}finally{setBusy(false);}
 }
 return <section className="rounded-lg border border-gray-200 bg-white p-4 text-sm">
 <button type="button" className="flex w-full items-center justify-between font-medium" aria-expanded={open} onClick={()=>{setOpen(v=>!v);setDetail(null);setItems([]);setLoaded(false);setMessage('');}}>Registration V2 applications <span>{open?'−':'+'}</span></button>
 {open&&<div className="mt-3 space-y-3 border-t pt-3"><p className="text-xs text-gray-600">Private evidence intake. Review only; publication, billing and AI are separate. Files are untrusted and must be security-scanned before opening.</p>
 <button type="button" disabled={busy} className="rounded border px-3 py-2" onClick={()=>void load()}>{busy?'Loading…':'Load applications'}</button>
 {loaded&&!items.length&&<p>No received applications.</p>}
 {items.map(i=><div className="flex flex-wrap items-center justify-between gap-2 rounded border p-3" key={i.id}><div><strong>{i.name}</strong><p className="text-xs text-gray-600">{i.category} · {i.decision?decisionLabels[i.decision]:'Received'}</p></div><button className="rounded border px-3 py-2" disabled={busy} onClick={()=>void inspect(i.id)} type="button">Review details</button></div>)}
 {items.length>=25&&<button type="button" disabled={busy} onClick={()=>void load(true)} className="rounded border px-3 py-2">Load more</button>}
 {detail&&<div className="space-y-3 rounded border p-4"><div className="flex justify-between"><strong>Private application</strong><button type="button" onClick={()=>setDetail(null)}>Close</button></div>
 <dl className="grid gap-3 sm:grid-cols-2">{Object.entries(fieldLabels).map(([k,label])=><div key={k} className="min-w-0"><dt className="text-xs text-gray-500">{label}</dt><dd className="break-words whitespace-pre-wrap">{typeof detail.payload[k]==='object'?JSON.stringify(detail.payload[k]):String(detail.payload[k]??'—')}</dd></div>)}</dl>
 {detail.scanReport&&<section className="space-y-2 rounded-lg border p-3"><strong>Document AI — field consistency</strong><p>Matched checks: {detail.scanReport.score} / {detail.scanReport.maxScore}</p><p className="text-xs text-gray-600">Official authenticity not verified. Identity, ownership and final approval require staff review.</p>{detail.scanReport.documents?.map((d,i)=><div key={i} className="rounded border p-2"><p>{d.family} · {d.status}</p>{Object.entries(d.checks??{}).map(([key,value])=><p key={key} className="text-xs">{key.replaceAll("_"," ")}: {value}</p>)}</div>)}</section>}
 <p className="text-xs text-gray-600">Unscanned files are downloaded as binary attachments, not displayed inline.</p>
 <div className="flex flex-wrap gap-2">{detail.slots.map(s=><button type="button" key={s.key} disabled={busy} className="rounded border px-3 py-2" onClick={()=>void download(s.key)}>{s.key} · {Math.ceil(s.bytes/1024)} KB</button>)}</div>
 {detail.decision?<p>{decisionLabels[detail.decision]}</p>:<div className="flex flex-wrap gap-2"><button type="button" disabled={busy} className="rounded border px-3 py-2" onClick={()=>void record('CORRECTION_REQUIRED')}>Record correction required</button><button type="button" disabled={busy} className="rounded border px-3 py-2" onClick={()=>void record('EVIDENCE_REVIEWED')}>Record evidence reviewed</button></div>}</div>}
 <p role="status" className="text-xs text-gray-600">{message}</p></div>}
 </section>;
}
