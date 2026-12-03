import {createClient} from '@/lib/supabase/server';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const reply=(status:number,data:unknown)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store, max-age=0'}});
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
  const {data,error:reportError}=await client.rpc('slbi_admin_analytics_v2',{p_days:days}).abortSignal(request.signal);
  if(reportError||!data)return reply(503,{error:'Aggregate report unavailable'});
  return reply(200,data);
 }catch{return reply(503,{error:'Analytics unavailable'});}
}
