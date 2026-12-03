"use client";

import {useId,useRef,useState,type PointerEvent} from "react";
import {useQuery} from "@tanstack/react-query";
import * as Dialog from "@radix-ui/react-dialog";
import {Activity,ArrowDown,ArrowLeft,ArrowRight,ArrowUp,Building2,Eye,Globe2,Mail,MapPin,Maximize2,Minus,MousePointerClick,Plus,RefreshCw,RotateCcw,ShieldCheck,X} from "lucide-react";
import {coastline,cityPins} from "@/lib/live/geo";
import {useLiveActivity} from "@/app/components/LivePresenceProvider";
import {neo} from "../../vendor/components/neumorphic";
import {orbitMatrix,projectPoint,visibleVisitorBuckets,type MapBucket,type DirectoryMap} from "@/lib/admin/live-intelligence-map.mjs";

type Mode="live"|"traffic"|"directory"|"email"|"engagement";
type EventCount={name:string;value:number};
type Report={status:"ready"|"not_configured"|"unavailable";countries?:{name:string;count:number}[];cities?:{name:string;count:number;x?:number;y?:number}[];updatedAt?:string};
const modes=[{id:"live",name:"Live visitors",Icon:Activity},{id:"traffic",name:"Web traffic",Icon:Eye},{id:"directory",name:"Business coverage",Icon:Building2},{id:"email",name:"Email traffic",Icon:Mail},{id:"engagement",name:"Engagement",Icon:MousePointerClick}] as const;
const provinces=["Western Province","Central Province","Southern Province","Northern Province","Eastern Province","North Western Province","North Central Province","Uva Province","Sabaragamuwa Province"];
const eventNames:Record<string,string>={view:"Page views",call_click:"Call clicks",location_click:"Location clicks",lead_form_submit:"Lead submissions"};
const initial={yaw:-18,pitch:27,zoom:1};
const fmt=(value:number|null|undefined)=>value==null?"—":new Intl.NumberFormat("en-LK").format(value);
const control="grid size-9 shrink-0 place-items-center rounded-lg border border-[#e5e5e8] bg-white text-[#34343b] hover:border-orange-300 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-orange-500 disabled:opacity-40";

export default function LiveIntelligenceMap({directory,events,days,accountId,role}:{directory?:DirectoryMap|null;events?:EventCount[]|null;days:number;accountId?:string;role?:string}){
 const [mode,setMode]=useState<Mode>("live");
 const [view,setView]=useState(initial);
 const [selected,setSelected]=useState<string|null>(null);
 const [expanded,setExpanded]=useState(false);
 const live=useLiveActivity();
 const report=useQuery<Report>({
  queryKey:["admin-live-intelligence-ga4",accountId,role],
  enabled:mode==="traffic"&&!!accountId&&["admin","ceo"].includes(role??""),
  queryFn:async({signal})=>{const res=await fetch("/api/live-visitors",{signal});if(!res.ok)throw Error("Regional report unavailable");return res.json();},
  staleTime:60_000,retry:false,refetchInterval:mode==="traffic"?60_000:false,refetchIntervalInBackground:false,refetchOnWindowFocus:false,
 });
 const liveCountry=live.countries.find(c=>c.name==="Sri Lanka");
 const gaCountry=report.data?.countries?.find(c=>c.name==="Sri Lanka");
 const buckets:MapBucket[]=mode==="live"?visibleVisitorBuckets(live.regions,provinces):mode==="traffic"&&report.data?.status==="ready"?visibleVisitorBuckets(report.data.cities,Object.keys(cityPins)):mode==="directory"?directory?.buckets??[]:[];
 const total=mode==="live"?(live.count===null?null:liveCountry?.count??0):mode==="traffic"?(report.data?.status==="ready"?gaCountry?.count??null:null):mode==="directory"?directory?.total??null:mode==="engagement"&&events?events.reduce((s,e)=>s+e.value,0):null;
 const located=buckets.reduce((s,b)=>s+b.count,0);
 const active=buckets.find(b=>b.name===selected);
 const meta={
  live:{label:"Known Sri Lanka connections",source:"Ephemeral presence · Sri Lanka",note:"Only connections with a known Sri Lanka country estimate. Approximate province groups, not unique people."},
  traffic:{label:"Recent active users",source:"GA4 · last 30 minutes"+(report.data?.updatedAt?" · "+new Intl.DateTimeFormat("en-LK",{hour:"numeric",minute:"2-digit",timeZone:"Asia/Colombo"}).format(new Date(report.data.updatedAt)):""),note:"Analytics estimates, subject to reporting delay and privacy thresholds."},
  directory:{label:"Published listings",source:"Approved directory · all time",note:"Approximate 0.1° area cells, not individual listing addresses."},
  email:{label:"Sent email events",source:"Email provider event source required",note:"Recipient location is not collected. No geographic email events are available."},
  engagement:{label:"Recorded interactions",source:"Selected "+days+" days",note:"Event counts are available; reliable geographic attribution is not."},
 }[mode];
 const unavailable=mode==="email"?"Email location is unavailable":mode==="engagement"?"No reliable regional breakdown":mode==="traffic"&&report.isFetching&&!report.data?"Loading regional report…":mode==="traffic"&&report.data?.status==="not_configured"?"GA4 realtime report not configured":mode==="traffic"&&(report.isError||report.data?.status==="unavailable")?"Regional report unavailable":mode==="live"&&live.count===null?"Connecting to live presence…":mode==="directory"&&!directory?"Directory coverage unavailable":buckets.length===0?"No displayable regional groups":null;
 const matrix=orbitMatrix(view.yaw,view.pitch,view.zoom);
 const transform="matrix("+[matrix.a,matrix.b,matrix.c,matrix.d,matrix.e,matrix.f].join(" ")+")";
 const id=useId().replace(/:/g,"");
 const drag=useRef<{x:number;y:number;yaw:number;pitch:number}|null>(null);
 function begin(e:PointerEvent<SVGSVGElement>){
  if(e.button!==0||e.target instanceof Element&&e.target.closest("[data-map-marker]"))return;
  drag.current={x:e.clientX,y:e.clientY,yaw:view.yaw,pitch:view.pitch};e.currentTarget.setPointerCapture(e.pointerId);
 }
 function move(e:PointerEvent<SVGSVGElement>){
  if(!drag.current)return;const d=drag.current;
  setView(v=>({...v,yaw:(d.yaw+(e.clientX-d.x)*.6)%360,pitch:Math.max(0,Math.min(70,d.pitch-(e.clientY-d.y)*.35))}));
 }
 function adjust(yaw=0,pitch=0,zoom=0){setView(v=>({yaw:(v.yaw+yaw)%360,pitch:Math.max(0,Math.min(70,v.pitch+pitch)),zoom:Math.max(.65,Math.min(1.6,v.zoom+zoom))}));}
 const scene=(large:boolean)=><div className="relative min-w-0 overflow-hidden rounded-[18px] border border-[#e7e7eb] bg-[#f7f7f8]">
  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ededf0] bg-white px-3 py-2"><span className="flex items-center gap-2 text-[11px] font-medium text-[#52525c]"><Globe2 size={15} className="text-orange-600"/> SRI LANKA <span className="rounded-md bg-[#f1f1f3] px-1.5 py-0.5 text-[10px] text-[#65656d]">3D ORBIT</span></span><div className="flex flex-wrap items-center gap-1">
   <button type="button" className={control} onClick={()=>adjust(-30)} aria-label="Rotate map left" title="Rotate left"><ArrowLeft size={15}/></button>
   <button type="button" className={control} onClick={()=>adjust(30)} aria-label="Rotate map right" title="Rotate right"><ArrowRight size={15}/></button>
   <button type="button" className={control} onClick={()=>adjust(0,15)} disabled={view.pitch>=70} aria-label="Tilt map up" title="Tilt up"><ArrowUp size={15}/></button>
   <button type="button" className={control} onClick={()=>adjust(0,-15)} disabled={view.pitch<=0} aria-label="Tilt map down" title="Tilt down"><ArrowDown size={15}/></button>
   <button type="button" className={control} onClick={()=>adjust(0,0,.15)} disabled={view.zoom>=1.6} aria-label="Zoom map in"><Plus size={15}/></button>
   <button type="button" className={control} onClick={()=>adjust(0,0,-.15)} disabled={view.zoom<=.65} aria-label="Zoom map out"><Minus size={15}/></button>
   <button type="button" className={control} onClick={()=>setView(initial)} aria-label="Reset map view"><RotateCcw size={15}/></button>
   {!large&&<button type="button" className={control} onClick={()=>setExpanded(true)} aria-label="Expand intelligence map"><Maximize2 size={15}/></button>}
  </div></div>
  <div className="relative overflow-hidden">
   <svg viewBox="0 0 700 420" aria-label="Interactive Sri Lanka dotted relief map. Use the orbit controls or drag to rotate and tilt." role="group" className={"block w-full select-none touch-none cursor-grab active:cursor-grabbing "+(large?"h-[min(60dvh,600px)]":"h-[300px] sm:h-[365px]")} onPointerDown={begin} onPointerMove={move} onPointerUp={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}} onLostPointerCapture={()=>{drag.current=null}}>
    <defs>
     <pattern id={id+"land"} width="5.6" height="5.6" patternUnits="userSpaceOnUse"><circle cx="2.8" cy="2.8" r="1.23" fill="#777780"/></pattern>
     <pattern id={id+"grid"} width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#b4b4bb" opacity=".25"/></pattern>
    </defs>
    <rect width="700" height="420" fill={"url(#"+id+"grid)"}/>
    <g aria-hidden="true">{[12,9,6,3].map(depth=><g key={depth} transform={"translate(0 "+depth+") "+transform}><path d={coastline} fill={depth===12?"#a0a0a8":"#c2c2c8"} stroke="#a8a8af" strokeWidth=".7"/></g>)}
     <g transform={transform}><path d={coastline} fill="#e9e9ec" stroke="#8d8d96" strokeWidth="1.2" strokeLinejoin="round"/><path d={coastline} fill={"url(#"+id+"land)"}/></g>
    </g>
    {buckets.map(bucket=>{const point=projectPoint(matrix,bucket.x,bucket.y),radius=Math.min(11,3.5+Math.sqrt(bucket.count)*1.2),chosen=bucket.name===active?.name;return <g key={bucket.name} data-map-marker="true" role="button" tabIndex={0} aria-label={bucket.name+", "+fmt(bucket.count)} aria-pressed={chosen} onClick={()=>setSelected(bucket.name)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();setSelected(bucket.name);}}} className="cursor-pointer outline-none focus-visible:opacity-70">
     <title>{bucket.name}: {fmt(bucket.count)}</title><circle cx={point.x} cy={point.y} r={radius+5} fill="#ff7900" opacity={chosen ? .23 : .12}/><circle cx={point.x} cy={point.y} r={radius} fill="#f97316" stroke="white" strokeWidth="1.6"/>{chosen&&<circle cx={point.x} cy={point.y} r={radius+8} fill="none" stroke="#b95400" strokeWidth="1.3" strokeDasharray="2 3"/>}
    </g>})}
   </svg>
   {unavailable&&<div className="pointer-events-none absolute inset-x-3 bottom-4 mx-auto max-w-sm rounded-xl border border-[#e4e4e9] bg-white/95 px-3 py-2 text-center text-[11px] font-medium text-[#67676f] shadow-sm" role="status">{unavailable}</div>}
   <span className="absolute left-3 top-3 rounded-md bg-white/90 px-2 py-1 text-[10px] text-[#74747c]">Drag to rotate · tilt · zoom</span>
  </div>
  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ededf0] bg-white px-3 py-2 text-[10px] text-[#6f7078]"><span>Natural Earth coastline · approximate display</span><span>{Math.round((view.yaw+360)%360)}° rotation · {Math.round(view.pitch)}° tilt</span></div>
 </div>;
 const detail=<div className="min-w-0 space-y-3">
  <div className="rounded-[16px] border border-[#eaeaec] bg-[#fafafb] p-4"><p className="text-[10px] font-medium uppercase tracking-widest text-[#777780]">{meta.label}</p><p className="mt-1 text-[36px] font-semibold tabular-nums tracking-tight text-[#202024]">{fmt(total)}</p><p className="text-xs text-[#6f7078]">{meta.source}</p>
   {["live","traffic","directory"].includes(mode)&&<div className="mt-4 flex items-center justify-between gap-2 border-t border-[#e9e9ee] pt-3 text-xs"><span className="text-[#6f7078]">Shown on map</span><span className="font-semibold tabular-nums">{total===null?"—":fmt(located)}</span></div>}
   {mode==="directory"&&directory&&<p className="mt-2 text-[10px] text-[#777780]">{directory.unmapped} listing(s) lack usable Sri Lanka coordinates.</p>}
  </div>
  {active&&<div className="rounded-xl border border-orange-200 bg-orange-50 p-3"><p className="text-[11px] text-orange-800">Selected area</p><p className="mt-1 text-sm font-semibold">{active.name}</p><p className="text-lg font-semibold tabular-nums text-orange-700">{fmt(active.count)}</p></div>}
  <div className="max-h-52 space-y-1 overflow-y-auto">
   {buckets.slice(0,12).map(b=><button type="button" key={b.name} onClick={()=>setSelected(b.name)} aria-pressed={selected===b.name} className={"flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-xs "+(selected===b.name?"bg-[#fff0e5] text-[#a94c00]":"hover:bg-[#f4f4f5] text-[#52525c]")}><span className="flex min-w-0 items-center gap-2"><MapPin size={14} className="shrink-0 text-orange-600"/><span className="truncate">{b.name}</span></span><span className="font-semibold tabular-nums">{fmt(b.count)}</span></button>)}
   {mode==="engagement"&&events?.map(e=><div key={e.name} className="flex items-center justify-between gap-2 px-2 py-2 text-xs"><span>{eventNames[e.name]??e.name}</span><span className="font-semibold tabular-nums">{fmt(e.value)}</span></div>)}
  </div>
  <div className="flex items-start gap-2 rounded-xl border border-[#ececef] p-3 text-[11px] leading-5 text-[#6f7078]"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#686870]"/><span>{meta.note} {mode==="live"||mode==="traffic"?"Groups under five are hidden; unknown areas are not plotted.":""}</span></div>
 </div>;
 return <section data-admin-live-intelligence="v1" className={neo.card+" space-y-4 p-4 sm:p-5"}>
  <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[10px] font-medium uppercase tracking-[.14em] text-[#bd6418]">Regional intelligence</p><h2 className="mt-1 text-lg font-semibold tracking-tight">Live activity map</h2><p className="mt-1 text-xs text-[#6f7078]">Switch data sources and explore activity across Sri Lanka.</p></div>{mode==="live"&&<span className="flex items-center gap-2 rounded-full border border-[#e8e8ec] bg-white px-3 py-1.5 text-[11px] font-medium text-[#52525c]"><span className={"size-2 rounded-full "+(live.count===null?"bg-neutral-400":"bg-orange-500")}/>{live.count===null?"Connecting":"Live presence"}</span>}{mode==="traffic"&&<button type="button" disabled={report.isFetching} onClick={()=>void report.refetch()} className={neo.button}><RefreshCw size={14}/> Refresh</button>}</div>
  <div aria-label="Map activity source" className="flex flex-wrap gap-1.5 rounded-xl border border-[#ececef] bg-[#f8f8fa] p-1.5">{modes.map(({id,name,Icon})=><button key={id} type="button" onClick={()=>{setMode(id);setSelected(null);}} aria-pressed={mode===id} className={"flex min-h-9 items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium "+(mode===id?"bg-white text-[#a94c00] shadow-sm ring-1 ring-[#f4dec9]":"text-[#67676f] hover:bg-white")}><Icon size={15} strokeWidth={1.7}/>{name}</button>)}</div>
  <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">{expanded?<div className="grid min-h-[300px] place-items-center rounded-xl border border-dashed text-xs text-[#777780]">Map is open in full view.</div>:scene(false)}{detail}</div>
  <Dialog.Root open={expanded} onOpenChange={setExpanded}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-[1000] bg-black/55"/><Dialog.Content className="fixed inset-2 z-[1001] overflow-y-auto rounded-2xl border bg-white p-4 text-[#202024] shadow-xl outline-none sm:inset-8 sm:p-6"><div className="mb-4 flex items-center justify-between gap-3"><div><Dialog.Title className="text-lg font-semibold">Sri Lanka · {modes.find(m=>m.id===mode)?.name}</Dialog.Title><Dialog.Description className="mt-1 text-xs text-[#6f7078]">Orbit the map using the controls or drag. Geographic groups are approximate.</Dialog.Description></div><Dialog.Close aria-label="Close expanded map" className={control}><X size={18}/></Dialog.Close></div>{expanded&&scene(true)}</Dialog.Content></Dialog.Portal></Dialog.Root>
 </section>;
}
