"use client";

import {useEffect,useId,useState} from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {useQuery,useQueryClient} from "@tanstack/react-query";
import {useUser} from "@/lib/hooks/useUser";
import {Activity,ArrowRight,ArrowUpRight,BarChart3,Building2,CalendarDays,ChevronRight,Eye,FileCheck2,RefreshCw,ShieldCheck,Users,Wallet,Layers3,MapPin,Store,MousePointerClick,Settings2,Star} from "lucide-react";
import type {LucideIcon} from "lucide-react";
import {neo} from "../../vendor/components/neumorphic";
import type {DirectoryMap} from "@/lib/admin/live-intelligence-map.mjs";
const LiveIntelligenceMap=dynamic(()=>import("./LiveIntelligenceMap"),{ssr:false,loading:()=> <div role="status" className="min-h-[320px] rounded-2xl border bg-white p-5 text-xs text-neutral-500">Preparing regional intelligence…</div>});

const BusinessManagement=dynamic(()=>import("./LegacyBusinessManagement"),{loading:()=> <div className="p-8 text-sm text-neutral-500" role="status">Loading listing management…</div>});
type Group={name:string;value:number};
type Metric=number|null;
type Overview={
 generatedAt:string;days:string[];
 totals:{users:Metric;businesses:Metric;vendors:Metric;approved:Metric;pending:Metric;rejected:Metric;other:Metric;verifications:Metric;reviews:Metric;activeSubscriptions:Metric;views:Metric};
 series:{users:number[]|null;businesses:number[]|null;views:number[]|null};
 categories:Group[]|null;cities:Group[]|null;events:Group[]|null;directoryMap?:DirectoryMap|null;incomplete:string[];
};
const fmt=(n:Metric|undefined)=>n==null?"—":new Intl.NumberFormat("en-LK").format(n);
const sum=(a:number[]|null|undefined)=>a?a.reduce((x,y)=>x+y,0):null;
const panel=neo.card+" p-4 sm:p-5";
const muted="text-[#6f7078]";
const dateLabel=(date:string)=>new Intl.DateTimeFormat("en-LK",{day:"numeric",month:"short",timeZone:"UTC"}).format(new Date(date+"T00:00:00Z"));

function Heading({title,detail,icon:Icon}:{title:string;detail:string;icon:LucideIcon}){
 return <div className="mb-4 flex items-start justify-between gap-3"><div><h2 className="text-[14px] font-semibold tracking-tight">{title}</h2><p className={"mt-1 text-xs leading-relaxed "+muted}>{detail}</p></div><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-600"><Icon size={18} strokeWidth={1.75}/></span></div>;
}
function Empty({text="Data is unavailable for this view."}:{text?:string}){
 return <div className={"flex min-h-28 items-center justify-center rounded-xl border border-dashed border-neutral-200 px-4 text-center text-xs "+muted}>{text}</div>;
}
function Kpi({label,value,detail,icon:Icon,href}:{label:string;value:Metric|undefined;detail:string;icon:LucideIcon;href:string}){
 return <Link prefetch={false} href={href} className={panel+" group flex min-h-[116px] flex-col gap-2 transition-colors hover:border-orange-300 focus-visible:outline-2 focus-visible:outline-orange-500"}><div className="flex items-center justify-between gap-2"><span className="text-xs font-medium text-neutral-500">{label}</span><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-600"><Icon size={19} strokeWidth={1.7}/></span></div><div className="text-[28px] font-semibold tabular-nums tracking-[-.04em]">{fmt(value)}</div><div className="mt-auto flex items-center justify-between gap-2"><span className={"text-xs "+muted}>{detail}</span><ArrowUpRight size={16} className="shrink-0 text-orange-500 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"/></div></Link>;
}
function GrowthChart({dates,users,businesses}:{dates:string[];users:number[]|null;businesses:number[]|null}){
 const gradient=useId();
 if(!users||!businesses||dates.length<2)return <Empty/>;
 const max=Math.max(1,...users,...businesses),step=Math.max(1,Math.ceil(max/4)),top=Math.ceil(max/step)*step;
 const x=(i:number)=>36+i*580/(dates.length-1);
 const y=(n:number)=>178-n*154/top;
 const path=(values:number[])=>values.map((v,i)=>(i===0?"M":"L")+x(i).toFixed(1)+" "+y(v).toFixed(1)).join(" ");
 const indices=[...new Set([0,Math.floor((dates.length-1)/3),Math.floor((dates.length-1)*2/3),dates.length-1])];
 return <div className="min-w-0">
 <div className="mb-3 flex flex-wrap items-end gap-5"><div><p className="text-[26px] font-semibold tabular-nums text-[#202024]">{fmt(sum(users))}</p><p className="mt-1 flex items-center gap-2 text-xs text-[#6f7078]"><span className="size-2 rounded-full bg-orange-500"/>New users</p></div><div><p className="text-[26px] font-semibold tabular-nums text-[#202024]">{fmt(sum(businesses))}</p><p className="mt-1 flex items-center gap-2 text-xs text-[#6f7078]"><span className="size-2 rounded-full bg-[#34343b]"/>New legacy listings</p></div></div>
 <svg viewBox="0 0 640 210" className="h-[200px] w-full min-w-0 sm:h-[230px]" role="img" aria-label={"Daily acquisitions: "+dates.map((d,i)=>d+" "+users[i]+" users, "+businesses[i]+" listings").join("; ")}>
 <defs><linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f97316" stopOpacity=".15"/><stop offset="100%" stopColor="#f97316" stopOpacity="0"/></linearGradient></defs>
 {Array.from({length:top/step+1},(_,i)=>i).map(i=><g key={i}><line x1="36" x2="616" y1={y(i*step)} y2={y(i*step)} stroke="#e5e5e9" strokeDasharray="4 5"/><text x="26" y={y(i*step)+4} textAnchor="end" fill="#74747c" fontSize="11">{i*step}</text></g>)}
 <path d={path(users)+" L616 178 L36 178 Z"} fill={"url(#"+gradient+")"}/>
 <path d={path(users)} fill="none" stroke="#f97316" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round"/>
 <path d={path(businesses)} fill="none" stroke="#34343b" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"/>
 {dates.length<=30&&users.map((v,i)=><circle key={dates[i]} cx={x(i)} cy={y(v)} r="3" fill="#f97316"><title>{dates[i]}: {v} users, {businesses[i]} listings</title></circle>)}
 {indices.map(i=><text key={i} x={x(i)} y="200" fill="#74747c" fontSize="10" textAnchor={i===0?"start":i===dates.length-1?"end":"middle"}>{dateLabel(dates[i])}</text>)}
 </svg>
 </div>;
}
function TrafficChart({dates,values}:{dates:string[];values:number[]|null}){
 if(!values||!dates.length)return <Empty/>;
 const top=Math.max(1,...values),width=560/values.length;
 return <div><div className="mb-2 text-3xl font-semibold tabular-nums">{fmt(sum(values))}</div><p className={"mb-3 text-xs "+muted}>Recorded page-view events · not unique visitors</p>
 <svg viewBox="0 0 580 150" className="h-[150px] w-full" role="img" aria-label={"Daily recorded views: "+dates.map((d,i)=>d+": "+values[i]).join("; ")}>
 <line x1="10" y1="120" x2="570" y2="120" stroke="currentColor" opacity=".14"/>
 {values.map((v,i)=><rect key={dates[i]} x={10+i*width+width*.14} y={120-(v/top)*105} width={Math.max(1,width*.72)} height={v===0?0:(v/top)*105} rx={Math.min(3,width*.2)} fill={i===values.length-1?"#f97316":"#fb923c"} opacity={i===values.length-1?1:.66}><title>{dateLabel(dates[i])}: {v} views</title></rect>)}
 <text x="10" y="143" fill="currentColor" opacity=".55" fontSize="12">{dateLabel(dates[0])}</text><text x="570" y="143" textAnchor="end" fill="currentColor" opacity=".55" fontSize="12">{dateLabel(dates[dates.length-1])}</text></svg></div>;
}
function StatusChart({totals}:{totals:Overview["totals"]|undefined}){
 if(!totals||[totals.approved,totals.pending,totals.rejected,totals.other].some(v=>v==null))return <Empty/>;
 const values=[{name:"Approved",value:totals.approved!,color:"#f97316"},{name:"Pending",value:totals.pending!,color:"#fbbf24"},{name:"Rejected",value:totals.rejected!,color:"#737373"},{name:"Other",value:totals.other!,color:"#d4d4d4"}];
 const total=values.reduce((s,v)=>s+v.value,0),circ=2*Math.PI*54;
 let offset=0;
 return <div className="flex flex-wrap items-center justify-center gap-5"><svg viewBox="0 0 144 144" className="w-36 shrink-0" role="img" aria-label={values.map(v=>v.name+" "+v.value).join(", ")}><circle cx="72" cy="72" r="54" fill="none" stroke="currentColor" opacity=".09" strokeWidth="14"/>
 {values.map(v=>{const len=total?circ*v.value/total:0;const start=offset;offset+=len;return len>0?<circle key={v.name} cx="72" cy="72" r="54" transform="rotate(-90 72 72)" fill="none" stroke={v.color} strokeWidth="14" strokeDasharray={len+" "+circ} strokeDashoffset={-start}/>:null;})}
 <text x="72" y="72" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="27" fontWeight="600">{fmt(total)}</text><text x="72" y="92" textAnchor="middle" fill="currentColor" opacity=".55" fontSize="10">Legacy listings</text></svg>
 <div className="min-w-[116px] flex-1 space-y-3">{values.map(v=><div key={v.name} className="flex items-center justify-between gap-3 text-xs"><span className={"flex items-center gap-2 "+muted}><span className="size-2.5 rounded-full" style={{backgroundColor:v.color}}/>{v.name}</span><span className="font-semibold tabular-nums">{v.value}</span></div>)}</div></div>;
}
function Ranked({rows,empty}:{rows:Group[]|null|undefined;empty:string}){
 if(!rows)return <Empty/>;
 if(!rows.length)return <Empty text={empty}/>;
 const max=Math.max(1,...rows.map(r=>r.value));
 return <div className="space-y-4">{rows.map((r,i)=><div key={r.name}><div className="mb-1.5 flex items-center justify-between gap-2 text-xs"><span className="truncate font-medium" title={r.name}>{r.name}</span><span className="shrink-0 tabular-nums text-[#6f7078]">{fmt(r.value)}</span></div><div className="h-2 overflow-hidden rounded-full bg-neutral-100"><div className={"h-full rounded-full "+(i===0?"bg-orange-500":"bg-neutral-400")} style={{width:(r.value/max*100)+"%"}}/></div></div>)}</div>;
}
const eventNames:Record<string,string>={view:"Page views",call_click:"Call clicks",location_click:"Location clicks",lead_form_submit:"Lead submissions"};
function Action({title,detail,count,href,icon:Icon}:{title:string;detail:string;count?:Metric;href:string;icon:LucideIcon}){
 return <Link prefetch={false} href={href} className="group flex items-center gap-3 rounded-xl border border-neutral-100 p-3 transition-colors hover:border-orange-300"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-neutral-100 text-neutral-700"><Icon size={18} strokeWidth={1.7}/></span><span className="min-w-0 flex-1"><span className="block text-sm font-medium">{title}</span><span className={"mt-0.5 block text-xs "+muted}>{detail}</span></span>{count!==undefined&&<span className="rounded-lg bg-orange-50 px-2 py-1 text-xs font-semibold tabular-nums text-orange-700">{fmt(count)}</span>}<ChevronRight size={15} className="shrink-0 text-[#777780] group-hover:text-orange-500"/></Link>;
}

export default function AdminDashboard(){
 const router=useRouter(),queryClient=useQueryClient();
 const {data:account,isLoading:identityLoading}=useUser();
 const uid=account?.id,staff=Boolean(uid&&["admin","ceo"].includes(account?.role?.toLowerCase()||""));
 const [days,setDays]=useState(30),[management,setManagement]=useState(false);
 useEffect(()=>{if(!identityLoading&&!staff)router.replace(uid?"/":"/login");},[identityLoading,staff,uid,router]);
 const overview=useQuery<Overview>({
  queryKey:["admin-command-center",uid,account?.role,days],enabled:staff&&!management,
  queryFn:async({signal})=>{const res=await fetch("/api/admin/overview?days="+days,{cache:"no-store",credentials:"same-origin",signal});if(!res.ok)throw Error("Overview unavailable");return res.json();},
  staleTime:60_000,retry:false,refetchOnWindowFocus:false,
 });
 if(identityLoading||!staff)return <div role="status" className="p-6 text-sm">Verifying dashboard access…</div>;
 if(management)return <div><div className="flex items-center gap-2 px-4 pt-5 md:px-8"><button type="button" onClick={()=>{setManagement(false);void queryClient.invalidateQueries({queryKey:["admin-command-center",uid]});}} className="rounded-xl border border-neutral-300 px-4 py-2 text-sm font-medium hover:border-orange-500">← Back to overview</button></div><BusinessManagement/></div>;
 const d=overview.data,t=d?.totals;
 const published=t?.approved!=null&&t.businesses!=null&&t.businesses>0?Math.round(t.approved/t.businesses*100):null;
 return <div data-admin-command-center="v2" data-admin-appearance="light" className="min-h-full bg-[#fafafa] text-[#202024]">
 <div className={neo.page+" space-y-5 px-4 py-5 sm:px-6 lg:px-8 lg:py-7"}>
 <header className={neo.hero+" grid items-center gap-6 xl:grid-cols-[minmax(0,1fr)_300px]"}>
 <div className="min-w-0"><p className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.15em] text-[#777780]"><span className="size-2 rounded-full bg-[#ff7900]"/> SLBI / PLATFORM INTELLIGENCE <span className="rounded-md border border-[#f6dfca] bg-[#fff6ec] px-2 py-1 normal-case tracking-normal text-[#a9530b]">Staff workspace</span></p>
 <h1 className="text-3xl font-semibold leading-tight tracking-[-.045em] text-[#202024] sm:text-[36px]">Your platform. <span className="text-[#e87508]">In control.</span></h1>
 <p className="mt-2 max-w-xl text-[13px] leading-6 text-[#6f7078]">Monitor platform growth, manage business approvals and track recorded activity from one workspace.</p>
 <div className="mt-5 flex flex-wrap items-center gap-2"><button type="button" onClick={()=>setManagement(true)} className="inline-flex min-h-10 items-center gap-2 rounded-[13px] bg-[#202024] px-4 py-2 text-xs font-medium text-white hover:bg-[#34343b]"><Settings2 size={16} className="text-[#ff7900]"/> Manage listings <ArrowRight size={14}/></button><Link prefetch={false} href="/admin/verifications" className={neo.button}><ShieldCheck size={16} className="text-[#c65c04]"/> Review documents</Link><button type="button" aria-label="Refresh overview" onClick={()=>void overview.refetch()} disabled={overview.isFetching} className={neo.button}><RefreshCw size={16} className={overview.isFetching?"motion-safe:animate-spin":""}/> Refresh</button></div>
 </div>
 <div className="relative isolate overflow-hidden rounded-[18px] border border-[#34343a] bg-[#202024] p-5 text-white shadow-[0_8px_18px_#26262b1a]"><div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 size-40 rounded-full border-[20px] border-[#ff7900]/15"/><p className="text-[10px] font-semibold uppercase tracking-[.16em] text-[#b7b7bf]">Directory pulse</p><div className="mt-2 flex items-baseline gap-2"><span className="text-[38px] font-semibold tabular-nums tracking-tight">{fmt(t?.approved)}</span><span className="text-xs text-[#c7c7cd]">published listings</span></div><div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#414148]"><div className="h-full rounded-full bg-[#ff7900]" style={{width:(published??0)+"%"}}/></div><div className="mt-3 flex justify-between gap-2 text-[11px] text-[#c7c7cd]"><span>Approved / total listings</span><span className="font-medium text-[#ffab5e]">{fmt(t?.approved)} / {fmt(t?.businesses)}</span></div></div>
 </header>
 <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[.13em] text-[#b86213]">Executive workspace</p><h2 className="mt-1 text-[19px] font-semibold">Platform overview</h2><p className="mt-1 text-xs text-[#6f7078]">All-time snapshot and activity for your selected period.</p></div><div className="flex flex-wrap items-center gap-2"><div className="flex items-center gap-1 rounded-xl border border-[#e9e9ee] bg-white p-1" aria-label="Analytics time period">{[7,30,90].map(n=><button key={n} type="button" onClick={()=>setDays(n)} aria-pressed={days===n} className={"min-h-8 rounded-lg px-3 text-xs font-medium "+(days===n?"bg-[#fff0e5] text-[#a94c00]":"text-[#67676f] hover:bg-[#f7f7f9]")}>{n} days</button>)}</div></div></div>
 <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6f7078]"><span className="flex items-center gap-1.5"><CalendarDays size={14}/> {d?.days.length?dateLabel(d.days[0])+" – "+dateLabel(d.days[d.days.length-1]):"Selected period"} · Sri Lanka time</span><span aria-live="polite">{overview.isFetching?"Updating overview…":d?"Updated "+new Intl.DateTimeFormat("en-LK",{hour:"numeric",minute:"2-digit",timeZone:"Asia/Colombo"}).format(new Date(d.generatedAt)):"Waiting for data"}</span></div>
 {overview.isError&&<div role="alert" className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-orange-900">Overview data could not be loaded. <button type="button" className="font-semibold underline" onClick={()=>void overview.refetch()}>Retry</button></div>}
 {d?.incomplete.length? <p role="status" className="rounded-xl border border-orange-200 px-3 py-2 text-xs">Some data exceeds the current safe read limit or is unavailable: {d.incomplete.join(", ")}. Partial counts are not presented as totals.</p>:null}
 <section aria-label="Executive metrics" className="grid grid-cols-1 gap-3 min-[390px]:grid-cols-2 xl:grid-cols-4">
 <Kpi label="Total users" value={t?.users} detail="All-time accounts" icon={Users} href="/admin/users"/>
 <Kpi label="Business listings" value={t?.businesses} detail="All legacy listing records" icon={Building2} href="/admin/businesses"/>
 <Kpi label="Vendors" value={t?.vendors} detail="All-time vendor profiles" icon={Store} href="/admin/users"/>
 <Kpi label="Page views" value={t?.views} detail={"Selected "+days+" days"} icon={Eye} href="/admin/analytics"/>
 </section>
 <LiveIntelligenceMap directory={d?.directoryMap} events={d?.events} days={days} accountId={uid} role={account?.role??undefined}/>
 <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
 <article className={panel+" overflow-hidden xl:col-span-8"}><Heading title="Acquisition trends" detail="Daily new profiles and legacy listings" icon={Activity}/><GrowthChart dates={d?.days??[]} users={d?.series.users??null} businesses={d?.series.businesses??null}/></article>
 <article className={panel+" xl:col-span-4"}><Heading title="Action center" detail="Review and manage outstanding work" icon={FileCheck2}/><div className="space-y-2.5"><Action title="Business requests" detail="Legacy listing approvals" count={t?.pending??null} href="/admin/requests" icon={Building2}/><Action title="Private registrations" detail="Manual document review · BR / NIC" href="/admin/verifications" icon={ShieldCheck}/><Action title="Legacy verifications" detail="Pending evidence requests" count={t?.verifications??null} href="/admin/verifications" icon={FileCheck2}/><Action title="Review moderation" detail="Pending customer reviews" count={t?.reviews??null} href="/admin/review-queue" icon={Star}/></div></article>
 <article className={panel+" xl:col-span-5"}><Heading title="Audience activity" detail="Traffic over the selected date range" icon={BarChart3}/><TrafficChart dates={d?.days??[]} values={d?.series.views??null}/></article>
 <article className={panel+" xl:col-span-4"}><Heading title="Listing status" detail="All-time legacy business records" icon={Building2}/><StatusChart totals={t}/></article>
 <article className={panel+" xl:col-span-3"}><Heading title="Billing overview" detail="Subscription operations" icon={Wallet}/><p className="text-3xl font-semibold tabular-nums">{fmt(t?.activeSubscriptions)}</p><p className={"mt-1 text-xs "+muted}>Active subscriptions · all time</p><div className="mt-5 rounded-xl bg-[#fafafa] p-3"><p className="text-xs font-medium">Revenue</p><p className="mt-1 text-lg font-semibold">Not available</p><p className={"mt-1 text-xs leading-relaxed "+muted}>Platform-wide financial totals require a verified billing aggregate.</p></div><Link prefetch={false} href="/admin/billing" className="mt-4 flex items-center justify-between text-xs font-medium text-orange-600">Billing workspace <ArrowRight size={15}/></Link></article>
 <article className={panel+" xl:col-span-4"}><Heading title="Leading categories" detail="Approved listings · all time" icon={Layers3}/><Ranked rows={d?.categories} empty="No categorized approved listings."/></article>
 <article className={panel+" xl:col-span-4"}><Heading title="Business locations" detail="Top cities by approved listings · all time" icon={MapPin}/><Ranked rows={d?.cities} empty="No city data recorded."/></article>
 <article className={panel+" xl:col-span-4"}><Heading title="Engagement signals" detail="Recorded events in selected period" icon={MousePointerClick}/><Ranked rows={d?.events?.map(e=>({...e,name:eventNames[e.name]??e.name}))??d?.events} empty="No recorded events."/></article>
 </section>
 <section className={panel}><div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-base font-semibold">Management workspace</h2><p className={"mt-1 text-xs "+muted}>Access existing admin tools without loading them into the overview.</p></div><button type="button" onClick={()=>setManagement(true)} className={neo.button}><Settings2 size={16}/> Listing management <ArrowRight size={15}/></button></div></section>
 <footer className={"pb-2 text-xs "+muted}>Metrics are read-only and reflect authorized database records. Private registration decisions, listing approval and billing remain separate workflows.</footer>
 </div></div>;
}
