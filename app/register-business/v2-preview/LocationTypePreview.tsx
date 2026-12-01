'use client';
import {useEffect,useRef,useState} from 'react';
import {PROVINCES,districtsFor} from '@/lib/registration/v2-address';
import {SRI_LANKAN_DISTRICTS} from '@/lib/businessPinFallback';
import {emptyArea,validateAreaPreview,type AreaPreview,type PreviewKind} from '@/lib/registration/v2-location-types';
import {areaDisclosure,type LocationDisclosure} from '@/lib/registration/v2-location-privacy';
const text={
 en:{home:'Home-based business — your exact home address stays private. Use a fictional town in this preview; no home pin or street address is requested.',online:'Online business — no physical address or map pin required.',service:'Service-area business — select the districts you serve. Coverage is not a shop location.',province:'Province',district:'District',town:'Sample town / village',choose:'Select',coverage:'Service districts',ackHome:'I understand that only a broad area may be published after approval.',ackOnline:'I confirm this business operates online only.',ackService:'I confirm these are sample service areas, not physical branches.',valid:'Location type ready for preview',invalid:'Complete the required selection and confirmation.'},
 ta:{home:'வீட்டிலிருந்து வணிகம் — சரியான வீட்டு முகவரி தனிப்பட்டது. மாதிரி நகரத்தை மட்டும் உள்ளிடுக; வீட்டு முகவரி அல்லது வரைபடக் குறி தேவையில்லை.',online:'இணைய வணிகம் — நேரடி முகவரி அல்லது வரைபடக் குறி தேவையில்லை.',service:'சேவைப் பகுதி — சேவை வழங்கும் மாவட்டங்களைத் தேர்வு செய்க. இவை கடை அமைவிடங்கள் அல்ல.',province:'மாகாணம்',district:'மாவட்டம்',town:'மாதிரி நகரம் / கிராமம்',choose:'தேர்வு செய்க',coverage:'சேவை மாவட்டங்கள்',ackHome:'அனுமதிக்குப் பிறகு பொதுவான பகுதி மட்டும் வெளியிடப்படலாம் என்பதைப் புரிந்துகொண்டேன்.',ackOnline:'இந்த வணிகம் இணையத்தில் மட்டும் இயங்குவதை உறுதிசெய்கிறேன்.',ackService:'இவை மாதிரி சேவைப் பகுதிகள்; நேரடி கிளைகள் அல்ல என்பதை உறுதிசெய்கிறேன்.',valid:'முன்னோட்டத்திற்கான இட வகை தயாராக உள்ளது',invalid:'தேவையான தேர்வுகளையும் உறுதிப்படுத்தலையும் முடிக்கவும்.'},
 si:{home:'නිවසේ ව්‍යාපාරය — නිවසේ නිශ්චිත ලිපිනය පෞද්ගලිකයි. ආදර්ශ නගරයක් පමණක් ඇතුළත් කරන්න; නිවසේ ලිපිනය හෝ සිතියම් සලකුණ අවශ්‍ය නැත.',online:'මාර්ගගත ව්‍යාපාරය — භෞතික ලිපිනයක් හෝ සිතියම් සලකුණක් අවශ්‍ය නැත.',service:'සේවා ප්‍රදේශය — සේවා සපයන දිස්ත්‍රික්ක තෝරන්න. ඒවා වෙළඳසැල් ස්ථාන නොවේ.',province:'පළාත',district:'දිස්ත්‍රික්කය',town:'ආදර්ශ නගරය / ගම',choose:'තෝරන්න',coverage:'සේවා දිස්ත්‍රික්ක',ackHome:'අනුමැතියෙන් පසු පොදු ප්‍රදේශය පමණක් ප්‍රකාශ කළ හැකි බව තේරුම් ගතිමි.',ackOnline:'මෙම ව්‍යාපාරය මාර්ගගතව පමණක් ක්‍රියා කරන බව තහවුරු කරමි.',ackService:'මේවා ආදර්ශ සේවා ප්‍රදේශ මිස භෞතික ශාඛා නොවන බව තහවුරු කරමි.',valid:'පෙරදසුන සඳහා ස්ථාන වර්ගය සූදානම්',invalid:'අවශ්‍ය තේරීම් සහ තහවුරු කිරීම සම්පූර්ණ කරන්න.'}
} as const;
export default function LocationTypePreview({lang,kind,onValidChange,onDisclosureChange}:{lang:keyof typeof text;kind:Exclude<PreviewKind,'physical'>;onValidChange:(v:boolean)=>void;onDisclosureChange?:(value:LocationDisclosure|null)=>void}){
 const t=text[lang], [area,setArea]=useState<AreaPreview>(emptyArea);
 const disclosure=areaDisclosure(kind,area);
 const valid=validateAreaPreview(kind,area)&&disclosure!==null;
 const disclosureCallback=useRef(onDisclosureChange);disclosureCallback.current=onDisclosureChange;
 useEffect(()=>{disclosureCallback.current?.(areaDisclosure(kind,area));},[kind,area]);
 useEffect(()=>{onValidChange(valid)},[valid,onValidChange]);
 function edit(patch:Partial<AreaPreview>){setArea(old=>({...old,...patch,acknowledged:false}));}
 const field='block w-full rounded-lg border border-neutral-300 bg-white p-2';
 return <section className="space-y-4 rounded-lg border border-neutral-200 p-4">
 <p className="text-sm">{t[kind]}</p>
 {kind==='home'&&<div className="grid gap-3 sm:grid-cols-2">
 <label className="space-y-1 text-sm">{t.province}<select aria-label={t.province} className={field} value={area.province} onChange={e=>edit({province:e.target.value,district:'',locality:''})}><option value="">{t.choose}</option>{Object.keys(PROVINCES).map(p=><option key={p}>{p}</option>)}</select></label>
 <label className="space-y-1 text-sm">{t.district}<select aria-label={t.district} className={field} disabled={!area.province} value={area.district} onChange={e=>edit({district:e.target.value,locality:''})}><option value="">{t.choose}</option>{districtsFor(area.province).map(d=><option key={d}>{d}</option>)}</select></label>
 <label className="space-y-1 text-sm sm:col-span-2">{t.town}<input aria-label={t.town} className={field} maxLength={100} value={area.locality} onChange={e=>edit({locality:e.target.value})}/></label></div>}
 {kind==='service'&&<fieldset><legend className="mb-2 text-sm font-medium">{t.coverage} ({area.coverage.length})</legend><div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">{SRI_LANKAN_DISTRICTS.map(d=><label key={d} className="flex items-center gap-2 rounded border border-neutral-200 p-2 text-sm"><input type="checkbox" className="accent-orange-600" checked={area.coverage.includes(d)} onChange={e=>edit({coverage:e.target.checked?[...area.coverage,d]:area.coverage.filter(x=>x!==d)})}/>{d}</label>)}</div></fieldset>}
 <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 accent-orange-600" checked={area.acknowledged} onChange={e=>setArea(old=>({...old,acknowledged:e.target.checked}))}/>{kind==='home'?t.ackHome:kind==='online'?t.ackOnline:t.ackService}</label>
 <p role="status" className="text-sm font-medium">{valid?t.valid:t.invalid}</p>
 {disclosure&&<div className="rounded-lg bg-neutral-50 p-3 text-xs"><p className="font-medium">{({en:"Sample public location (not published)",ta:"மாதிரி பொது இடம் (வெளியிடப்படவில்லை)",si:"ආදර්ශ පොදු ස්ථානය (ප්‍රකාශ කර නැත)"})[lang]}</p>{disclosure.kind==="home"&&<p>{disclosure.district}</p>}{disclosure.kind==="service"&&<p>{disclosure.districts.join(", ")}</p>}{disclosure.kind==="online"&&<p>{t.online}</p>}</div>}
 </section>;
}
