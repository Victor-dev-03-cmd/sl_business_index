-- REVIEW ONLY. Do not apply to production without separately approved migration.
-- Dedicated private ledger for fixed synthetic probes only. No owner identifiers or document data.
BEGIN;
CREATE SCHEMA dia01_private;
REVOKE ALL ON SCHEMA dia01_private FROM PUBLIC;
CREATE TABLE dia01_private.probe_guard (
  singleton boolean PRIMARY KEY CHECK (singleton),
  utc_day date NOT NULL,
  utc_month date NOT NULL,
  daily_count integer NOT NULL CHECK (daily_count BETWEEN 0 AND 100),
  monthly_reserved_microusd bigint NOT NULL CHECK (monthly_reserved_microusd BETWEEN 0 AND 10000000)
);
INSERT INTO dia01_private.probe_guard VALUES (true, DATE '1970-01-01', DATE '1970-01-01',0,0);
CREATE TABLE dia01_private.probe_receipts (
  attempt_id uuid PRIMARY KEY,
  reserved_at timestamptz NOT NULL,
  reserved_microusd integer NOT NULL CHECK (reserved_microusd=10000)
);
REVOKE ALL ON ALL TABLES IN SCHEMA dia01_private FROM PUBLIC;
CREATE FUNCTION dia01_private.reserve_probe(p_attempt uuid,p_daily integer,p_monthly_usd integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE g dia01_private.probe_guard%ROWTYPE;
  t timestamptz; d date; m date; n integer; cost bigint;
BEGIN
  IF p_attempt IS NULL OR p_daily IS NULL OR p_monthly_usd IS NULL OR p_daily NOT BETWEEN 1 AND 100 OR p_monthly_usd NOT BETWEEN 1 AND 10 THEN RETURN false; END IF;
  SELECT * INTO STRICT g FROM dia01_private.probe_guard WHERE singleton FOR UPDATE;
  t:=clock_timestamp(); d:=(t AT TIME ZONE 'UTC')::date;
  m:=date_trunc('month',t AT TIME ZONE 'UTC')::date;
  -- Clock regression must not reset counters.
  IF d<g.utc_day OR m<g.utc_month THEN RETURN false; END IF;
  IF EXISTS(SELECT 1 FROM dia01_private.probe_receipts WHERE attempt_id=p_attempt) THEN RETURN false; END IF;
  n:=CASE WHEN d=g.utc_day THEN g.daily_count ELSE 0 END;
  cost:=CASE WHEN m=g.utc_month THEN g.monthly_reserved_microusd ELSE 0 END;
  -- Fixed conservative reservation, NOT actual provider cost or a validated bill ceiling.
  IF n>=p_daily OR cost+10000>p_monthly_usd::bigint*1000000 THEN RETURN false; END IF;
  INSERT INTO dia01_private.probe_receipts VALUES(p_attempt,t,10000);
  UPDATE dia01_private.probe_guard SET utc_day=d,utc_month=m,daily_count=n+1,monthly_reserved_microusd=cost+10000 WHERE singleton;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION dia01_private.reserve_probe(uuid,integer,integer) FROM PUBLIC;
-- Deployment-specific dedicated caller role grants intentionally absent.
-- No refunds or receipt deletion path. Retention review required before activation.
COMMIT;
