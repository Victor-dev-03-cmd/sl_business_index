-- REVIEW ONLY. Additive live-scan integration candidate; not applied in production.
-- Keep require_scan false until real provider/privacy/retention and actual browser QA pass.
BEGIN;
ALTER TABLE brv2_private.config ADD COLUMN require_scan boolean NOT NULL DEFAULT false;
ALTER TABLE brv2_private.applications ADD COLUMN scan_consent_at timestamptz,
 ADD COLUMN scan_report jsonb, ADD COLUMN scan_digests jsonb, ADD COLUMN scan_recorded_at timestamptz,
 ADD CONSTRAINT scan_receipt_complete CHECK ((scan_report IS NULL AND scan_digests IS NULL AND scan_recorded_at IS NULL) OR
 (scan_report IS NOT NULL AND scan_digests IS NOT NULL AND scan_recorded_at IS NOT NULL AND scan_consent_at IS NOT NULL));
-- Abandoned private attempts are retained for controlled cleanup; never visible to staff queue.
ALTER TABLE brv2_private.applications DROP CONSTRAINT applications_state_check;
ALTER TABLE brv2_private.applications ADD CONSTRAINT applications_state_check CHECK(state IN ('UPLOADING','RECEIVED','ABANDONED'));
ALTER TABLE brv2_private.applications DROP CONSTRAINT applications_owner_id_key;
CREATE UNIQUE INDEX brv2_one_active_application ON brv2_private.applications(owner_id) WHERE state<>'ABANDONED';
CREATE FUNCTION brv2_private.scan_required() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT coalesce((SELECT require_scan FROM brv2_private.config WHERE singleton),false)
$$;
CREATE FUNCTION brv2_private.scan_consent(p_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT brv2_private.enabled() OR NOT brv2_private.scan_required() THEN RETURN false; END IF;
 UPDATE brv2_private.applications SET scan_consent_at=coalesce(scan_consent_at,clock_timestamp()) WHERE id=p_id AND owner_id=auth.uid() AND state='UPLOADING';
 RETURN FOUND;
END $$;
CREATE FUNCTION brv2_private.abandon_scan(p_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT brv2_private.enabled() OR NOT brv2_private.scan_required() THEN RETURN false; END IF;
 UPDATE brv2_private.applications SET state='ABANDONED' WHERE id=p_id AND owner_id=auth.uid() AND state='UPLOADING';
 IF FOUND THEN RETURN true; END IF;
 RETURN EXISTS(SELECT 1 FROM brv2_private.applications WHERE id=p_id AND owner_id=auth.uid() AND state='ABANDONED');
END $$;
CREATE FUNCTION public.slbi_br_v2_scan_consent(p_id uuid) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog AS $$ SELECT brv2_private.scan_consent(p_id) $$;
CREATE FUNCTION public.slbi_br_v2_abandon_scan(p_id uuid) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog AS $$ SELECT brv2_private.abandon_scan(p_id) $$;
REVOKE ALL ON FUNCTION brv2_private.scan_required(),brv2_private.scan_consent(uuid),brv2_private.abandon_scan(uuid),public.slbi_br_v2_scan_consent(uuid),public.slbi_br_v2_abandon_scan(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION brv2_private.scan_consent(uuid),brv2_private.abandon_scan(uuid),public.slbi_br_v2_scan_consent(uuid),public.slbi_br_v2_abandon_scan(uuid) TO authenticated;
CREATE FUNCTION brv2_private.active_scan() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT id FROM brv2_private.applications WHERE owner_id=auth.uid() AND state='UPLOADING' AND brv2_private.enabled() AND brv2_private.scan_required()
$$;
CREATE FUNCTION public.slbi_br_v2_active_scan() RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog AS $$ SELECT brv2_private.active_scan() $$;
REVOKE ALL ON FUNCTION brv2_private.active_scan(),public.slbi_br_v2_active_scan() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION brv2_private.active_scan(),public.slbi_br_v2_active_scan() TO authenticated;
-- Only the dedicated server worker may read the frozen payload and write a scan receipt.
CREATE FUNCTION brv2_private.scan_load(p_owner uuid,p_id uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT jsonb_build_object('ownerId',a.owner_id,'applicationId',a.id,'state',a.state,'revision',1,'consentRecorded',true,'form',a.payload,'slots',a.slots,'receipt',a.scan_report,'asOf',to_char(now() AT TIME ZONE 'Asia/Colombo','YYYY-MM-DD'))
 FROM brv2_private.applications a WHERE a.owner_id=p_owner AND a.id=p_id AND a.state='UPLOADING' AND a.scan_consent_at IS NOT NULL AND brv2_private.enabled() AND brv2_private.scan_required()
$$;
CREATE FUNCTION brv2_private.scan_record(p_owner uuid,p_id uuid,p_digests jsonb,p_report jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a brv2_private.applications%ROWTYPE; s jsonb; k text; expected text[];
BEGIN
 IF NOT brv2_private.enabled() OR NOT brv2_private.scan_required() THEN RETURN false; END IF;
 SELECT * INTO a FROM brv2_private.applications WHERE id=p_id AND owner_id=p_owner AND state='UPLOADING' FOR UPDATE;
 IF NOT FOUND OR a.scan_consent_at IS NULL OR a.scan_report IS NOT NULL THEN RETURN false; END IF;
 expected:=ARRAY['proof'];IF NOT (a.payload->>'registered')::boolean THEN expected:=array_append(expected,'portrait');END IF;
 IF a.payload->>'tinNumber'<>'' THEN expected:=array_append(expected,'tin');END IF;
 IF jsonb_typeof(p_digests) IS DISTINCT FROM 'object' OR (SELECT count(*) FROM jsonb_object_keys(p_digests))<>cardinality(expected) OR NOT(p_digests ?& expected) THEN RETURN false;END IF;
 FOREACH k IN ARRAY expected LOOP
 IF coalesce(p_digests->>k,'') !~ '^[0-9a-f]{64}$' OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(a.slots) x WHERE x->>'key'=k) THEN RETURN false;END IF;
 END LOOP;
 IF jsonb_typeof(p_report) IS DISTINCT FROM 'object' OR p_report->>'status' IS DISTINCT FROM 'READY_FOR_ADMIN_REVIEW' OR p_report->>'official_verification' IS DISTINCT FROM 'NOT_CHECKED' OR octet_length(p_report::text)>16000 THEN RETURN false;END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(a.slots) x WHERE NOT EXISTS(SELECT 1 FROM storage.objects o WHERE o.bucket_id='br-v2-private-intake' AND o.name=a.owner_id::text||'/'||a.id::text||'/'||(x->>'key')||'.'||brv2_private.ext(x->>'mime') AND o.metadata->>'size'=x->>'bytes' AND o.metadata->>'mimetype'=x->>'mime')) THEN RETURN false;END IF;
 UPDATE brv2_private.applications SET scan_report=p_report,scan_digests=p_digests,scan_recorded_at=clock_timestamp() WHERE id=p_id;
 RETURN true;
END $$;
-- Direct RPC or alternative client cannot bypass a required receipt.
CREATE FUNCTION brv2_private.guard_scan_finish() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.state='RECEIVED' AND OLD.state IS DISTINCT FROM 'RECEIVED' AND brv2_private.scan_required() AND (OLD.state IS DISTINCT FROM 'UPLOADING' OR NEW.scan_report IS NULL OR NEW.scan_report->>'status' IS DISTINCT FROM 'READY_FOR_ADMIN_REVIEW') THEN
 RAISE EXCEPTION 'Document scan receipt required' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER brv2_scan_finish_guard BEFORE UPDATE OF state ON brv2_private.applications FOR EACH ROW EXECUTE FUNCTION brv2_private.guard_scan_finish();
-- Serialize an owner's staged attempts; abandoned attempts cannot be used for unbounded uploads.
CREATE FUNCTION brv2_private.guard_scan_attempt() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF brv2_private.scan_required() THEN
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.owner_id::text,0));
 IF NOT EXISTS(SELECT 1 FROM brv2_private.applications WHERE id=NEW.id AND owner_id=NEW.owner_id) AND (SELECT count(*) FROM brv2_private.applications WHERE owner_id=NEW.owner_id AND created_at>=clock_timestamp()-interval '24 hours')>=6 THEN RAISE EXCEPTION 'Registration attempt limit' USING ERRCODE='23514';END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER brv2_scan_attempt_guard BEFORE INSERT ON brv2_private.applications FOR EACH ROW EXECUTE FUNCTION brv2_private.guard_scan_attempt();
REVOKE ALL ON FUNCTION brv2_private.guard_scan_attempt() FROM PUBLIC,anon,authenticated;
-- Separate bounded real-scan budget. Reservation is not a provider invoice ceiling.
CREATE TABLE brv2_private.scan_usage(day date PRIMARY KEY,requests integer NOT NULL CHECK(requests BETWEEN 0 AND 100));
CREATE TABLE brv2_private.scan_owner_usage(owner_id uuid NOT NULL,day date NOT NULL,requests integer NOT NULL CHECK(requests BETWEEN 0 AND 12),PRIMARY KEY(owner_id,day));
CREATE TABLE brv2_private.scan_month_usage(month date PRIMARY KEY,reserved_microusd bigint NOT NULL CHECK(reserved_microusd BETWEEN 0 AND 10000000));
ALTER TABLE brv2_private.scan_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE brv2_private.scan_owner_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE brv2_private.scan_month_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON brv2_private.scan_usage,brv2_private.scan_owner_usage,brv2_private.scan_month_usage FROM PUBLIC,anon,authenticated;
CREATE FUNCTION brv2_private.scan_reserve(p_owner uuid,p_id uuid,p_daily integer,p_monthly integer,p_tokens integer) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE d date:=(clock_timestamp() AT TIME ZONE 'UTC')::date; m date:=date_trunc('month',d)::date; n int; own int; cost bigint;
BEGIN
 IF p_daily IS NULL OR p_monthly IS NULL OR p_tokens IS NULL OR p_daily NOT BETWEEN 1 AND 100 OR p_monthly NOT BETWEEN 1 AND 10 OR p_tokens NOT IN (512,4096) THEN RETURN false;END IF;
 IF brv2_private.scan_load(p_owner,p_id) IS NULL THEN RETURN false;END IF;
 INSERT INTO brv2_private.scan_month_usage VALUES(m,0) ON CONFLICT DO NOTHING;
 SELECT reserved_microusd INTO cost FROM brv2_private.scan_month_usage WHERE month=m FOR UPDATE;
 INSERT INTO brv2_private.scan_usage VALUES(d,0) ON CONFLICT DO NOTHING;
 SELECT requests INTO n FROM brv2_private.scan_usage WHERE day=d FOR UPDATE;
 INSERT INTO brv2_private.scan_owner_usage VALUES(p_owner,d,0) ON CONFLICT DO NOTHING;
 SELECT requests INTO own FROM brv2_private.scan_owner_usage WHERE owner_id=p_owner AND day=d FOR UPDATE;
 IF n>=p_daily OR own>=12 OR cost+50000>p_monthly::bigint*1000000 THEN RETURN false;END IF;
 UPDATE brv2_private.scan_month_usage SET reserved_microusd=cost+50000 WHERE month=m;
 UPDATE brv2_private.scan_usage SET requests=n+1 WHERE day=d;
 UPDATE brv2_private.scan_owner_usage SET requests=own+1 WHERE owner_id=p_owner AND day=d;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION brv2_private.scan_load(uuid,uuid),brv2_private.scan_record(uuid,uuid,jsonb,jsonb),brv2_private.scan_reserve(uuid,uuid,integer,integer,integer),brv2_private.guard_scan_finish() FROM PUBLIC,anon,authenticated;
-- Deployment-specific dedicated worker login must be granted USAGE on brv2_private and EXECUTE only on scan_load, scan_record, scan_reserve. No login credential created here.
CREATE OR REPLACE FUNCTION brv2_private.staff_detail(p_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a brv2_private.applications%ROWTYPE;
BEGIN
 IF NOT brv2_private.is_staff() THEN RETURN NULL; END IF;
 SELECT * INTO a FROM brv2_private.applications WHERE id=p_id AND state='RECEIVED';
 IF NOT FOUND THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('id',a.id,'receivedAt',a.received_at,'payload',a.payload,'slots',a.slots,'decision',a.review_decision,'scanReport',a.scan_report);
END $$;
COMMIT;
