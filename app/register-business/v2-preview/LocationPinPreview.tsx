'use client';
import {useEffect,useRef,useState} from 'react';
import dynamic from 'next/dynamic';
import {requestPreciseLocation} from '@/lib/location/precise-geolocation';
import {gpsCandidate,manualCandidate,confirmCandidate,type Pin} from '@/lib/registration/v2-location';
import {PROVINCES,districtsFor,addressArea,invalidateConfirmation,validateAddress,type AddressFields} from '@/lib/registration/v2-address';
import {physicalDisclosure,type LocationDisclosure} from '@/lib/registration/v2-location-privacy';
const disclosureLabels={en:'I agree that this sample business address and pin would be public after approval.',ta:'அனுமதிக்குப் பிறகு இந்த மாதிரி வணிக முகவரியும் வரைபட இடமும் பொதுவாகக் காட்டப்படலாம் என்பதை ஏற்கிறேன்.',si:'අනුමැතියෙන් පසු මෙම ආදර්ශ ව්‍යාපාර ලිපිනය හා සිතියම් සලකුණ පොදු විය හැකි බව පිළිගනිමි.'};
const addressLabels={
 en:{province:'Province',district:'District',locality:'Town / village / city',address:'Sample physical address',choose:'Select',hint:'Enter fictional business details only. Locality is entered manually, not verified by a geocoder.',invalid:'Choose a matching province and district, enter a readable town and physical address, and confirm the pin.',valid:'Sample address and pin confirmed',edit:'Changing any address field requires confirmation again.'},
 ta:{province:'மாகாணம்',district:'மாவட்டம்',locality:'நகரம் / கிராமம்',address:'மாதிரி வணிக முகவரி',choose:'தேர்வு செய்க',hint:'கற்பனையான வணிக விவரங்களை மட்டும் உள்ளிடுக. இடப்பெயர் கைமுறையாக உள்ளிடப்படுகிறது; இது சரிபார்க்கப்பட்ட முகவரி அல்ல.',invalid:'சரியான மாகாணம், மாவட்டம், நகரம் மற்றும் முகவரியை உள்ளிட்டு வரைபட இடத்தை உறுதிசெய்க.',valid:'மாதிரி முகவரியும் இடமும் உறுதிசெய்யப்பட்டன',edit:'முகவரியை மாற்றினால் மீண்டும் உறுதிசெய்ய வேண்டும்.'},
 si:{province:'පළාත',district:'දිස්ත්‍රික්කය',locality:'නගරය / ගම',address:'ආදර්ශ ව්‍යාපාර ලිපිනය',choose:'තෝරන්න',hint:'කල්පිත ව්‍යාපාර විස්තර පමණක් ඇතුළත් කරන්න. ප්‍රදේශය අතින් ඇතුළත් කරයි; භූ කේතනයෙන් තහවුරු කර නැත.',invalid:'ගැළපෙන පළාත, දිස්ත්‍රික්කය, නගරය සහ ලිපිනය ඇතුළත් කර සිතියම් සලකුණ තහවුරු කරන්න.',valid:'ආදර්ශ ලිපිනය සහ සලකුණ තහවුරු කර ඇත',edit:'ලිපිනය වෙනස් කළ විට නැවත තහවුරු කරන්න.'}
} as const;

const Map=dynamic(()=>import('@/components/LeafletMap'),{ssr:false});
const labels={
 en:{open:'Open interactive map',gps:'Use device GPS',busy:'Locating…',confirm:'Confirm sample pin',clear:'Clear pin',help:'Click the map or drag the marker. GPS is optional. Do not select a private home address in this preview.',privacy:'Map tiles are requested from OpenStreetMap; the map area is shared with that provider. Nothing is saved or submitted by SLBI.',error:'Location unavailable or inaccurate. Select a pin manually.',invalid:'Choose a pin within Sri Lanka.',ready:'Pin confirmed for preview only',pending:'Confirm the selected pin',empty:'No pin selected'},
 ta:{open:'ஊடாடும் வரைபடத்தைத் திறக்க',gps:'சாதன GPS பயன்படுத்துக',busy:'இடம் தேடப்படுகிறது…',confirm:'மாதிரி இடத்தை உறுதிசெய்க',clear:'இடத்தை நீக்குக',help:'வரைபடத்தில் அழுத்தவும் அல்லது குறியை நகர்த்தவும். GPS விருப்பமானது. இந்த முன்னோட்டத்தில் தனிப்பட்ட வீட்டு முகவரியைத் தேர்வு செய்ய வேண்டாம்.',privacy:'வரைபடப் படங்கள் OpenStreetMap இலிருந்து பெறப்படும்; வரைபடப் பகுதி அந்தச் சேவையுடன் பகிரப்படும். SLBI எதையும் சேமிக்கவோ சமர்ப்பிக்கவோ செய்யாது.',error:'GPS கிடைக்கவில்லை அல்லது துல்லியம் குறைவு. வரைபடத்தில் இடத்தைத் தேர்வு செய்க.',invalid:'இலங்கைக்குள் ஒரு இடத்தைத் தேர்வு செய்க.',ready:'முன்னோட்டத்திற்கான இடம் உறுதி செய்யப்பட்டது',pending:'தேர்ந்தெடுத்த இடத்தை உறுதிசெய்க',empty:'இடம் தேர்வு செய்யப்படவில்லை'},
 si:{open:'අන්තර්ක්‍රියාකාරී සිතියම විවෘත කරන්න',gps:'උපාංග GPS භාවිත කරන්න',busy:'ස්ථානය සොයමින්…',confirm:'ආදර්ශ ස්ථානය තහවුරු කරන්න',clear:'ස්ථානය ඉවත් කරන්න',help:'සිතියම ඔබන්න හෝ සලකුණ ගෙනයන්න. GPS විකල්පයි. මෙම පෙරදසුනේ පෞද්ගලික නිවසේ ලිපිනය තෝරන්න එපා.',privacy:'සිතියම් ටයිල් OpenStreetMap වෙතින් ලබාගන්නා අතර සිතියම් ප්‍රදේශය එම සේවාව සමඟ බෙදාගැනේ. SLBI කිසිවක් සුරකින්නේ හෝ යොමු කරන්නේ නැත.',error:'GPS නොලැබේ හෝ නිරවද්‍යතාව අඩුයි. සිතියමෙන් ස්ථානය තෝරන්න.',invalid:'ශ්‍රී ලංකාව තුළ ස්ථානයක් තෝරන්න.',ready:'පෙරදසුන සඳහා ස්ථානය තහවුරු කර ඇත',pending:'තෝරාගත් ස්ථානය තහවුරු කරන්න',empty:'ස්ථානයක් තෝරා නැත'}
};
const button='rounded-lg border border-neutral-300 px-3 py-2 text-sm font-medium disabled:opacity-50';
export default function LocationPinPreview({lang,onValidChange,onDisclosureChange,live=false}:{lang:keyof typeof labels;onValidChange:(valid:boolean)=>void;onDisclosureChange?:(value:LocationDisclosure|null)=>void;live?:boolean}){
 const t=live?{...labels[lang],confirm:({en:'Confirm location',ta:'இடத்தை உறுதிப்படுத்துக',si:'ස්ථානය තහවුරු කරන්න'})[lang],ready:({en:'Location confirmed',ta:'இடம் உறுதி செய்யப்பட்டது',si:'ස්ථානය තහවුරු විය'})[lang],help:({en:'Select your business entrance. Do not select a private home address.',ta:'வணிக நுழைவாயிலைத் தேர்வு செய்க. தனிப்பட்ட வீட்டு முகவரியைத் தேர்வு செய்ய வேண்டாம்.',si:'ව්‍යාපාර පිවිසුම තෝරන්න. පෞද්ගලික නිවසේ ලිපිනය තෝරන්න එපා.'})[lang],privacy:({en:'Map tiles share the selected area with OpenStreetMap. Your application is submitted privately.',ta:'வரைபடப் பகுதி OpenStreetMap உடன் பகிரப்படும். விண்ணப்பம் தனிப்பட்ட முறையில் சமர்ப்பிக்கப்படும்.',si:'සිතියම් ප්‍රදේශය OpenStreetMap සමඟ බෙදාගැනේ. අයදුම්පත පෞද්ගලිකව යොමු වේ.'})[lang]}:labels[lang], [opened,setOpened]=useState(false),[pin,setPin]=useState<Pin|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState<'error'|'invalid'|null>(null);
 const at=live?{...addressLabels[lang],address:({en:'Physical business address',ta:'வணிக முகவரி',si:'ව්‍යාපාර ලිපිනය'})[lang],hint:({en:'Enter the actual business address; confirm its location on the map.',ta:'உண்மையான வணிக முகவரியை உள்ளிட்டு வரைபடத்தில் உறுதிப்படுத்துக.',si:'ව්‍යාපාර ලිපිනය ඇතුළත් කර සිතියමෙන් තහවුරු කරන්න.'})[lang],valid:t.ready}:addressLabels[lang];
 const [fields,setFields]=useState<AddressFields>({province:'',district:'',locality:'',address:''});
 const [consent,setConsent]=useState(false);
 const disclosure=physicalDisclosure(fields,pin,consent);
 const valid=disclosure!==null;
 const disclosureCallback=useRef(onDisclosureChange);disclosureCallback.current=onDisclosureChange;
 useEffect(()=>{disclosureCallback.current?.(physicalDisclosure(fields,pin,consent));},[fields,pin,consent]);
 const canConfirm=pin!==null&&validateAddress(fields,confirmCandidate(pin))===null;
 useEffect(()=>{onValidChange(valid);},[valid,onValidChange]);
 function edit(patch:Partial<AddressFields>){setConsent(false);setFields(old=>({...old,...patch}));setPin(old=>invalidateConfirmation(old));}
 const controller=useRef<AbortController|null>(null);
 useEffect(()=>()=>controller.current?.abort(),[]);
 function cancel(){controller.current?.abort();controller.current=null;setBusy(false);}
 function manual(lat:number,lng:number){setConsent(false);cancel();try{setPin(manualCandidate(lat,lng));setError(null);}catch{setPin(null);setError('invalid');}}
 async function gps(){setConsent(false);cancel();const c=new AbortController();controller.current=c;setBusy(true);setError(null);setPin(null);try{const fix=await requestPreciseLocation({signal:c.signal});if(controller.current!==c||c.signal.aborted)return;setPin(gpsCandidate(fix));}catch{if(controller.current===c&&!c.signal.aborted)setError('error');}finally{if(controller.current===c){controller.current=null;setBusy(false);}}}
 return <div className="space-y-3 rounded-lg border border-neutral-200 p-4">
 <p className="text-sm">{at.hint}</p>
 <div className="grid gap-3 sm:grid-cols-2">
 <label className="space-y-1 text-sm">{at.province}<select aria-label={at.province} className="block w-full rounded-lg border border-neutral-300 bg-white p-2" value={fields.province} onChange={e=>edit({province:e.target.value,district:''})}><option value="">{at.choose}</option>{Object.keys(PROVINCES).map(p=><option key={p}>{p}</option>)}</select></label>
 <label className="space-y-1 text-sm">{at.district}<select aria-label={at.district} className="block w-full rounded-lg border border-neutral-300 bg-white p-2" value={fields.district} disabled={!fields.province} onChange={e=>edit({district:e.target.value})}><option value="">{at.choose}</option>{districtsFor(fields.province).map(d=><option key={d}>{d}</option>)}</select></label>
 <label className="space-y-1 text-sm">{at.locality}<input aria-label={at.locality} className="block w-full rounded-lg border border-neutral-300 bg-white p-2" value={fields.locality} maxLength={100} onChange={e=>edit({locality:e.target.value})}/></label>
 <label className="space-y-1 text-sm">{at.address}<textarea aria-label={at.address} className="block w-full rounded-lg border border-neutral-300 bg-white p-2" value={fields.address} maxLength={240} onChange={e=>edit({address:e.target.value})}/></label>
 </div>
 {addressArea(fields)&&<p className="text-xs text-neutral-600">{addressArea(fields)}</p>}
 <p className="text-xs text-neutral-600">{at.edit}</p>
 <p role="status" className="text-sm">{valid?at.valid:at.invalid}</p>
 <p className="text-sm">{t.help}</p><p className="text-xs text-neutral-600">{t.privacy}</p>
 {!opened?<button type="button" className={button} onClick={()=>setOpened(true)}>{t.open}</button>:<>
 <div className="flex flex-wrap gap-2"><button type="button" disabled={busy} className={button} onClick={()=>void gps()}>{busy?t.busy:t.gps}</button><button type="button" className={button} onClick={()=>{cancel();setConsent(false);setPin(null);setError(null);}}>{t.clear}</button></div>
 <Map centerLat={pin?.lat??7.8731} centerLng={pin?.lng??80.7718} zoom={pin?16:7} height="320px" tileProvider="osm" showUserLocation={false} enableClustering={false} draggableMarker={pin!==null} onMapClick={manual} onMarkerDragEnd={manual}/>
 {error&&<p role="alert" className="text-sm text-red-700">{t[error]}</p>}
 <p role="status" className="text-sm">{pin?(pin.confirmed?t.ready:t.pending):t.empty}</p>
 {pin?.confirmed&&<label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} className="mt-1 accent-orange-600"/>{live?({en:'I understand that this business address and pin may be published after approval.',ta:'அனுமதிக்குப் பிறகு வணிக முகவரியும் இடமும் வெளியிடப்படலாம் என்பதை ஏற்கிறேன்.',si:'අනුමැතියෙන් පසු ව්‍යාපාර ලිපිනය සහ ස්ථානය ප්‍රකාශ කළ හැකි බව පිළිගනිමි.'})[lang]:disclosureLabels[lang]}</label>}
 {pin&&<p className="text-xs tabular-nums">{pin.lat.toFixed(6)}, {pin.lng.toFixed(6)}{pin.accuracyMeters!==null?' · ±'+Math.round(pin.accuracyMeters)+' m':''}</p>}
 <button type="button" className={button+' bg-neutral-900 text-white'} disabled={!canConfirm||!pin||pin.confirmed||busy} onClick={()=>{if(pin)setPin(confirmCandidate(pin));}}>{t.confirm}</button>
 </>}
 </div>;
}
