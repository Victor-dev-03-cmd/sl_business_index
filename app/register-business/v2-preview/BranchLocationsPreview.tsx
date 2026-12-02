'use client';
import {useEffect,useRef,useState} from 'react';
import LocationPinPreview from './LocationPinPreview';
import type {LocationDisclosure} from '@/lib/registration/v2-location-privacy';
import {addBranch,branchSummary,type BranchPreview} from '@/lib/registration/v2-branches';
import {quote,type PlanId} from '@/lib/registration/v2-plans';
const text={
 en:{title:'Additional physical branches — sample',add:'Add sample branch',remove:'Remove',branch:'Branch',ready:'Confirmed',pending:'Not confirmed',limit:'Selected plan limit reached',over:'Reduce branches or choose a higher plan. Existing samples are not deleted automatically.',notice:'Sample locations only. No branch is created, published or billed.'},
 ta:{title:'கூடுதல் நேரடி கிளைகள் — மாதிரி',add:'மாதிரி கிளையைச் சேர்க்க',remove:'நீக்குக',branch:'கிளை',ready:'உறுதிசெய்யப்பட்டது',pending:'உறுதிசெய்யப்படவில்லை',limit:'திட்டத்தின் கிளை வரம்பு அடைந்தது',over:'கிளைகளைக் குறைக்கவும் அல்லது உயர்ந்த திட்டத்தைத் தேர்வு செய்யவும். மாதிரிகள் தானாக அழிக்கப்படாது.',notice:'மாதிரி இடங்கள் மட்டுமே. கிளை பதிவு, வெளியீடு அல்லது கட்டணம் நடைபெறாது.'},
 si:{title:'අමතර භෞතික ශාඛා — ආදර්ශ',add:'ආදර්ශ ශාඛාව එක් කරන්න',remove:'ඉවත් කරන්න',branch:'ශාඛාව',ready:'තහවුරු කර ඇත',pending:'තහවුරු කර නැත',limit:'සැලැස්මේ සීමාව ළඟා වී ඇත',over:'ශාඛා අඩු කරන්න හෝ ඉහළ සැලැස්මක් තෝරන්න. ආදර්ශ ස්වයංක්‍රීයව මකා නොදමයි.',notice:'ආදර්ශ ස්ථාන පමණි. ශාඛා ලියාපදිංචිය, ප්‍රකාශනය හෝ ගෙවීම් නැත.'}
} as const;
function BranchRow({lang,row,index,onChange,onRemove,onDisclosure,live}:{lang:keyof typeof text;live:boolean;row:BranchPreview;index:number;onChange:(id:string,v:boolean)=>void;onRemove:()=>void;onDisclosure:(id:string,v:LocationDisclosure|null)=>void}){
 const t=text[lang];
 const callback=useRef(onChange);callback.current=onChange;
 const stable=useRef((v:boolean)=>callback.current(row.id,v));
 const disclosure=useRef(onDisclosure);disclosure.current=onDisclosure;
 const stableDisclosure=useRef((v:LocationDisclosure|null)=>disclosure.current(row.id,v));
 return <section className="space-y-2 rounded-lg border p-3"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{t.branch} {index+1} · {row.confirmed?t.ready:t.pending}</h3><button type="button" className="rounded border px-3 py-1 text-sm" onClick={onRemove}>{t.remove}</button></div><LocationPinPreview live={live} lang={lang} onValidChange={stable.current} onDisclosureChange={stableDisclosure.current}/></section>;
}
export default function BranchLocationsPreview({lang,plan,onSummaryChange,onLocationsChange,live=false}:{lang:keyof typeof text;plan:PlanId;onSummaryChange?:(count:number,ready:boolean)=>void;onLocationsChange?:(locations:LocationDisclosure[])=>void;live?:boolean}){
 const t=live?{...text[lang],title:({en:'Additional physical branches',ta:'கூடுதல் கிளைகள்',si:'අමතර ශාඛා'})[lang],add:({en:'Add branch',ta:'கிளையைச் சேர்க்க',si:'ශාඛාව එක් කරන්න'})[lang],notice:({en:'Locations are submitted for review; no branch is published or billed yet.',ta:'இடங்கள் மீளாய்வுக்கு அனுப்பப்படும்; வெளியீடோ கட்டணமோ இப்போது இல்லை.',si:'ස්ථාන සමාලෝචනයට යොමු වේ; ප්‍රකාශනයක් හෝ ගෙවීමක් නැත.'})[lang]}:text[lang], [rows,setRows]=useState<BranchPreview[]>([]),sequence=useRef(0);
 const [locations,setLocations]=useState<Record<string,LocationDisclosure|null>>({});
 const locationCallback=useRef(onLocationsChange);locationCallback.current=onLocationsChange;
 useEffect(()=>{locationCallback.current?.(rows.flatMap(r=>locations[r.id]?[locations[r.id]!]:[]));},[rows,locations]);
 const summary=branchSummary(plan,rows), canAdd=quote(plan,false,rows.length+1).allowed;
 const callback=useRef(onSummaryChange);callback.current=onSummaryChange;
 const ready=summary.allowed&&summary.confirmed===summary.count;
 useEffect(()=>{callback.current?.(summary.count,ready);},[summary.count,ready]);
 return <section className="space-y-3 rounded-xl border border-neutral-200 bg-white p-4"><h3 className="text-sm font-semibold">{t.title}</h3><p className="text-sm">{t.notice}</p><p className="text-sm">{plan} · {summary.confirmed}/{summary.count} {t.ready}</p>
 {!summary.allowed&&<p role="alert" className="text-sm text-red-700">{t.over}</p>}
 {rows.map((row,index)=><BranchRow key={row.id} live={live} lang={lang} row={row} index={index} onChange={(id,v)=>setRows(old=>old.map(r=>r.id===id?{...r,confirmed:v}:r))} onDisclosure={(id,v)=>setLocations(old=>({...old,[id]:v}))} onRemove={()=>{setRows(old=>old.filter(r=>r.id!==row.id));setLocations(old=>{const next={...old};delete next[row.id];return next;});}}/>)}
 <button type="button" disabled={!canAdd} className="rounded-lg bg-neutral-900 px-4 py-3 text-sm text-white disabled:opacity-40" onClick={()=>{const id='sample-'+(++sequence.current);setRows(old=>quote(plan,false,old.length+1).allowed?addBranch(plan,old,id):old);}}>{canAdd?t.add:t.limit}</button></section>;
}
