-- ADM-AN-01: aggregate-only staff analytics; no table/policy mutations.
-- Rollback: DROP FUNCTION public.slbi_admin_analytics_v2(integer);
-- DROP FUNCTION slbi_p0_internal.admin_analytics_v2(integer);
CREATE FUNCTION slbi_p0_internal.admin_analytics_v2(p_days integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $fn$
DECLARE
  actor_role text;
  end_at timestamptz := now();
  first_day date;
  start_at timestamptz;
  result jsonb;
BEGIN
  SELECT p.role::text INTO actor_role FROM public.profiles p WHERE p.id=auth.uid();
  IF actor_role IS NULL OR actor_role NOT IN ('admin','ceo') THEN
    RAISE EXCEPTION 'Staff access required' USING ERRCODE='42501';
  END IF;
  IF p_days IS NULL OR p_days NOT IN (7,30,90) THEN
    RAISE EXCEPTION 'Invalid period' USING ERRCODE='22023';
  END IF;
  first_day := (end_at AT TIME ZONE 'Asia/Colombo')::date - (p_days-1);
  start_at := first_day::timestamp AT TIME ZONE 'Asia/Colombo';
  WITH dates AS (
    SELECT first_day+i AS d FROM pg_catalog.generate_series(0,p_days-1) i
  ), u AS (
    SELECT (created_at AT TIME ZONE 'Asia/Colombo')::date d,count(*) n FROM public.profiles WHERE created_at>=start_at AND created_at<end_at GROUP BY 1
  ), b AS (
    SELECT (created_at AT TIME ZONE 'Asia/Colombo')::date d,count(*) n FROM public.businesses WHERE created_at>=start_at AND created_at<end_at GROUP BY 1
  ), l AS (
    SELECT (created_at AT TIME ZONE 'Asia/Colombo')::date d,count(*) n FROM public.leads WHERE created_at>=start_at AND created_at<end_at GROUP BY 1
  ), c AS (
    SELECT (created_at AT TIME ZONE 'Asia/Colombo')::date d,count(*) n FROM public.marketing_campaigns WHERE created_at>=start_at AND created_at<end_at GROUP BY 1
  ), t AS (
    SELECT (created_at AT TIME ZONE 'Asia/Colombo')::date d,
      count(*) FILTER(WHERE event_type='view') views,
      count(*) FILTER(WHERE event_type='call_click') calls,
      count(*) FILTER(WHERE event_type='location_click') locations,
      count(*) FILTER(WHERE event_type='lead_form_submit') submissions
    FROM public.analytics_logs WHERE actor_role='admin' AND created_at>=start_at AND created_at<end_at GROUP BY 1
  ), series AS (
    SELECT jsonb_agg(jsonb_build_object('date',dates.d,'users',coalesce(u.n,0),'listings',coalesce(b.n,0),'leads',coalesce(l.n,0),'campaigns',coalesce(c.n,0),
      'views',CASE WHEN actor_role='admin' THEN coalesce(t.views,0) END,
      'calls',CASE WHEN actor_role='admin' THEN coalesce(t.calls,0) END,
      'locations',CASE WHEN actor_role='admin' THEN coalesce(t.locations,0) END,
      'submissions',CASE WHEN actor_role='admin' THEN coalesce(t.submissions,0) END) ORDER BY dates.d) data
    FROM dates LEFT JOIN u USING(d) LEFT JOIN b USING(d) LEFT JOIN l USING(d) LEFT JOIN c USING(d) LEFT JOIN t USING(d)
  )
  SELECT jsonb_build_object(
    'generatedAt',end_at,'startDate',first_day,'endDate',(end_at AT TIME ZONE 'Asia/Colombo')::date,
    'trafficAllowed',actor_role='admin',
    'totals',jsonb_build_object(
      'users',(SELECT count(*) FROM public.profiles),
      'vendors',(SELECT count(*) FROM public.profiles WHERE role::text='vendor'),
      'listings',(SELECT count(*) FROM public.businesses),
      'approved',(SELECT count(*) FROM public.businesses WHERE status='approved'),
      'pending',(SELECT count(*) FROM public.businesses WHERE status='pending'),
      'verifications',(SELECT count(*) FROM public.verifications WHERE status='pending'),
      'reviewQueue',(SELECT count(*) FROM public.reviews WHERE moderation_status='pending'),
      'activeSubscriptions',(SELECT count(*) FROM public.subscriptions WHERE status='active'),
      'paidInvoiceRecords',(SELECT count(*) FROM public.invoices WHERE status='paid')
    ),
    'series',series.data,
    'listingStatus', (SELECT coalesce(jsonb_agg(jsonb_build_object('name',label,'value',n) ORDER BY label),'[]'::jsonb) FROM (SELECT CASE WHEN status IN ('approved','pending','rejected') THEN status ELSE 'other' END label,count(*) n FROM public.businesses GROUP BY 1) s),
    'plans',(SELECT coalesce(jsonb_agg(jsonb_build_object('name',label,'value',n) ORDER BY n DESC,label),'[]'::jsonb) FROM (SELECT CASE WHEN plan_name IN ('Basic','Basic Zero','Plus','Pro','Professional','Enterprise','Free') THEN plan_name ELSE 'Other' END label,count(*) n FROM public.subscriptions WHERE status='active' GROUP BY 1) s),
    'ratings',(SELECT coalesce(jsonb_agg(jsonb_build_object('name',rating::text,'value',n) ORDER BY rating),'[]'::jsonb) FROM (SELECT rating,count(*) n FROM public.reviews WHERE is_approved IS TRUE AND rating BETWEEN 1 AND 5 GROUP BY rating) s),
    'marketing',jsonb_build_object(
      'campaignRecords',(SELECT count(*) FROM public.marketing_campaigns WHERE created_at>=start_at AND created_at<end_at),
      'posterJobs',(SELECT count(*) FROM public.marketing_poster_jobs WHERE created_at>=start_at AND created_at<end_at),
      'captionDrafts',(SELECT count(*) FROM public.marketing_ai_drafts WHERE created_at>=start_at AND created_at<end_at),
      'emailDrafts',(SELECT count(*) FROM public.marketing_email_campaign_drafts WHERE created_at>=start_at AND created_at<end_at),
      'emailTests',(SELECT count(*) FROM public.marketing_email_test_sends WHERE created_at>=start_at AND created_at<end_at),
      'connectedAccounts',(SELECT count(*) FROM public.marketing_connections WHERE status='connected'),
      'creditJobs',(SELECT count(*) FROM public.marketing_credit_jobs WHERE created_at>=start_at AND created_at<end_at),
      'completedCreditJobs',(SELECT count(*) FROM public.marketing_credit_jobs WHERE state='completed' AND created_at>=start_at AND created_at<end_at)
    ),
    'campaignStatus',(SELECT coalesce(jsonb_agg(jsonb_build_object('name',label,'value',n) ORDER BY label),'[]'::jsonb) FROM (SELECT CASE WHEN status IN ('drafted','scheduled','posted') THEN status ELSE 'other' END label,count(*) n FROM public.marketing_campaigns WHERE created_at>=start_at AND created_at<end_at GROUP BY 1) s),
    'leadStatus',(SELECT coalesce(jsonb_agg(jsonb_build_object('name',label,'value',n) ORDER BY label),'[]'::jsonb) FROM (SELECT CASE WHEN status IN ('new','contacted','qualified','converted','closed','lost') THEN status ELSE 'other' END label,count(*) n FROM public.leads WHERE created_at>=start_at AND created_at<end_at GROUP BY 1) s),
    'rollouts',(SELECT coalesce(jsonb_agg(jsonb_build_object('app',app_id,'status',CASE WHEN launch_status IN ('live','coming_soon') THEN launch_status ELSE 'other' END) ORDER BY app_id),'[]'::jsonb) FROM public.marketing_studio_app_rollouts WHERE app_id IN ('brand-kit','campaign-planner','caption-lab','content-calendar','email-marketing','leads-crm','leads-workspace','plugin-connectors','poster-editor','social-marketing','voice-agent','workflow-automation'))
  ) INTO result FROM series;
  RETURN result;
END
$fn$;
REVOKE ALL ON FUNCTION slbi_p0_internal.admin_analytics_v2(integer) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION slbi_p0_internal.admin_analytics_v2(integer) TO authenticated;
CREATE FUNCTION public.slbi_admin_analytics_v2(p_days integer)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $fn$ SELECT slbi_p0_internal.admin_analytics_v2(p_days) $fn$;
REVOKE ALL ON FUNCTION public.slbi_admin_analytics_v2(integer) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.slbi_admin_analytics_v2(integer) TO authenticated;
