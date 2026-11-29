-- Disposable transaction/constraint fixture only; not a live migration.
begin;
create schema br89_fixture;
create table br89_fixture.companies(id text primary key, revision integer not null);
create table br89_fixture.branches(id text primary key,company_id text not null references br89_fixture.companies(id),kind text not null check(kind in ('hq','branch')));
create unique index br89_one_hq on br89_fixture.branches(company_id) where kind='hq';
create table br89_fixture.settlements(reference text primary key,company_id text not null references br89_fixture.companies(id));
insert into br89_fixture.companies values ('a',0),('b',0);
insert into br89_fixture.branches values ('hq-a','a','hq'),('hq-b','b','hq');
do $$begin
 begin
 insert into br89_fixture.branches values ('hq-a2','a','hq');
 raise exception 'duplicate headquarters allowed';
 exception when unique_violation then null;end;
end$$;
-- In real adapter lock company row and recheck effective entitlement and branch count before insert.
do $$declare i int;begin
 perform 1 from br89_fixture.companies where id='a' and revision=0 for update;
 if not found then raise exception 'revision conflict';end if;
 for i in 1..3 loop
 if (select count(*) from br89_fixture.branches where company_id='a' and kind='branch')>=3 then raise exception 'cap';end if;
 insert into br89_fixture.branches values ('branch-'||i,'a','branch');
 end loop;
 update br89_fixture.companies set revision=1 where id='a';
 if (select count(*) from br89_fixture.branches where company_id='a' and kind='branch')<>3 then raise exception 'branch count';end if;
end$$;
insert into br89_fixture.settlements values ('reference-a','a');
do $$begin
 begin
 insert into br89_fixture.settlements values ('reference-a','b');
 raise exception 'payment reference replay allowed';
 exception when unique_violation then null;end;
end$$;
rollback;
