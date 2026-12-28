#!/bin/bash
# Tries setup.sql on a throwaway PostgreSQL with the few parts of Supabase it uses. Run as root: bash supabase/test_setup.sh
set -e
cd "$(dirname "$0")"; B=$(ls -d /usr/lib/postgresql/*/bin | tail -1); D=$(mktemp -d); chown postgres "$D"
as() { runuser -u postgres -- "$@"; }
as "$B/initdb" -D "$D/db" -A trust >/dev/null; as "$B/pg_ctl" -D "$D/db" -o "-k $D -c listen_addresses=" -w -l "$D/log" start >/dev/null
trap 'as "$B/pg_ctl" -D "$D/db" -m immediate stop >/dev/null; rm -rf "$D"' EXIT
q() { psql -h "$D" -U postgres -v ON_ERROR_STOP=1 -qAt "$@"; }
q <<'SQL'
create role anon; create role authenticated; create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.person', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a', 'a@x.my'), ('00000000-0000-0000-0000-00000000000b', 'b@x.my');
SQL
q < setup.sql 2>/dev/null; q < setup.sql 2>/dev/null
A=00000000-0000-0000-0000-00000000000a; N=00000000-0000-0000-0000-00000000000b
person() { q -c "set app.person='$1'; set role ${3:-authenticated}; $2" 2>&1 || true; }
is() { [ "$2" = "$3" ] || { echo "FAILED: $1: got '$2', wanted '$3'"; exit 1; }; }
has() { case "$2" in *"$3"*) ;; *) echo "FAILED: $1: got '$2', wanted '$3'"; exit 1;; esac; }
has "no plan, no saving" "$(person $A "select save_notebook(0,'one')")" no_plan
has "nobody makes a plan alone" "$(person $A "select give_test_plan('a@x.my')")" "permission denied"
has "nobody writes a purchase" "$(person $A "insert into purchases(token,user_id,product) values('x','$A','test')")" "permission denied"
has "nobody reads purchases" "$(person $A "select * from purchases")" "permission denied"
has "strangers cannot save" "$(person "" "select save_notebook(0,'x')" anon)" "permission denied"
has "test plan" "$(q -c "select give_test_plan(' A@x.my ')")" "30 days"
is "first save" "$(person $A "select save_notebook(0,'one')")" 1
is "a second first save loses" "$(person $A "select save_notebook(0,'other')")" ""
is "next save" "$(person $A "select save_notebook(1,'two')")" 2
is "an old version loses" "$(person $A "select save_notebook(1,'late')")" ""
is "reads own" "$(person $A "select rev||data from notebooks")" 2two
is "cannot read another's" "$(person $N "select count(*) from notebooks")" 0
has "no direct writing" "$(person $A "update notebooks set data='x'")" "permission denied"
has "status" "$(person $A "select plan_status()")" '"paid" : true, "product" : "test"'
has "status of nobody" "$(person "" "select plan_status()" anon)" '"paid" : false, "product" : null, "until" : null, "early_left" : 500'
q -c "insert into purchases(token,product) select 'e'||n,'plus_lifetime_early' from generate_series(1,499) n; update purchases set active=false where token='e1'"
has "places left, refunds return" "$(person $N "select plan_status()")" '"early_left" : 2'
q -c "update purchases set expires_at=now()-interval '1 day' where product='test'"
has "ended plan stops saving" "$(person $A "select save_notebook(2,'x')")" no_plan
is "but not reading" "$(person $A "select data from notebooks")" two
q -c "insert into purchases(token,user_id,product) values('mine','$A','plus_lifetime')"
is "for good" "$(person $A "select save_notebook(2,'three')")" 3
person $A "select delete_account()" >/dev/null
is "account gone" "$(q -c "select count(*) from auth.users where id='$A'")$(q -c "select count(*) from notebooks")" 00
is "purchase can be restored" "$(q -c "select count(*) from purchases where token='mine' and user_id is null")" 1
is "others stay" "$(q -c "select count(*) from auth.users")" 1
echo "Cloud rules OK"
