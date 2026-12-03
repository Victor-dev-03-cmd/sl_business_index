import {createClient} from '@/lib/supabase/server';
import {overviewWindow,ALLOWED_DAYS,completeRows,dailyCounts,topGroups} from '@/lib/admin/command-center.mjs';
import {directoryBuckets} from '@/lib/admin/live-intelligence-map.mjs';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const reply=(status:number,data:unknown)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store, max-age=0'}});
const exact=(result:{count:number|null;error:unknown})=>!result.error&&typeof result.count==='number'?result.count:null;
const MAX_ROWS=1000;
export async function GET(request:Request){
 const raw=new URL(request.url).searchParams.get('days')??'30';
 const days=Number(raw);
 if(!ALLOWED_DAYS.includes(days))return reply(400,{error:'Choose 7, 30 or 90 days.'});
 try{
  const client=await createClient();
  const {data:{user},error}=await client.auth.getUser();
  if(error||!user)return reply(401,{error:'Sign in first.'});
  const {data:profile,error:roleError}=await client.from('profiles').select('role').eq('id',user.id).maybeSingle();
  if(roleError)return reply(503,{error:'Could not verify staff access.'});
  if(!profile||!['admin','ceo'].includes(profile.role))return reply(403,{error:'Staff access required.'});
  const window=overviewWindow(days);
  // RLS-scoped reads only. No service key, no cross-user financial data,
  // no IDs, private documents or raw event records returned to the browser.
  const [users,businesses,traffic,verification,reviews,subscriptions]=await Promise.all([
   client.from('profiles').select('role,created_at',{count:'exact'}).limit(MAX_ROWS).abortSignal(request.signal),
   client.from('businesses').select('status,category,city,created_at,latitude,longitude',{count:'exact'}).limit(MAX_ROWS).abortSignal(request.signal),
   profile.role==='admin'?client.from('analytics_logs').select('event_type,city,created_at',{count:'exact'}).gte('created_at',window.start).lt('created_at',window.end).limit(MAX_ROWS).abortSignal(request.signal):Promise.resolve({data:null,count:null,error:'Platform traffic is not available to this role'}),
   client.from('verifications').select('id',{count:'exact',head:true}).eq('status','pending').abortSignal(request.signal),
   client.from('reviews').select('id',{count:'exact',head:true}).eq('moderation_status','pending').abortSignal(request.signal),
   client.from('subscriptions').select('id',{count:'exact',head:true}).eq('status','active').abortSignal(request.signal),
  ]);
  const u=completeRows(users),b=completeRows(businesses),t=completeRows(traffic);
  const countStatus=(status:string)=>b?b.filter(row=>row.status===status).length:null;
  const approved=b?b.filter(row=>row.status==='approved'):null;
  const views=t?t.filter(row=>row.event_type==='view'):null;
  const events=t?['view','call_click','location_click','lead_form_submit'].map(name=>({name,value:t.filter(row=>row.event_type===name).length})):null;
  return reply(200,{
   generatedAt:window.end,days:window.days,
   totals:{users:exact(users),businesses:exact(businesses),vendors:u?u.filter(row=>row.role==='vendor').length:null,approved:countStatus('approved'),pending:countStatus('pending'),rejected:countStatus('rejected'),other:b?b.filter(row=>!['approved','pending','rejected'].includes(row.status)).length:null,verifications:exact(verification),reviews:exact(reviews),activeSubscriptions:exact(subscriptions),views:views?.length??null},
   series:{users:dailyCounts(u,window.days),businesses:dailyCounts(b,window.days),views:dailyCounts(views,window.days)},
   categories:topGroups(approved,'category'),cities:topGroups(approved,'city'),events,
   directoryMap:directoryBuckets(b),
   incomplete:[...(!u?['User breakdown']:[]),...(!b?['Business breakdown']:[]),...(!t?[profile.role==='admin'?'Traffic breakdown':'Traffic (role restricted)']:[])],
  });
 }catch{return reply(503,{error:'Dashboard data temporarily unavailable.'});}
}
