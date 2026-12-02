-- REVIEW ONLY. Never run on live DB without scoped approval, backup/restore and external copy.
-- Real private intake; no public business row or provider call. Independent activation gate defaults OFF.
BEGIN;
CREATE SCHEMA brv2_private;
REVOKE ALL ON SCHEMA brv2_private FROM PUBLIC;
GRANT USAGE ON SCHEMA brv2_private TO authenticated;
CREATE TABLE brv2_private.config(singleton boolean PRIMARY KEY CHECK(singleton), enabled boolean NOT NULL DEFAULT false);
INSERT INTO brv2_private.config(singleton) VALUES(true);
CREATE TABLE brv2_private.applications(
 id uuid PRIMARY KEY, owner_id uuid NOT NULL UNIQUE REFERENCES auth.users(id),
 payload jsonb NOT NULL, slots jsonb NOT NULL,
 state text NOT NULL DEFAULT 'UPLOADING' CHECK(state IN ('UPLOADING','RECEIVED')),
 created_at timestamptz NOT NULL DEFAULT now(), received_at timestamptz,
 CHECK((state='RECEIVED')=(received_at IS NOT NULL))
);
ALTER TABLE brv2_private.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE brv2_private.config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA brv2_private FROM PUBLIC,anon,authenticated;
CREATE FUNCTION brv2_private.enabled() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT coalesce((SELECT enabled FROM brv2_private.config WHERE singleton),false)
$$;
CREATE FUNCTION brv2_private.ext(mime text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$
 SELECT CASE mime WHEN 'image/jpeg' THEN 'jpg' WHEN 'image/png' THEN 'png' WHEN 'image/webp' THEN 'webp' WHEN 'application/pdf' THEN 'pdf' END
$$;
CREATE FUNCTION brv2_private.valid_location(loc jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog AS $$
DECLARE k text; districts text[]:=ARRAY['Colombo','Gampaha','Kalutara','Kandy','Matale','Nuwara Eliya','Galle','Matara','Hambantota','Jaffna','Kilinochchi','Mannar','Mullaitivu','Vavuniya','Ampara','Batticaloa','Trincomalee','Kurunegala','Puttalam','Anuradhapura','Polonnaruwa','Badulla','Moneragala','Kegalle','Ratnapura'];
BEGIN
 IF jsonb_typeof(loc) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
 k:=loc->>'kind';
 IF k='online' THEN RETURN loc=jsonb_build_object('kind','online'); END IF;
 IF k='home' THEN RETURN loc ?& ARRAY['kind','district'] AND (SELECT count(*) FROM jsonb_object_keys(loc))=2 AND coalesce(loc->>'district'=ANY(districts),false); END IF;
 IF k='service' THEN
  IF NOT(loc ?& ARRAY['kind','districts']) OR (SELECT count(*) FROM jsonb_object_keys(loc))<>2 OR jsonb_typeof(loc->'districts') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  RETURN jsonb_array_length(loc->'districts') BETWEEN 1 AND 25 AND
    NOT EXISTS(SELECT 1 FROM jsonb_array_elements_text(loc->'districts') d WHERE NOT(d=ANY(districts))) AND
    (SELECT count(DISTINCT d) FROM jsonb_array_elements_text(loc->'districts') d)=jsonb_array_length(loc->'districts');
 END IF;
 IF k IS DISTINCT FROM 'physical' OR NOT(loc ?& ARRAY['kind','district','locality','address','lat','lng']) OR (SELECT count(*) FROM jsonb_object_keys(loc))<>6 THEN RETURN false; END IF;
 RETURN coalesce(loc->>'district'=ANY(districts),false) AND jsonb_typeof(loc->'locality')='string' AND length(btrim(loc->>'locality')) BETWEEN 2 AND 100 AND
  jsonb_typeof(loc->'address')='string' AND length(btrim(loc->>'address')) BETWEEN 10 AND 240 AND
  jsonb_typeof(loc->'lat')='number' AND jsonb_typeof(loc->'lng')='number' AND
  (loc->>'lat')::numeric BETWEEN 5.5 AND 10.3 AND (loc->>'lng')::numeric BETWEEN 79.2 AND 82.3;
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN false;
END $$;
CREATE FUNCTION brv2_private.begin_intake(p_id uuid,p_payload jsonb,p_slots jsonb) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE u uuid:=auth.uid(); a brv2_private.applications%ROWTYPE; s jsonb; k text; m text; n integer; seen text[]:=ARRAY[]::text[]; v text; limitn int; uploaded jsonb;
BEGIN
 IF u IS NULL OR NOT brv2_private.enabled() OR NOT EXISTS(SELECT 1 FROM auth.users WHERE id=u AND email_confirmed_at IS NOT NULL) OR p_id IS NULL THEN RETURN NULL; END IF;
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR NOT(p_payload ?& ARRAY['business','category','description','owner','email','phone','website','hours','identifier','tinNumber','registered','location','branches','plan','annual']) OR (SELECT count(*) FROM jsonb_object_keys(p_payload))<>15 OR octet_length(p_payload::text)>56000 THEN RETURN NULL; END IF;
 FOREACH k IN ARRAY ARRAY['business','category','description','owner','email','phone','website','hours','identifier','tinNumber'] LOOP
  IF jsonb_typeof(p_payload->k) IS DISTINCT FROM 'string' THEN RETURN NULL; END IF;
  v:=btrim(p_payload->>k);
  limitn:=CASE k WHEN 'description' THEN 1500 WHEN 'email' THEN 254 WHEN 'website' THEN 300 WHEN 'phone' THEN 20 WHEN 'identifier' THEN 100 WHEN 'tinNumber' THEN 40 ELSE 160 END;
  IF length(v)>limitn OR v ~ '[[:cntrl:]]' AND k<>'description' OR (k=ANY(ARRAY['business','category','owner','email','phone','identifier']) AND length(v)=0) THEN RETURN NULL; END IF;
 END LOOP;
 IF NOT EXISTS(SELECT 1 FROM public.categories WHERE name=p_payload->>'category') OR p_payload->>'email' !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR p_payload->>'phone' !~ '^[+0-9][0-9 ()-]{6,19}$' OR (p_payload->>'website'<>'' AND p_payload->>'website' !~ '^https?://[^[:space:]]+$') THEN RETURN NULL; END IF;
 IF jsonb_typeof(p_payload->'registered') IS DISTINCT FROM 'boolean' OR jsonb_typeof(p_payload->'annual') IS DISTINCT FROM 'boolean' OR coalesce(p_payload->>'plan','') NOT IN ('Basic','Plus','Pro') THEN RETURN NULL; END IF;
 IF NOT (p_payload->>'registered')::boolean AND p_payload->>'identifier' !~ '^([0-9]{9}[VvXx]|[0-9]{12})$' THEN RETURN NULL; END IF;
 IF (p_payload->>'tinNumber'<>'' AND p_payload->>'tinNumber' !~ '^[0-9]{9}$') OR ((now() AT TIME ZONE 'Asia/Colombo')::date >= DATE '2027-04-01' AND p_payload->>'tinNumber'='') THEN RETURN NULL; END IF;
 IF NOT brv2_private.valid_location(p_payload->'location') OR jsonb_typeof(p_payload->'branches') IS DISTINCT FROM 'array' THEN RETURN NULL; END IF;
 n:=jsonb_array_length(p_payload->'branches');
 -- 100 is a per-intake transport cap, not a company entitlement limit.
 IF n>100 OR (p_payload->>'plan'='Basic' AND n>0) OR (p_payload->>'plan'='Plus' AND n>3) THEN RETURN NULL; END IF;
 FOR s IN SELECT value FROM jsonb_array_elements(p_payload->'branches') LOOP
  IF s->>'kind' IS DISTINCT FROM 'physical' OR NOT brv2_private.valid_location(s) THEN RETURN NULL; END IF;
 END LOOP;
 IF jsonb_typeof(p_slots) IS DISTINCT FROM 'array' THEN RETURN NULL; END IF;
 IF jsonb_array_length(p_slots) NOT BETWEEN 1 AND 5 THEN RETURN NULL; END IF;
 FOR s IN SELECT value FROM jsonb_array_elements(p_slots) LOOP
  IF jsonb_typeof(s) IS DISTINCT FROM 'object' OR NOT(s ?& ARRAY['key','mime','bytes']) OR (SELECT count(*) FROM jsonb_object_keys(s))<>3 THEN RETURN NULL; END IF;
  k:=s->>'key';m:=s->>'mime';
  IF coalesce(k,'') NOT IN ('logo','cover','proof','tin','portrait') OR k=ANY(seen) OR brv2_private.ext(m) IS NULL OR jsonb_typeof(s->'bytes') IS DISTINCT FROM 'number' OR coalesce(s->>'bytes','') !~ '^[0-9]{1,8}$' THEN RETURN NULL; END IF;
  n:=(s->>'bytes')::int;IF n<1 OR n>10485760 THEN RETURN NULL; END IF;
  IF (k IN ('proof','tin') AND m NOT IN ('image/jpeg','image/png','application/pdf')) OR (k IN ('logo','cover','portrait') AND m NOT IN ('image/jpeg','image/png','image/webp')) OR (k='portrait' AND (p_payload->>'registered')::boolean) THEN RETURN NULL; END IF;
  seen:=array_append(seen,k);
 END LOOP;
 IF NOT('proof'=ANY(seen)) OR ('tin'=ANY(seen)) IS DISTINCT FROM (p_payload->>'tinNumber'<>'') THEN RETURN NULL; END IF;
 INSERT INTO brv2_private.applications(id,owner_id,payload,slots) VALUES(p_id,u,p_payload,p_slots) ON CONFLICT DO NOTHING;
 SELECT * INTO a FROM brv2_private.applications WHERE id=p_id AND owner_id=u FOR UPDATE;
 IF NOT FOUND OR a.payload<>p_payload OR a.slots<>p_slots THEN RETURN NULL; END IF;
 SELECT coalesce(jsonb_agg(x->>'key'),'[]'::jsonb) INTO uploaded FROM jsonb_array_elements(a.slots) x
 WHERE EXISTS(SELECT 1 FROM storage.objects o WHERE o.bucket_id='br-v2-private-intake' AND o.name=u::text||'/'||a.id::text||'/'||(x->>'key')||'.'||brv2_private.ext(x->>'mime') AND o.metadata->>'size'=x->>'bytes' AND o.metadata->>'mimetype'=x->>'mime');
 RETURN jsonb_build_object('status',a.state,'uploaded',uploaded);
END $$;
CREATE FUNCTION brv2_private.can_upload(object_name text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT brv2_private.enabled() AND EXISTS(
 SELECT 1 FROM brv2_private.applications a CROSS JOIN LATERAL jsonb_array_elements(a.slots) s
 WHERE a.owner_id=auth.uid() AND a.state='UPLOADING' AND object_name=a.owner_id::text||'/'||a.id::text||'/'||(s->>'key')||'.'||brv2_private.ext(s->>'mime'))
$$;
CREATE FUNCTION brv2_private.can_read(object_name text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM brv2_private.applications a CROSS JOIN LATERAL jsonb_array_elements(a.slots) s WHERE a.owner_id=auth.uid() AND object_name=a.owner_id::text||'/'||a.id::text||'/'||(s->>'key')||'.'||brv2_private.ext(s->>'mime'))
$$;
CREATE FUNCTION brv2_private.finish_intake(p_id uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a brv2_private.applications%ROWTYPE;
BEGIN
 IF auth.uid() IS NULL OR NOT brv2_private.enabled() THEN RETURN NULL; END IF;
 SELECT * INTO a FROM brv2_private.applications WHERE id=p_id AND owner_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF a.state='RECEIVED' THEN RETURN 'RECEIVED'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(a.slots) s WHERE NOT EXISTS(SELECT 1 FROM storage.objects o WHERE o.bucket_id='br-v2-private-intake' AND o.name=a.owner_id::text||'/'||a.id::text||'/'||(s->>'key')||'.'||brv2_private.ext(s->>'mime') AND o.metadata->>'size'=s->>'bytes' AND o.metadata->>'mimetype'=s->>'mime')) THEN RETURN NULL; END IF;
 UPDATE brv2_private.applications SET state='RECEIVED',received_at=clock_timestamp() WHERE id=a.id;
 -- RECEIVED means files present, not content-scanned, not identity/ownership verified or approved.
 RETURN 'RECEIVED';
END $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA brv2_private FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION brv2_private.begin_intake(uuid,jsonb,jsonb),brv2_private.finish_intake(uuid),brv2_private.can_upload(text),brv2_private.can_read(text) TO authenticated;
-- The exposed RPC wrappers are invoker functions; definer implementations remain in private schema.
CREATE FUNCTION public.slbi_br_v2_begin(p_id uuid,p_payload jsonb,p_slots jsonb) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog AS $$SELECT brv2_private.begin_intake(p_id,p_payload,p_slots)$$;
CREATE FUNCTION public.slbi_br_v2_finish(p_id uuid) RETURNS text LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog AS $$SELECT brv2_private.finish_intake(p_id)$$;
REVOKE ALL ON FUNCTION public.slbi_br_v2_begin(uuid,jsonb,jsonb),public.slbi_br_v2_finish(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.slbi_br_v2_begin(uuid,jsonb,jsonb),public.slbi_br_v2_finish(uuid) TO authenticated;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types) VALUES('br-v2-private-intake','br-v2-private-intake',false,10485760,ARRAY['image/jpeg','image/png','image/webp','application/pdf']);
-- Restrictive guards prevent pre-existing permissive storage policies from widening the new bucket.
CREATE POLICY brv2_insert_guard ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK(bucket_id<>'br-v2-private-intake' OR brv2_private.can_upload(name));
CREATE POLICY brv2_insert_own ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='br-v2-private-intake' AND brv2_private.can_upload(name));
CREATE POLICY brv2_select_guard ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated USING(bucket_id<>'br-v2-private-intake' OR brv2_private.can_read(name));
CREATE POLICY brv2_select_own ON storage.objects FOR SELECT TO authenticated USING(bucket_id='br-v2-private-intake' AND brv2_private.can_read(name));
CREATE POLICY brv2_no_anon ON storage.objects AS RESTRICTIVE FOR ALL TO anon USING(bucket_id<>'br-v2-private-intake') WITH CHECK(bucket_id<>'br-v2-private-intake');
CREATE POLICY brv2_no_update ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated USING(bucket_id<>'br-v2-private-intake') WITH CHECK(bucket_id<>'br-v2-private-intake');
CREATE POLICY brv2_no_delete ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated USING(bucket_id<>'br-v2-private-intake');

-- Actual staff review: separate from publication, no provider or entitlement changes.
ALTER TABLE brv2_private.applications ADD COLUMN reviewed_by uuid REFERENCES auth.users(id),
 ADD COLUMN reviewed_at timestamptz, ADD COLUMN review_decision text CHECK(review_decision IN ('EVIDENCE_REVIEWED','CORRECTION_REQUIRED')),
 ADD CONSTRAINT review_complete CHECK((reviewed_by IS NULL AND reviewed_at IS NULL AND review_decision IS NULL) OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND review_decision IS NOT NULL AND state='RECEIVED'));
CREATE FUNCTION brv2_private.is_staff() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT auth.uid() IS NOT NULL AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.role::text IN ('admin','ceo'))
$$;
CREATE FUNCTION brv2_private.staff_list(p_after timestamptz DEFAULT NULL,p_after_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb;
BEGIN
 IF NOT brv2_private.is_staff() THEN RETURN NULL; END IF;
 IF (p_after IS NULL) IS DISTINCT FROM (p_after_id IS NULL) THEN RETURN NULL; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.id,'name',a.payload->>'business','category',a.payload->>'category','registered',a.payload->'registered','receivedAt',a.received_at,'decision',a.review_decision) ORDER BY a.received_at DESC,a.id DESC),'[]'::jsonb)
 INTO result FROM (SELECT * FROM brv2_private.applications WHERE state='RECEIVED' AND (p_after IS NULL OR (received_at,id)<(p_after,p_after_id)) ORDER BY received_at DESC,id DESC LIMIT 25) a;
 RETURN result;
END $$;
CREATE FUNCTION brv2_private.staff_detail(p_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a brv2_private.applications%ROWTYPE;
BEGIN
 IF NOT brv2_private.is_staff() THEN RETURN NULL; END IF;
 SELECT * INTO a FROM brv2_private.applications WHERE id=p_id AND state='RECEIVED';
 IF NOT FOUND THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('id',a.id,'receivedAt',a.received_at,'payload',a.payload,'slots',a.slots,'decision',a.review_decision);
END $$;
CREATE FUNCTION brv2_private.staff_object(p_id uuid,p_key text) RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result text;
BEGIN
 IF NOT brv2_private.is_staff() OR coalesce(p_key,'') NOT IN ('logo','cover','proof','tin','portrait') THEN RETURN NULL; END IF;
 SELECT a.owner_id::text||'/'||a.id::text||'/'||(s->>'key')||'.'||brv2_private.ext(s->>'mime') INTO result
 FROM brv2_private.applications a CROSS JOIN LATERAL jsonb_array_elements(a.slots) s
 WHERE a.id=p_id AND a.state='RECEIVED' AND s->>'key'=p_key;
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION brv2_private.can_read(object_name text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM brv2_private.applications a CROSS JOIN LATERAL jsonb_array_elements(a.slots) s WHERE (a.owner_id=auth.uid() OR (a.state='RECEIVED' AND brv2_private.is_staff())) AND object_name=a.owner_id::text||'/'||a.id::text||'/'||(s->>'key')||'.'||brv2_private.ext(s->>'mime'))
$$;
CREATE FUNCTION brv2_private.staff_record_review(p_id uuid,p_decision text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NOT brv2_private.is_staff() OR coalesce(p_decision,'') NOT IN ('EVIDENCE_REVIEWED','CORRECTION_REQUIRED') THEN RETURN false; END IF;
 UPDATE brv2_private.applications SET reviewed_by=auth.uid(),reviewed_at=clock_timestamp(),review_decision=p_decision WHERE id=p_id AND state='RECEIVED' AND review_decision IS NULL;
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION brv2_private.is_staff(),brv2_private.staff_list(timestamptz,uuid),brv2_private.staff_detail(uuid),brv2_private.staff_object(uuid,text),brv2_private.staff_record_review(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION brv2_private.staff_list(timestamptz,uuid),brv2_private.staff_detail(uuid),brv2_private.staff_object(uuid,text),brv2_private.staff_record_review(uuid,text) TO authenticated;
CREATE FUNCTION public.slbi_br_v2_staff_list(p_after timestamptz DEFAULT NULL,p_after_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog AS $$SELECT brv2_private.staff_list(p_after,p_after_id)$$;
CREATE FUNCTION public.slbi_br_v2_staff_detail(p_id uuid) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog AS $$SELECT brv2_private.staff_detail(p_id)$$;
CREATE FUNCTION public.slbi_br_v2_staff_object(p_id uuid,p_key text) RETURNS text LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog AS $$SELECT brv2_private.staff_object(p_id,p_key)$$;
CREATE FUNCTION public.slbi_br_v2_staff_record_review(p_id uuid,p_decision text) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog AS $$SELECT brv2_private.staff_record_review(p_id,p_decision)$$;
REVOKE ALL ON FUNCTION public.slbi_br_v2_staff_list(timestamptz,uuid),public.slbi_br_v2_staff_detail(uuid),public.slbi_br_v2_staff_object(uuid,text),public.slbi_br_v2_staff_record_review(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.slbi_br_v2_staff_list(timestamptz,uuid),public.slbi_br_v2_staff_detail(uuid),public.slbi_br_v2_staff_object(uuid,text),public.slbi_br_v2_staff_record_review(uuid,text) TO authenticated;

COMMIT;
