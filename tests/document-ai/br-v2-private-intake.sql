-- Runs after review-only SQL on disposable fixture database.
BEGIN;
CREATE FUNCTION pg_temp.payload() RETURNS jsonb LANGUAGE sql AS $$
 SELECT '{"business":"Example Business","category":"Professional services","description":"","owner":"Example Person","email":"example@example.invalid","phone":"0770000000","website":"","hours":"","identifier":"SAMPLE-ONLY","tinNumber":"","registered":true,"location":{"kind":"online"},"branches":[],"plan":"Basic","annual":false}'::jsonb
$$;
CREATE FUNCTION pg_temp.slots() RETURNS jsonb LANGUAGE sql AS $$SELECT '[{"key":"proof","mime":"image/png","bytes":100}]'::jsonb$$;
SET LOCAL ROLE authenticated;
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000001',true);
DO $$BEGIN
 IF public.slbi_br_v2_begin('00000000-0000-4000-8000-000000000011',pg_temp.payload(),pg_temp.slots()) IS NOT NULL THEN RAISE EXCEPTION 'disabled gate bypass'; END IF;
END$$;
RESET ROLE;
UPDATE brv2_private.config SET enabled=true;
SET LOCAL ROLE authenticated;
DO $$DECLARE r jsonb;BEGIN
 r:=public.slbi_br_v2_begin('00000000-0000-4000-8000-000000000011',pg_temp.payload(),pg_temp.slots());
 IF r->>'status' IS DISTINCT FROM 'UPLOADING' THEN RAISE EXCEPTION 'valid draft denied'; END IF;
 IF public.slbi_br_v2_begin('00000000-0000-4000-8000-000000000012',pg_temp.payload(),pg_temp.slots()) IS NOT NULL THEN RAISE EXCEPTION 'duplicate application allowed'; END IF;
 IF public.slbi_br_v2_begin('00000000-0000-4000-8000-000000000011',pg_temp.payload()||'{"business":"Changed"}',pg_temp.slots()) IS NOT NULL THEN RAISE EXCEPTION 'mutated retry allowed'; END IF;
 IF public.slbi_br_v2_finish('00000000-0000-4000-8000-000000000011') IS NOT NULL THEN RAISE EXCEPTION 'missing proof accepted'; END IF;
 BEGIN
  PERFORM count(*) FROM brv2_private.applications;
  RAISE EXCEPTION 'private table readable';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  INSERT INTO storage.objects VALUES('br-v2-private-intake','00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000011/unknown.png','{"size":100,"mimetype":"image/png"}');
  RAISE EXCEPTION 'undeclared object accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END$$;
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000002',true);
DO $$BEGIN
 IF public.slbi_br_v2_finish('00000000-0000-4000-8000-000000000011') IS NOT NULL THEN RAISE EXCEPTION 'cross-owner finish'; END IF;
 BEGIN
 INSERT INTO storage.objects VALUES('br-v2-private-intake','00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000011/proof.png','{"size":100,"mimetype":"image/png"}');
 RAISE EXCEPTION 'cross-owner upload'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF public.slbi_br_v2_begin('00000000-0000-4000-8000-000000000022',pg_temp.payload()||'{"category":"Unknown"}',pg_temp.slots()) IS NOT NULL THEN RAISE EXCEPTION 'unknown category accepted'; END IF;
 IF public.slbi_br_v2_begin('00000000-0000-4000-8000-000000000022',pg_temp.payload()||'{"location":{"kind":"home","district":"Jaffna","address":"private address"}}',pg_temp.slots()) IS NOT NULL THEN RAISE EXCEPTION 'private home address accepted'; END IF;
END$$;
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000003',true);
DO $$BEGIN IF public.slbi_br_v2_begin('00000000-0000-4000-8000-000000000033',pg_temp.payload(),pg_temp.slots()) IS NOT NULL THEN RAISE EXCEPTION 'unconfirmed email accepted'; END IF; END$$;
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000001',true);
INSERT INTO storage.objects VALUES('br-v2-private-intake','00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000011/proof.png','{"size":100,"mimetype":"image/png"}');
DO $$DECLARE r jsonb;BEGIN
 r:=public.slbi_br_v2_begin('00000000-0000-4000-8000-000000000011',pg_temp.payload(),pg_temp.slots());
 IF r->'uploaded' IS DISTINCT FROM '["proof"]'::jsonb THEN RAISE EXCEPTION 'retry manifest incorrect'; END IF;
 IF public.slbi_br_v2_finish('00000000-0000-4000-8000-000000000011') IS DISTINCT FROM 'RECEIVED' THEN RAISE EXCEPTION 'receipt denied'; END IF;
 IF public.slbi_br_v2_finish('00000000-0000-4000-8000-000000000011') IS DISTINCT FROM 'RECEIVED' THEN RAISE EXCEPTION 'receipt retry denied'; END IF;
 DELETE FROM storage.objects WHERE bucket_id='br-v2-private-intake';
 IF NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='br-v2-private-intake') THEN RAISE EXCEPTION 'submitted object deleted'; END IF;
END$$;
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000002',true);
DO $$BEGIN IF EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='br-v2-private-intake') THEN RAISE EXCEPTION 'cross-owner read'; END IF; END$$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$BEGIN IF EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='br-v2-private-intake') THEN RAISE EXCEPTION 'anonymous read'; END IF; END$$;
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000002',true);
DO $$BEGIN
 IF public.slbi_br_v2_staff_list() IS NOT NULL OR public.slbi_br_v2_staff_detail('00000000-0000-4000-8000-000000000011') IS NOT NULL OR public.slbi_br_v2_staff_object('00000000-0000-4000-8000-000000000011','proof') IS NOT NULL OR public.slbi_br_v2_staff_record_review('00000000-0000-4000-8000-000000000011','EVIDENCE_REVIEWED') THEN RAISE EXCEPTION 'vendor staff bypass'; END IF;
END$$;
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000004',true);
DO $$DECLARE d jsonb;BEGIN
 d:=public.slbi_br_v2_staff_list();
 IF jsonb_array_length(d)<>1 OR d::text LIKE '%SAMPLE-ONLY%' THEN RAISE EXCEPTION 'queue projection invalid'; END IF;
 d:=public.slbi_br_v2_staff_detail('00000000-0000-4000-8000-000000000011');
 IF d->'payload'->>'identifier' IS DISTINCT FROM 'SAMPLE-ONLY' THEN RAISE EXCEPTION 'staff detail unavailable'; END IF;
 IF public.slbi_br_v2_staff_object('00000000-0000-4000-8000-000000000011','proof') IS NULL OR public.slbi_br_v2_staff_object('00000000-0000-4000-8000-000000000011','../proof') IS NOT NULL THEN RAISE EXCEPTION 'staff object binding'; END IF;
 IF NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='br-v2-private-intake') THEN RAISE EXCEPTION 'staff cannot read submitted object'; END IF;
 IF NOT public.slbi_br_v2_staff_record_review('00000000-0000-4000-8000-000000000011','EVIDENCE_REVIEWED') THEN RAISE EXCEPTION 'staff review denied'; END IF;
 IF public.slbi_br_v2_staff_record_review('00000000-0000-4000-8000-000000000011','CORRECTION_REQUIRED') THEN RAISE EXCEPTION 'duplicate decision accepted'; END IF;
END$$;
RESET ROLE;

ROLLBACK;
