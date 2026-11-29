-- Disposable PostgreSQL fixture only; not a Supabase migration.
begin;
create schema br05_private_fixture;
create role br05_fixture_anon nologin;
create role br05_fixture_authenticated nologin;
create role br05_fixture_service nologin;
create table br05_private_fixture.objects (
 object_key uuid primary key,
 owner_id uuid not null,
 draft_id uuid not null,
 kind text not null check(kind in ('br_certificate','br_equivalent','nic_image','personal_photo')),
 state text not null check(state in ('quarantined','accepted_for_review','rejected')),
 size_bytes integer not null check(size_bytes between 1 and 10485760)
);
alter table br05_private_fixture.objects enable row level security;
alter table br05_private_fixture.objects force row level security;
revoke all on schema br05_private_fixture from public;
revoke all on table br05_private_fixture.objects from public;
grant usage on schema br05_private_fixture to br05_fixture_service;
grant select,insert,update,delete on br05_private_fixture.objects to br05_fixture_service;
create policy fixture_service_only on br05_private_fixture.objects to br05_fixture_service using (true) with check (true);
set local role br05_fixture_service;
insert into br05_private_fixture.objects values ('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','br_certificate','quarantined',9);
reset role;
do $$begin
 if has_schema_privilege('br05_fixture_anon','br05_private_fixture','USAGE') or has_schema_privilege('br05_fixture_authenticated','br05_private_fixture','USAGE') then raise exception 'private schema exposed'; end if;
 if has_table_privilege('br05_fixture_anon','br05_private_fixture.objects','SELECT') or has_table_privilege('br05_fixture_authenticated','br05_private_fixture.objects','SELECT,INSERT,UPDATE,DELETE') then raise exception 'private table exposed'; end if;
end$$;
set local role br05_fixture_authenticated;
do $$begin
 begin
 perform object_key from br05_private_fixture.objects;
 raise exception 'authenticated unexpectedly read private metadata';
 exception when insufficient_privilege then null; end;
end$$;
reset role;
set local role br05_fixture_anon;
do $$begin
 begin
 perform object_key from br05_private_fixture.objects;
 raise exception 'anon unexpectedly read private metadata';
 exception when insufficient_privilege then null; end;
end$$;
reset role;
set local role br05_fixture_service;
do $$begin
 if (select count(*) from br05_private_fixture.objects)<>1 then raise exception 'service fixture missing'; end if;
end$$;
reset role;
rollback;
