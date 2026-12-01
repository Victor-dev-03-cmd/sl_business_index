\set ON_ERROR_STOP on
BEGIN;
DO $$
BEGIN
 IF dia01_private.reserve_probe(NULL,100,10) THEN RAISE EXCEPTION 'null accepted'; END IF;
 IF dia01_private.reserve_probe('00000000-0000-4000-8000-000000000001',101,10) THEN RAISE EXCEPTION 'daily max bypass'; END IF;
 IF dia01_private.reserve_probe('00000000-0000-4000-8000-000000000001',100,11) THEN RAISE EXCEPTION 'monthly max bypass'; END IF;
 IF NOT dia01_private.reserve_probe('00000000-0000-4000-8000-000000000001',1,1) THEN RAISE EXCEPTION 'first denied'; END IF;
 IF dia01_private.reserve_probe('00000000-0000-4000-8000-000000000001',100,10) THEN RAISE EXCEPTION 'replay accepted'; END IF;
 IF dia01_private.reserve_probe('00000000-0000-4000-8000-000000000002',1,10) THEN RAISE EXCEPTION 'daily cap bypass'; END IF;
 UPDATE dia01_private.probe_guard SET monthly_reserved_microusd=1000000 WHERE singleton;
 IF dia01_private.reserve_probe('00000000-0000-4000-8000-000000000002',100,1) THEN RAISE EXCEPTION 'month cap bypass'; END IF;
 UPDATE dia01_private.probe_guard SET utc_day=utc_day+1 WHERE singleton;
 IF dia01_private.reserve_probe('00000000-0000-4000-8000-000000000002',100,10) THEN RAISE EXCEPTION 'clock rollback bypass'; END IF;
END $$;
CREATE ROLE dia01_untrusted NOLOGIN;
SET LOCAL ROLE dia01_untrusted;
DO $$ BEGIN
 BEGIN
 PERFORM dia01_private.reserve_probe('00000000-0000-4000-8000-000000000003',100,10);
 RAISE EXCEPTION 'untrusted execute allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK;
