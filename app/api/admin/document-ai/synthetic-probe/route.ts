import { createClient } from '@/lib/supabase/server'
import { Pool } from 'pg'
import { handleSyntheticProbe } from '@/lib/document-ai/probe-handler.mjs'

export const runtime='nodejs'
export const dynamic='force-dynamic'
export const maxDuration=30

// Dedicated least-privilege quota connection only. Never reuse billing, service-role or owner DB credentials.
let quotaPool: Pool | undefined
async function query(sql:string,params:[string,number,number]){
  const connectionString=process.env.SLBI_DOCUMENT_AI_QUOTA_DATABASE_URL
  if(!connectionString) throw new Error('Quota connection unavailable')
  if(!quotaPool){
    quotaPool=new Pool({connectionString,max:1,connectionTimeoutMillis:3000,query_timeout:4000,statement_timeout:3000,idleTimeoutMillis:10000,allowExitOnIdle:true,application_name:'slbi-dia01-synthetic'})
    quotaPool.on('error',()=>{})
  }
  const result=await quotaPool.query(sql,params)
  return {rows:result.rows}
}

export async function POST(request:Request){
  return handleSyntheticProbe(request,{
    env:process.env,
    authorize:async()=>{
      const client=await createClient()
      const {data:{user},error}=await client.auth.getUser()
      if(error||!user) return 'unauthenticated'
      const {data:profile,error:roleError}=await client.from('profiles').select('role').eq('id',user.id).maybeSingle()
      if(roleError) return 'unavailable'
      return profile?.role==='admin'||profile?.role==='ceo'?'authorized':'forbidden'
    },
    query,
    transport:fetch,
  })
}
