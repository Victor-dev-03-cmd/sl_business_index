"use client";
import {useId,useState} from "react";

export type Group={name:string;value:number};
export type Point={date:string;[key:string]:string|number|null};
export type Line={key:string;label:string;color:string};
export const formatNumber=(n:number|null|undefined)=>n==null||!Number.isFinite(n)?"—":new Intl.NumberFormat("en-LK",{maximumFractionDigits:1}).format(n);
export function Unavailable({message="Data is not available for this report."}:{message?:string}){
 return <div role="status" className="grid min-h-28 place-items-center rounded-xl border border-dashed border-[#e4e4e9] bg-[#fafafb] px-4 text-center text-xs text-[#6f7078]">{message}</div>;
}
const fmtDate=(s:string)=>new Intl.DateTimeFormat("en-LK",{day:"numeric",month:"short",timeZone:"UTC"}).format(new Date(s+"T00:00:00Z"));
export function Trend({points,lines,kind="line"}:{points:Point[]|null|undefined;lines:Line[];kind?:"line"|"bar"}){
 const id=useId().replace(/:/g,"");const [index,setIndex]=useState<number|null>(null);
 if(!points)return <Unavailable/>;
 if(!points.length)return <Unavailable message="No recorded data for this period."/>;
 const available=lines.filter(line=>points.some(p=>typeof p[line.key]==="number"));
 if(!available.length)return <Unavailable/>;
 const max=Math.max(1,...points.flatMap(p=>available.map(l=>typeof p[l.key]==="number"?Number(p[l.key]):0))),step=Math.max(1,Math.ceil(max/4)),top=Math.ceil(max/step)*step;
 const x=(i:number)=>points.length===1?334:42+i*584/(points.length-1),y=(n:number)=>174-n*150/top;
 const segments=(key:string)=>{const parts:string[]=[];let open=false;for(let i=0;i<points.length;i++){const v=points[i][key];if(typeof v!=="number"){open=false;continue;}parts.push((open?"L":"M")+x(i).toFixed(1)+" "+y(v).toFixed(1));open=true;}return parts.join(" ");};
 const chosen=index===null?points.length-1:Math.min(index,points.length-1);
 const ticks=[...new Set([0,Math.floor((points.length-1)/3),Math.floor((points.length-1)*2/3),points.length-1])];
 return <div className="min-w-0">
 <div className="mb-2 flex flex-wrap gap-x-5 gap-y-2">{available.map(l=><div key={l.key} className="flex items-center gap-1.5 text-xs text-[#6f7078]"><span className="size-2 rounded-full" style={{backgroundColor:l.color}}/>{l.label}</div>)}</div>
 <svg viewBox="0 0 650 204" className="h-[200px] w-full sm:h-[235px]" role="img" aria-label={available.map(l=>l.label).join(" and ")+" trend. Select a date below for exact values."}>
 <defs><linearGradient id={id+"fill"} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={available[0].color} stopOpacity=".18"/><stop offset="100%" stopColor={available[0].color} stopOpacity="0"/></linearGradient></defs>
 {Array.from({length:top/step+1},(_,i)=>i).map(i=><g key={i}><line x1="42" x2="626" y1={y(i*step)} y2={y(i*step)} stroke="#e5e5e9" strokeDasharray="3 5"/><text x="34" y={y(i*step)+4} textAnchor="end" fontSize="10" fill="#73737c">{formatNumber(i*step)}</text></g>)}
 {kind==="line"&&points.length>1&&points.every(p=>typeof p[available[0].key]==="number")&&<path d={segments(available[0].key)+" L626 174 L42 174 Z"} fill={"url(#"+id+"fill)"}/>}
 {available.map((l,j)=>kind==="bar"?points.map((p,i)=>{const v=p[l.key],width=Math.min(22,500/points.length/available.length);return typeof v==="number"?<rect key={p.date+":"+l.key} x={x(i)+(j-(available.length-1)/2)*width-width*.42} y={y(v)} width={width*.84} height={174-y(v)} rx="2" fill={l.color}><title>{p.date}: {l.label} {v}</title></rect>:null;}):<g key={l.key}><path d={segments(l.key)} stroke={l.color} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round"/>{points.length<=30&&points.map((p,i)=>typeof p[l.key]==="number"?<circle key={p.date} cx={x(i)} cy={y(Number(p[l.key]))} r="2.7" fill={l.color}/>:null)}</g>)}
 <line x1={x(chosen)} x2={x(chosen)} y1="20" y2="174" stroke="#aaaab3" strokeDasharray="3 4"/>
 {ticks.map(i=><text key={i} x={x(i)} y="195" fontSize="10" fill="#73737c" textAnchor={i===0?"start":i===points.length-1?"end":"middle"}>{fmtDate(points[i].date)}</text>)}
 </svg>
 <div className="rounded-xl bg-[#fafafb] p-3"><div className="flex flex-wrap items-center justify-between gap-2"><label htmlFor={id+"date"} className="text-xs font-semibold">{fmtDate(points[chosen].date)}</label><div className="flex flex-wrap gap-3 text-xs text-[#6f7078]">{available.map(l=><span key={l.key}>{l.label}: <strong className="font-semibold text-[#202024]">{formatNumber(typeof points[chosen][l.key]==="number"?Number(points[chosen][l.key]):null)}</strong></span>)}</div></div><input id={id+"date"} aria-label="Inspect chart date" className="mt-2 w-full accent-[#ff7900]" type="range" min={0} max={points.length-1} value={chosen} onChange={e=>setIndex(Number(e.target.value))} disabled={points.length<2}/></div>
 </div>;
}
export function Ranked({rows,empty="No recorded groups."}:{rows:Group[]|null|undefined;empty?:string}){
 if(!rows)return <Unavailable/>;
 if(!rows.length)return <Unavailable message={empty}/>;
 const max=Math.max(1,...rows.map(r=>r.value));
 return <div className="space-y-3">{rows.map((r,i)=><div key={r.name}><div className="mb-1.5 flex items-center justify-between gap-2 text-xs"><span className="min-w-0 truncate font-medium capitalize" title={r.name}>{r.name.replaceAll("_"," ")}</span><span className="tabular-nums text-[#6f7078]">{formatNumber(r.value)}</span></div><div className="h-2 rounded-full bg-[#f0f0f2]"><div className={"h-full rounded-full "+(i===0?"bg-[#ff7900]":"bg-[#9999a1]")} style={{width:Math.max(0,r.value/max*100)+"%"}}/></div></div>)}</div>;
}
export function Donut({rows,label}:{rows:Group[]|null|undefined;label:string}){
 if(!rows)return <Unavailable/>;
 const total=rows.reduce((s,r)=>s+r.value,0),c=2*Math.PI*52,colors=["#ff7900","#303035","#b6b6bd","#eab579","#e5e5e9"];let offset=0;
 return <div className="flex flex-wrap items-center gap-4"><svg viewBox="0 0 142 142" className="w-[142px] shrink-0" role="img" aria-label={rows.map(r=>r.name+": "+r.value).join(", ")||"No records"}><circle cx="71" cy="71" r="52" stroke="#ededf0" strokeWidth="15" fill="none"/>{rows.map((r,i)=>{const length=total?c*r.value/total:0,start=offset;offset+=length;return length>0?<circle key={r.name} cx="71" cy="71" r="52" fill="none" stroke={colors[i%colors.length]} strokeWidth="15" strokeDasharray={length+" "+c} strokeDashoffset={-start} transform="rotate(-90 71 71)"/>:null;})}<text x="71" y="72" textAnchor="middle" dominantBaseline="middle" fontSize="27" fontWeight="600" fill="#202024">{formatNumber(total)}</text><text x="71" y="93" textAnchor="middle" fontSize="9" fill="#6f7078">{label}</text></svg><div className="min-w-[110px] flex-1 space-y-2.5">{rows.map((r,i)=><div key={r.name} className="flex items-center justify-between gap-2 text-xs"><span className="flex items-center gap-1.5 capitalize"><span className="size-2 rounded-full" style={{backgroundColor:colors[i%colors.length]}}/>{r.name.replaceAll("_"," ")}</span><strong className="font-medium tabular-nums">{formatNumber(r.value)}</strong></div>)}{!rows.length&&<p className="text-xs text-[#6f7078]">No records</p>}</div></div>;
}
