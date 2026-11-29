'use client';
import {useEffect,useRef,useState} from 'react';
import dynamic from 'next/dynamic';
import {requestPreciseLocation} from '@/lib/location/precise-geolocation';
import {gpsCandidate,manualCandidate,confirmCandidate,type Pin} from '@/lib/registration/v2-location';
const Map=dynamic(()=>import('@/components/LeafletMap'),{ssr:false});
const labels={
 en:{open:'Open interactive map',gps:'Use device GPS',busy:'Locating…',confirm:'Confirm sample pin',clear:'Clear pin',help:'Click the map or drag the marker. GPS is optional. Do not select a private home address in this preview.',privacy:'Map tiles are requested from OpenStreetMap; the map area is shared with that provider. Nothing is saved or submitted by SLBI.',error:'Location unavailable or inaccurate. Select a pin manually.',invalid:'Choose a pin within Sri Lanka.',ready:'Pin confirmed for preview only',pending:'Confirm the selected pin',empty:'No pin selected'},
 ta:{open:'ஊடாடும் வரைபடத்தைத் திறக்க',gps:'சாதன GPS பயன்படுத்துக',busy:'இடம் தேடப்படுகிறது…',confirm:'மாதிரி இடத்தை உறுதிசெய்க',clear:'இடத்தை நீக்குக',help:'வரைபடத்தில் அழுத்தவும் அல்லது குறியை நகர்த்தவும். GPS விருப்பமானது. இந்த முன்னோட்டத்தில் தனிப்பட்ட வீட்டு முகவரியைத் தேர்வு செய்ய வேண்டாம்.',privacy:'வரைபடப் படங்கள் OpenStreetMap இலிருந்து பெறப்படும்; வரைபடப் பகுதி அந்தச் சேவையுடன் பகிரப்படும். SLBI எதையும் சேமிக்கவோ சமர்ப்பிக்கவோ செய்யாது.',error:'GPS கிடைக்கவில்லை அல்லது துல்லியம் குறைவு. வரைபடத்தில் இடத்தைத் தேர்வு செய்க.',invalid:'இலங்கைக்குள் ஒரு இடத்தைத் தேர்வு செய்க.',ready:'முன்னோட்டத்திற்கான இடம் உறுதி செய்யப்பட்டது',pending:'தேர்ந்தெடுத்த இடத்தை உறுதிசெய்க',empty:'இடம் தேர்வு செய்யப்படவில்லை'},
 si:{open:'අන්තර්ක්‍රියාකාරී සිතියම විවෘත කරන්න',gps:'උපාංග GPS භාවිත කරන්න',busy:'ස්ථානය සොයමින්…',confirm:'ආදර්ශ ස්ථානය තහවුරු කරන්න',clear:'ස්ථානය ඉවත් කරන්න',help:'සිතියම ඔබන්න හෝ සලකුණ ගෙනයන්න. GPS විකල්පයි. මෙම පෙරදසුනේ පෞද්ගලික නිවසේ ලිපිනය තෝරන්න එපා.',privacy:'සිතියම් ටයිල් OpenStreetMap වෙතින් ලබාගන්නා අතර සිතියම් ප්‍රදේශය එම සේවාව සමඟ බෙදාගැනේ. SLBI කිසිවක් සුරකින්නේ හෝ යොමු කරන්නේ නැත.',error:'GPS නොලැබේ හෝ නිරවද්‍යතාව අඩුයි. සිතියමෙන් ස්ථානය තෝරන්න.',invalid:'ශ්‍රී ලංකාව තුළ ස්ථානයක් තෝරන්න.',ready:'පෙරදසුන සඳහා ස්ථානය තහවුරු කර ඇත',pending:'තෝරාගත් ස්ථානය තහවුරු කරන්න',empty:'ස්ථානයක් තෝරා නැත'}
};
const button='rounded-lg border border-neutral-300 px-3 py-2 text-sm font-medium disabled:opacity-50';
export default function LocationPinPreview({lang}:{lang:keyof typeof labels}){
 const t=labels[lang], [opened,setOpened]=useState(false),[pin,setPin]=useState<Pin|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState<'error'|'invalid'|null>(null);
 const controller=useRef<AbortController|null>(null);
 useEffect(()=>()=>controller.current?.abort(),[]);
 function cancel(){controller.current?.abort();controller.current=null;setBusy(false);}
 function manual(lat:number,lng:number){cancel();try{setPin(manualCandidate(lat,lng));setError(null);}catch{setPin(null);setError('invalid');}}
 async function gps(){cancel();const c=new AbortController();controller.current=c;setBusy(true);setError(null);setPin(null);try{const fix=await requestPreciseLocation({signal:c.signal});if(controller.current!==c||c.signal.aborted)return;setPin(gpsCandidate(fix));}catch{if(controller.current===c&&!c.signal.aborted)setError('error');}finally{if(controller.current===c){controller.current=null;setBusy(false);}}}
 return <div className="space-y-3 rounded-lg border border-neutral-200 p-4">
 <p className="text-sm">{t.help}</p><p className="text-xs text-neutral-600">{t.privacy}</p>
 {!opened?<button type="button" className={button} onClick={()=>setOpened(true)}>{t.open}</button>:<>
 <div className="flex flex-wrap gap-2"><button type="button" disabled={busy} className={button} onClick={()=>void gps()}>{busy?t.busy:t.gps}</button><button type="button" className={button} onClick={()=>{cancel();setPin(null);setError(null);}}>{t.clear}</button></div>
 <Map centerLat={pin?.lat??7.8731} centerLng={pin?.lng??80.7718} zoom={pin?16:7} height="320px" tileProvider="osm" showUserLocation={false} enableClustering={false} draggableMarker={pin!==null} onMapClick={manual} onMarkerDragEnd={manual}/>
 {error&&<p role="alert" className="text-sm text-red-700">{t[error]}</p>}
 <p role="status" className="text-sm">{pin?(pin.confirmed?t.ready:t.pending):t.empty}</p>
 {pin&&<p className="text-xs tabular-nums">{pin.lat.toFixed(6)}, {pin.lng.toFixed(6)}{pin.accuracyMeters!==null?' · ±'+Math.round(pin.accuracyMeters)+' m':''}</p>}
 <button type="button" className={button+' bg-neutral-900 text-white'} disabled={!pin||pin.confirmed||busy} onClick={()=>{if(pin)setPin(confirmCandidate(pin));}}>{t.confirm}</button>
 </>}
 </div>;
}
