import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('analytics RPC checks real staff role, fixes search path and restricts execution',()=>{
 const sql=read('docs/growth/ADM_ANALYTICS_V2.sql');
 assert.match(sql,/SECURITY DEFINER SET search_path = ''/);
 assert.match(sql,/p\.id=auth\.uid\(\)/);
 assert.match(sql,/actor_role NOT IN \('admin','ceo'\)/);
 assert.match(sql,/p_days NOT IN \(7,30,90\)/);
 assert.match(sql,/WHERE actor_role='admin' AND created_at/);
 assert.match(sql,/SECURITY INVOKER SET search_path = ''/);
 assert.match(sql,/REVOKE ALL ON FUNCTION public\.slbi_admin_analytics_v2\(integer\) FROM PUBLIC, anon, authenticated, service_role/);
 assert.doesNotMatch(sql,/ALTER TABLE|CREATE POLICY|DROP POLICY|INSERT INTO|UPDATE public\.|DELETE FROM|marketing_connection_secrets|target_email|provider_message_id/i);
});
test('both analytics endpoints authorize before loading report and use private response cache',()=>{
 for(const path of ['app/api/admin/analytics/route.ts','app/api/admin/analytics/google/route.ts']){
  const src=read(path);
  const get=src.slice(src.indexOf('export async function GET'));
  assert.match(get,/\[7,30,90\]\.includes\(days\)/);
  assert.match(get,/auth\.getUser\(\)/);
  assert.match(get,/\['admin','ceo'\]\.includes\(profile\.role\)/);
  assert.match(src,/private, no-store/);
  assert.doesNotMatch(src,/service_role|auth\.getSession\(/);
 }
 const src=read('app/api/admin/analytics/google/route.ts');
 assert.match(src,/analytics\.readonly/);
 assert.match(src,/batchRunReports/);
 assert.match(src,/endDate:'yesterday'/);
 assert.match(src,/revalidate:600/);
 assert.match(src,/subjectToThresholding/);
 assert.match(src,/value>=5/);
 assert.match(src,/request\(\['deviceCategory'\],\['sessions'\],20\)/);
});
test('analytics UI uses real reports and preserves owner portal design and five report views',()=>{
 const src=read('app/admin/analytics/page.tsx');
 assert.match(src,/useLiveActivity\(\)/);
 assert.match(src,/\/api\/live-visitors/);
 assert.match(src,/\/api\/admin\/analytics\/google\?days=/);
 assert.match(src,/enabled:staff&&view==="audience"/);
 assert.match(src,/neo\.hero/);
 assert.match(src,/neo\.card/);
 assert.match(src,/queryKey:\["admin-analytics-v2",uid,role,days\]/);
 assert.match(src,/refetchIntervalInBackground:false/);
 for(const view of ['overview','audience','vendors','marketing','billing'])assert.ok(src.includes('view==="'+view+'"'));
 assert.doesNotMatch(src,/growthData|mock|\+12%|\+18%|supabase\.from\(/);
 assert.match(src,/production sent\/delivered\/bounced metrics unavailable/);
});
