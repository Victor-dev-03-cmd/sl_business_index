-- REVIEW ONLY: disposable PostgreSQL fixture, NOT production migration.
-- Run as database owner in an isolated database. All objects rolled back.
BEGIN;
CREATE ROLE br_fixture_anon NOLOGIN;
CREATE ROLE br_fixture_user NOLOGIN;
CREATE SCHEMA br_fixture;
REVOKE ALL ON SCHEMA br_fixture FROM PUBLIC;
GRANT USAGE ON SCHEMA br_fixture TO br_fixture_user;
CREATE TABLE br_fixture.drafts (
 id text PRIMARY KEY, owner_id text NOT NULL, revision integer NOT NULL DEFAULT 0 CHECK(revision>=0),
 kind text NOT NULL CHECK(kind IN ('registered','individual')), name text NOT NULL CHECK(length(name)<=160),
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted')),
 submission_key text, CHECK ((status='submitted')=(submission_key IS NOT NULL))
);
ALTER TABLE br_fixture.drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON br_fixture.drafts FROM PUBLIC;
GRANT SELECT ON br_fixture.drafts TO br_fixture_user;
GRANT INSERT(id,owner_id,kind,name) ON br_fixture.drafts TO br_fixture_user;
GRANT UPDATE(kind,name,revision) ON br_fixture.drafts TO br_fixture_user;
CREATE POLICY own_read ON br_fixture.drafts FOR SELECT TO br_fixture_user USING(owner_id=current_setting('br_fixture.actor',true));
CREATE POLICY own_insert ON br_fixture.drafts FOR INSERT TO br_fixture_user WITH CHECK(owner_id=current_setting('br_fixture.actor',true) AND status='draft');
CREATE POLICY own_update ON br_fixture.drafts FOR UPDATE TO br_fixture_user USING(owner_id=current_setting('br_fixture.actor',true) AND status='draft') WITH CHECK(owner_id=current_setting('br_fixture.actor',true) AND status='draft');
SET LOCAL ROLE br_fixture_user;
SELECT set_config('br_fixture.actor','a',true);
INSERT INTO br_fixture.drafts(id,owner_id,kind,name) VALUES('a1','a','individual','Example');
DO $$ BEGIN
 BEGIN INSERT INTO br_fixture.drafts(id,owner_id,kind,name) VALUES('bad','b','individual','Example'); RAISE EXCEPTION 'cross owner insert accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN UPDATE br_fixture.drafts SET status='submitted' WHERE id='a1'; RAISE EXCEPTION 'client status update accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('br_fixture.actor','b',true);
DO $$ DECLARE n integer; BEGIN
 SELECT count(*) INTO n FROM br_fixture.drafts; IF n<>0 THEN RAISE EXCEPTION 'cross owner read'; END IF;
 UPDATE br_fixture.drafts SET name='Bad' WHERE id='a1'; GET DIAGNOSTICS n=ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'cross owner update'; END IF;
END $$;
RESET ROLE;
SET LOCAL ROLE br_fixture_anon;
DO $$ BEGIN
 BEGIN PERFORM count(*) FROM br_fixture.drafts; RAISE EXCEPTION 'anonymous read accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK;
