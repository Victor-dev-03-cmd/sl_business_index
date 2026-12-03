import {createSign} from 'node:crypto';
import {unstable_cache} from 'next/cache';
import {createClient} from '@/lib/supabase/server';
export const dynamic='force-dynamic';
export const runtime='nodejs';
type Row={dimensionValues?:{value?:string}[];metricValues?:{value?:string}[]};
type Report={rows?:Row[];rowCount?:number;metadata?:{subjectToThresholding?:boolean;dataLossFromOtherRow?:boolean;timeZone?:string;samplingMetadatas?:unknown[]}};
const reply=(status:number,data:unknown)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store, max-age=0'}});
const number=(r:Row|undefined,i:number)=>{const v=Number(r?.metricValues?.[i]?.value??'NaN');return Number.isFinite(v)&&v>=0?v:null;};
const complete=(r:Report|undefined)=>!!r&&!r.metadata?.subjectToThresholding&&!r.metadata?.dataLossFromOtherRow&&!r.metadata?.samplingMetadatas?.length&&Number.isInteger(r.rowCount)&&r.rowCount===(r.rows??[]).length;
async function report(days:number){
 const property=process.env.SLBI_GA4_PROPERTY_ID||'',email=process.env.SLBI_GA4_SERVICE_ACCOUNT_EMAIL||'',key=process.env.SLBI_GA4_PRIVATE_KEY||'';
 if(!/^\d+$/.test(property)||!email||!key)return {status:'not_configured'};
 try{
  const now=Math.floor(Date.now()/1000);
  const encode=(o:unknown)=>Buffer.from(JSON.stringify(o)).toString('base64url');
  const assertion=encode({alg:'RS256',typ:'JWT'})+'.'+encode({iss:email,scope:'https://www.googleapis.com/auth/analytics.readonly',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3000});
  const signature=createSign('RSA-SHA256').update(assertion).sign(key.replace(/\\n/g,'\n')).toString('base64url');
  const oauth=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:assertion+'.'+signature}),cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!oauth.ok)return {status:'unavailable'};
  const token=(await oauth.json()).access_token;
  if(typeof token!=='string')return {status:'unavailable'};
  const request=(dimensions:string[],metrics:string[],limit:number)=>({dateRanges:[{startDate:days+'daysAgo',endDate:'yesterday'}],dimensions:dimensions.map(name=>({name})),metrics:metrics.map(name=>({name})),limit,keepEmptyRows:false});
  const metrics=['activeUsers','sessions','screenPageViews','engagedSessions','newUsers'];
  const res=await fetch('https://analyticsdata.googleapis.com/v1beta/properties/'+property+':batchRunReports',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({requests:[request([],metrics,1),request(['date'],['activeUsers','sessions','screenPageViews'],90),request(['sessionDefaultChannelGroup'],['sessions'],100),request(['deviceCategory'],['sessions'],20),request(['country'],['activeUsers'],300)]}),cache:'no-store',signal:AbortSignal.timeout(12000)});
  if(!res.ok)return {status:'unavailable'};
  const data=await res.json();const reports=data.reports as Report[]|undefined;
  if(!Array.isArray(reports)||reports.length!==5)return {status:'unavailable'};
  const [total,trend,channel,device,country]=reports;
  const totals=complete(total)?Object.fromEntries(metrics.map((m,i)=>[m,total.rowCount===0?0:number(total.rows?.[0],i)])):null;
  // Fixed low-cardinality dimensions only; never request page paths, search terms, user identifiers or custom dimensions.
  const groups=(r:Report)=>complete(r)?(r.rows??[]).flatMap(row=>{
   const name=row.dimensionValues?.[0]?.value??'',value=number(row,0);
   return name.length>0&&name.length<=100&&value!==null&&value>=5?[{name,value}]:[];
  }).sort((a,b)=>b.value-a.value).slice(0,12):null;
  const series=complete(trend)?(trend.rows??[]).flatMap(row=>{
   const date=row.dimensionValues?.[0]?.value??'';
   return /^\d{8}$/.test(date)?[{date:date.slice(0,4)+'-'+date.slice(4,6)+'-'+date.slice(6),activeUsers:number(row,0),sessions:number(row,1),views:number(row,2)}]:[];
  }).sort((a,b)=>a.date.localeCompare(b.date)):null;
  return {status:'ready',totals,series,channels:groups(channel),devices:groups(device),countries:groups(country),timeZone:total.metadata?.timeZone??null,updatedAt:new Date().toISOString()};
 }catch{return {status:'unavailable'};}
}
// Fixed periods, shared server cache, no user-specific data or browser credentials.
const cached=unstable_cache(report,['slbi-admin-ga4-historical-v2'],{revalidate:600});
export async function GET(request:Request){
 const days=Number(new URL(request.url).searchParams.get('days')??'30');
 if(![7,30,90].includes(days))return reply(400,{error:'Invalid period'});
 try{
  const client=await createClient();
  const {data:{user},error}=await client.auth.getUser();
  if(error||!user)return reply(401,{error:'Sign in first'});
  const {data:profile,error:roleError}=await client.from('profiles').select('role').eq('id',user.id).maybeSingle();
  if(roleError)return reply(503,{error:'Staff access unavailable'});
  if(!profile||!['admin','ceo'].includes(profile.role))return reply(403,{error:'Staff access required'});
  return reply(200,await cached(days));
 }catch{return reply(503,{error:'GA4 report unavailable'});}
}
