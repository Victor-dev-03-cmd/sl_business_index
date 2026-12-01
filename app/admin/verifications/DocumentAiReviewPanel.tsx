'use client';
import {useState} from 'react';
import type {ReviewPreview} from '@/lib/document-ai/admin-review-preview.mjs';

const labels:Record<string,string>={CORRECTION_REQUIRED:'Correction required',MANUAL_REVIEW_READY:'Ready for human review',EVIDENCE_INCOMPLETE:'Evidence incomplete',ANALYSIS_PENDING:'Analysis pending',MANUAL_REVIEW:'Manual review',CAPTURE_QUALITY:'Capture the whole document clearly',RULE_REVIEW_REQUIRED:'Document rules need human review',ANALYSIS_CANDIDATE_ONLY:'Analysis candidate only'};
export default function DocumentAiReviewPanel(){
 const [open,setOpen]=useState(false),[data,setData]=useState<ReviewPreview|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState(false);
 async function load(){
  setLoading(true);setError(false);setData(null);
  try{
   const res=await fetch('/api/admin/document-ai/review-preview',{cache:'no-store',credentials:'same-origin'});
   if(!res.ok)throw new Error('Unavailable');
   const result=await res.json() as ReviewPreview;
   if(result.status!=='SYNTHETIC_PREVIEW'||result.can_approve!==false||result.provider_dispatch!==false||!Array.isArray(result.examples))throw new Error('Unavailable');
   setData(result);
  }catch{setError(true);}finally{setLoading(false);}
 }
 return <section className="rounded-lg border border-gray-200 bg-white p-4">
 <button type="button" aria-expanded={open} aria-controls="document-ai-review-preview" onClick={()=>setOpen(v=>!v)} className="flex w-full items-center justify-between gap-3 text-left text-sm font-medium text-gray-900">
 <span>Document AI <span className="ml-2 text-xs font-normal text-gray-500">Synthetic preview</span></span><span aria-hidden="true">{open?'−':'+'}</span>
 </button>
 {open&&<div id="document-ai-review-preview" className="mt-3 space-y-3 border-t border-gray-100 pt-3 text-sm">
 <p className="text-gray-600">Fictional examples only. No customer documents, AI calls or approval actions. Existing manual verification is unchanged.</p>
 <button type="button" disabled={loading} onClick={load} className="rounded border border-gray-300 px-3 py-2 text-xs font-medium disabled:opacity-50">{loading?'Loading…':data?'Refresh examples':'Load sample review'}</button>
 <div aria-live="polite">
 {error&&<p role="alert" className="text-gray-700">Preview unavailable. Sign in as authorized staff and try again.</p>}
 {data&&<div className="space-y-2">{data.examples.map(item=><div key={item.label} className="rounded border border-gray-200 p-3">
 <div className="flex flex-wrap items-center justify-between gap-2"><strong>{item.label}</strong><span className="text-xs text-gray-600">{labels[item.status]??'Manual review'}</span></div>
 {item.documents.map(d=><p key={d.family} className="mt-1 text-xs text-gray-600">{d.family}: {labels[d.feedback]??'Human review required'}</p>)}
 {item.missing_families.length>0&&<p className="mt-1 text-xs text-gray-600">Missing: {item.missing_families.join(', ')}</p>}
 </div>)}</div>}
 </div><p className="text-xs text-gray-500">Official verification not performed. Final decision remains with an authorized administrator.</p>
 </div>}
 </section>;
}
