-- Disposable isolated transaction/uniqueness fixture, NOT a migration or live approval RPC.
begin;
create schema br07_fixture;
create table br07_fixture.cases(id text primary key,status text not null,revision integer not null);
create table br07_fixture.companies(id text primary key,draft_id text unique references br07_fixture.cases(id),plan text not null check(plan='Basic'),published boolean not null);
create table br07_fixture.memberships(company_id text references br07_fixture.companies(id),owner_id text,primary key(company_id,owner_id));
create table br07_fixture.outbox(event_id text primary key,draft_id text unique references br07_fixture.cases(id),locale text check(locale in ('en','ta','si')));
insert into br07_fixture.cases values ('draft-fixture','ready_for_decision',2);
-- Inject a failure after listing/membership writes; PL/pgSQL exception block is a subtransaction.
do $$begin
 begin
  update br07_fixture.cases set status='approved',revision=3 where id='draft-fixture' and revision=2;
  insert into br07_fixture.companies values ('company-fixture','draft-fixture','Basic',true);
  insert into br07_fixture.memberships values ('company-fixture','owner-fixture');
  insert into br07_fixture.outbox values ('event-fixture','draft-fixture','invalid');
  raise exception 'expected check violation';
 exception when check_violation then null;
 end;
 if (select status from br07_fixture.cases where id='draft-fixture')<>'ready_for_decision' or exists(select 1 from br07_fixture.companies) or exists(select 1 from br07_fixture.memberships) or exists(select 1 from br07_fixture.outbox) then raise exception 'partial approval escaped rollback';end if;
end$$;
do $$begin
 perform 1 from br07_fixture.cases where id='draft-fixture' and status='ready_for_decision' and revision=2 for update;
 if not found then raise exception 'revision conflict';end if;
 update br07_fixture.cases set status='approved',revision=3 where id='draft-fixture';
 insert into br07_fixture.companies values ('company-fixture','draft-fixture','Basic',true);
 insert into br07_fixture.memberships values ('company-fixture','owner-fixture');
 insert into br07_fixture.outbox values ('event-fixture','draft-fixture','ta');
end$$;
do $$begin
 begin
 insert into br07_fixture.outbox values ('event-retry','draft-fixture','ta');
 raise exception 'duplicate event allowed';
 exception when unique_violation then null;
 end;
 if (select count(*) from br07_fixture.outbox)<>1 or (select count(*) from br07_fixture.memberships)<>1 or (select status from br07_fixture.cases where id='draft-fixture')<>'approved' then raise exception 'atomic fixture invariant failed';end if;
end$$;
rollback;
