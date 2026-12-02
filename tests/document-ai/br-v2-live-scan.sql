-- Disposable fixture only. Verify the new mandatory receipt gate, privileges and correction.
BEGIN;
UPDATE brv2_private.config SET enabled=true,require_scan=true;
CREATE FUNCTION pg_temp.scan_payload() RETURNS jsonb LANGUAGE sql AS $$
 SELECT '{"business":"Example Business","category":"Professional services","description":"","owner":"Example Person","email":"example@example.invalid","phone":"0770000000","website":"","hours":"","identifier":"SAMPLE-001","tinNumber":"","registered":true,"location":{"kind":"online"},"branches":[],"plan":"Basic","annual":false}'::jsonb
$$;
CREATE FUNCTION pg_temp.scan_slots() RETURNS jsonb LANGUAGE sql AS $$SELECT '[{"key":"proof","mime":"image/png","bytes":100}]'::jsonb$$;
SET LOCAL ROLE authenticated;
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000001',true);
DO $$BEGIN
 IF public.slbi_br_v2_begin('00000000-0000-4000-8000-000000000011',pg_temp.scan_payload(),pg_temp.scan_slots())->>'status' IS DISTINCT FROM 'UPLOADING' THEN RAISE EXCEPTION 'stage denied';END IF;
 IF NOT public.slbi_br_v2_scan_consent('00000000-0000-4000-8000-000000000011') THEN RAISE EXCEPTION 'consent denied';END IF;
 BEGIN PERFORM brv2_private.scan_load('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000011');RAISE EXCEPTION 'worker load exposed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM brv2_private.scan_record('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000011','{}','{}');RAISE EXCEPTION 'worker receipt exposed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM brv2_private.scan_reserve('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000011',10,1,512);RAISE EXCEPTION 'worker quota exposed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END$$;
INSERT INTO storage.objects VALUES('br-v2-private-intake','00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000011/proof.png','{"size":100,"mimetype":"image/png"}');
DO $$BEGIN
 BEGIN PERFORM public.slbi_br_v2_finish('00000000-0000-4000-8000-000000000011');RAISE EXCEPTION 'finish bypass';EXCEPTION WHEN check_violation THEN NULL;END;
END$$;
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000002',true);
DO $$BEGIN
 IF public.slbi_br_v2_scan_consent('00000000-0000-4000-8000-000000000011') OR public.slbi_br_v2_abandon_scan('00000000-0000-4000-8000-000000000011') THEN RAISE EXCEPTION 'cross owner mutation';END IF;
END$$;
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000004',true);
DO $$BEGIN IF jsonb_array_length(public.slbi_br_v2_staff_list())<>0 THEN RAISE EXCEPTION 'unsubmitted scan visible';END IF;END$$;
RESET ROLE;
DO $$BEGIN
 IF brv2_private.scan_load('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000011') IS NOT NULL THEN RAISE EXCEPTION 'cross owner load';END IF;
 IF brv2_private.scan_load('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000011') IS NULL THEN RAISE EXCEPTION 'worker load denied';END IF;
 IF NOT brv2_private.scan_reserve('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000011',1,1,512) OR brv2_private.scan_reserve('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000011',1,1,4096) THEN RAISE EXCEPTION 'quota gate';END IF;
 IF brv2_private.scan_record('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000011','{}','{}') THEN RAISE EXCEPTION 'invalid receipt accepted';END IF;
 IF NOT brv2_private.scan_record('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000011',jsonb_build_object('proof',repeat('a',64)),'{"status":"READY_FOR_ADMIN_REVIEW","official_verification":"NOT_CHECKED","score":5,"maxScore":5,"documents":[]}') THEN RAISE EXCEPTION 'trusted receipt denied';END IF;
END$$;
SET LOCAL ROLE authenticated;
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000001',true);
DO $$BEGIN
 IF public.slbi_br_v2_finish('00000000-0000-4000-8000-000000000011') IS DISTINCT FROM 'RECEIVED' THEN RAISE EXCEPTION 'verified finish denied';END IF;
 IF public.slbi_br_v2_abandon_scan('00000000-0000-4000-8000-000000000011') THEN RAISE EXCEPTION 'received attempt abandoned';END IF;
END$$;
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000002',true);
DO $$BEGIN
 IF public.slbi_br_v2_begin('00000000-0000-4000-8000-000000000022',pg_temp.scan_payload(),pg_temp.scan_slots())->>'status' IS DISTINCT FROM 'UPLOADING' THEN RAISE EXCEPTION 'second owner stage denied';END IF;
 IF NOT public.slbi_br_v2_abandon_scan('00000000-0000-4000-8000-000000000022') THEN RAISE EXCEPTION 'abandon denied';END IF;
 IF public.slbi_br_v2_begin('00000000-0000-4000-8000-000000000023',pg_temp.scan_payload(),pg_temp.scan_slots())->>'status' IS DISTINCT FROM 'UPLOADING' THEN RAISE EXCEPTION 'replacement stage denied';END IF;
END$$;
SELECT set_config('fixture.uid','00000000-0000-4000-8000-000000000004',true);
DO $$DECLARE d jsonb;BEGIN
 IF jsonb_array_length(public.slbi_br_v2_staff_list())<>1 THEN RAISE EXCEPTION 'queue includes unsubmitted attempts';END IF;
 d:=public.slbi_br_v2_staff_detail('00000000-0000-4000-8000-000000000011');
 IF d->'scanReport'->>'score' IS DISTINCT FROM '5' THEN RAISE EXCEPTION 'receipt missing from staff detail';END IF;
END$$;
RESET ROLE;
ROLLBACK;
