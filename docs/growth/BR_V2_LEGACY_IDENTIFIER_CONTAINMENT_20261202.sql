-- Production scope explicitly authorized by owner on 2026-12-02.
-- All raw legacy registration identifiers are retained privately, not deleted.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
LOCK TABLE public.businesses IN SHARE ROW EXCLUSIVE MODE;
CREATE TABLE brv2_private.legacy_identifiers(
 business_id uuid PRIMARY KEY REFERENCES public.businesses(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
 identifier text NOT NULL,
 registered_at_capture boolean,
 captured_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE brv2_private.legacy_identifiers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON brv2_private.legacy_identifiers FROM PUBLIC,anon,authenticated;
DO $migration$
DECLARE expected_count bigint; copied_count bigint; cleared_count bigint; total_before bigint; approved_before bigint;
BEGIN
 SELECT count(*),count(*) FILTER (WHERE status='approved') INTO total_before,approved_before FROM public.businesses;
 SELECT count(*) INTO expected_count FROM public.businesses WHERE nullif(btrim(registration_number),'') IS NOT NULL;
 INSERT INTO brv2_private.legacy_identifiers(business_id,identifier,registered_at_capture)
 SELECT id,registration_number,is_registered FROM public.businesses WHERE nullif(btrim(registration_number),'') IS NOT NULL;
 GET DIAGNOSTICS copied_count=ROW_COUNT;
 IF copied_count<>expected_count OR EXISTS(
 SELECT 1 FROM public.businesses b WHERE nullif(btrim(b.registration_number),'') IS NOT NULL AND NOT EXISTS(
 SELECT 1 FROM brv2_private.legacy_identifiers i WHERE i.business_id=b.id AND i.identifier=b.registration_number
 )) THEN RAISE EXCEPTION 'Identifier copy parity failed'; END IF;
 UPDATE public.businesses SET registration_number=NULL WHERE registration_number IS NOT NULL;
 GET DIAGNOSTICS cleared_count=ROW_COUNT;
 IF cleared_count<expected_count OR EXISTS(SELECT 1 FROM public.businesses WHERE registration_number IS NOT NULL)
 OR (SELECT count(*) FROM public.businesses)<>total_before
 OR (SELECT count(*) FROM public.businesses WHERE status='approved')<>approved_before
 THEN RAISE EXCEPTION 'Identifier containment parity failed'; END IF;
END
$migration$;
CREATE FUNCTION brv2_private.capture_legacy_identifier() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $guard$
BEGIN
 IF nullif(btrim(NEW.registration_number),'') IS NOT NULL THEN
   INSERT INTO brv2_private.legacy_identifiers(business_id,identifier,registered_at_capture)
   VALUES(NEW.id,NEW.registration_number,NEW.is_registered)
   ON CONFLICT(business_id) DO UPDATE SET identifier=EXCLUDED.identifier,registered_at_capture=EXCLUDED.registered_at_capture,captured_at=clock_timestamp();
 END IF;
 NEW.registration_number:=NULL;
 RETURN NEW;
END
$guard$;
REVOKE ALL ON FUNCTION brv2_private.capture_legacy_identifier() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER brv2_private_legacy_identifier_guard BEFORE INSERT OR UPDATE OF registration_number ON public.businesses
FOR EACH ROW EXECUTE FUNCTION brv2_private.capture_legacy_identifier();
ALTER TABLE public.businesses ADD CONSTRAINT brv2_public_identifier_must_be_null CHECK(registration_number IS NULL);
-- Privileged explicit read by staff only. Never include in public projections or ordinary listing payloads.
CREATE FUNCTION brv2_private.staff_legacy_identifier(p_business_id uuid) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $staff$
DECLARE result text;
BEGIN
 IF NOT brv2_private.is_staff() THEN RETURN NULL; END IF;
 SELECT identifier INTO result FROM brv2_private.legacy_identifiers WHERE business_id=p_business_id;
 RETURN result;
END
$staff$;
REVOKE ALL ON FUNCTION brv2_private.staff_legacy_identifier(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION brv2_private.staff_legacy_identifier(uuid) TO authenticated;
CREATE FUNCTION public.slbi_br_v2_staff_legacy_identifier(p_business_id uuid) RETURNS text
LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog AS $wrapper$
SELECT brv2_private.staff_legacy_identifier(p_business_id)
$wrapper$;
REVOKE ALL ON FUNCTION public.slbi_br_v2_staff_legacy_identifier(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.slbi_br_v2_staff_legacy_identifier(uuid) TO authenticated;
COMMIT;
