import {createClient} from '@/lib/supabase/server';
import {handleAdminReviewPreview} from '@/lib/document-ai/admin-review-preview.mjs';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(request:Request){
 return handleAdminReviewPreview(request,async()=>{
  const client=await createClient();
  const {data:{user},error}=await client.auth.getUser();
  if(error||!user)return 'unauthenticated';
  const {data:profile,error:roleError}=await client.from('profiles').select('role').eq('id',user.id).maybeSingle();
  if(roleError)return 'unavailable';
  return profile?.role==='admin'||profile?.role==='ceo'?'authorized':'forbidden';
 });
}
