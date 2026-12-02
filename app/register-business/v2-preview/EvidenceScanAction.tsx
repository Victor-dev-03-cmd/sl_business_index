'use client';
import {useRef,useState} from 'react';
type Lang='en'|'ta'|'si';
type ScanReport={status:string;canSubmit:boolean;score:number;maxScore:number};
const copy={
 en:{verify:'Verify documents',scan:'Scanning documents…',ready:'Document checks complete',manual:'Final identity and ownership review by admin.',submit:'Send to admin review',send:'Sending…',correction:'Check your document and entered details, then retry.',unavailable:'Verification unavailable. Please retry.',score:'Matched checks',received:'Sent for admin review'},
 ta:{verify:'ஆவணங்களைச் சரிபார்க்கவும்',scan:'ஆவணங்கள் பரிசோதிக்கப்படுகின்றன…',ready:'ஆவணச் சரிபார்ப்பு முடிந்தது',manual:'இறுதி அடையாளம் மற்றும் உரிமை மீளாய்வு நிர்வாகியால் செய்யப்படும்.',submit:'நிர்வாக மீளாய்வுக்கு அனுப்புக',send:'அனுப்பப்படுகிறது…',correction:'ஆவணத்தையும் உள்ளிட்ட விவரங்களையும் திருத்தி மீண்டும் முயற்சிக்கவும்.',unavailable:'சரிபார்ப்பு கிடைக்கவில்லை. மீண்டும் முயற்சிக்கவும்.',score:'பொருந்திய சரிபார்ப்புகள்',received:'நிர்வாக மீளாய்வுக்கு அனுப்பப்பட்டது'},
 si:{verify:'ලේඛන පරීක්ෂා කරන්න',scan:'ලේඛන පරීක්ෂා කරමින්…',ready:'ලේඛන පරීක්ෂාව සම්පූර්ණයි',manual:'අවසන් අනන්‍යතා සහ හිමිකම් සමාලෝචනය පරිපාලක විසින් සිදු කරයි.',submit:'පරිපාලක සමාලෝචනයට යවන්න',send:'යවමින්…',correction:'ලේඛනය සහ ඇතුළත් කළ විස්තර පරීක්ෂා කර නැවත උත්සාහ කරන්න.',unavailable:'පරීක්ෂාව ලබාගත නොහැක. නැවත උත්සාහ කරන්න.',score:'ගැළපෙන පරීක්ෂා',received:'පරිපාලක සමාලෝචනයට යවන ලදී'}
};
// Integration candidate only. Parent must key this by server application/revision,
// lock edits while a scan runs, and invalidate receipt on any changed evidence.
// scan and submit must use authenticated, receipt-gated server endpoints.
export default function EvidenceScanAction({lang,ready,scan,submit}:{lang:Lang;ready:boolean;scan:()=>Promise<ScanReport>;submit:()=>Promise<void>}){
 const t=copy[lang],lock=useRef(false);
 const [state,setState]=useState<'idle'|'scanning'|'matched'|'correction'|'unavailable'|'sending'|'received'>('idle');
 const [score,setScore]=useState<{score:number;maxScore:number}|null>(null);
 async function run(){
  if(lock.current||!ready)return;lock.current=true;setScore(null);setState('scanning');
  try{const r=await scan();if(r.status==='READY_FOR_ADMIN_REVIEW'&&r.canSubmit===true&&Number.isSafeInteger(r.score)&&Number.isSafeInteger(r.maxScore)&&r.maxScore>0&&r.score>=0&&r.score<=r.maxScore){setScore({score:r.score,maxScore:r.maxScore});setState('matched');}else setState(r.status==='CORRECTION_REQUIRED'?'correction':'unavailable');}
  catch{setState('unavailable');}finally{lock.current=false;}
 }
 async function send(){
  if(lock.current||state!=='matched')return;lock.current=true;setState('sending');
  try{await submit();setState('received');}catch{setState('matched');}finally{lock.current=false;}
 }
 const pending=state==='scanning'||state==='sending';
 return <section className="br-evidence-scan space-y-3 rounded-xl border border-neutral-200 p-4" aria-busy={pending}>
 {state==='scanning'&&<div className="br-scan-visual" aria-hidden="true"><div className="br-scan-sheet"><i/><i/><i/><span/></div></div>}
 <div role="status" aria-live="polite" className="text-sm">
 {state==='scanning'?t.scan:state==='matched'||state==='sending'?t.ready:state==='correction'?t.correction:state==='unavailable'?t.unavailable:state==='received'?t.received:''}
 </div>
 {score&&<p className="text-sm">{t.score}: {score.score} / {score.maxScore}. {t.manual}</p>}
 {state!=='received'&&(state==='matched'||state==='sending'?<button type="button" className="br-control br-primary" disabled={pending} onClick={()=>void send()}>{pending?t.send:t.submit}</button>:<button type="button" className="br-control br-primary" disabled={!ready||pending} onClick={()=>void run()}>{state==='scanning'?t.scan:t.verify}</button>)}
 </section>;
}
