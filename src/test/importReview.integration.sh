#!/usr/bin/env bash
set -euo pipefail
unset PGHOST PGPORT PGUSER PGPASSWORD PGDATABASE PGSSLMODE PGSERVICE DATABASE_URL
ROOT=$(pwd)
T=$(mktemp -d /tmp/import-review.XXXXXX)
U=(); if [ "$(id -u)" = 0 ]; then U=(setpriv --reuid=lovable --regid=lovable --clear-groups); chown lovable "$T"; fi
cleanup() { if [ -f "$T/data/postmaster.pid" ]; then "${U[@]}" pg_ctl -D "$T/data" -m fast stop >/dev/null; fi; rm -rf -- "$T"; }
trap cleanup EXIT
"${U[@]}" initdb -D "$T/data" -U tester -A trust --encoding=UTF8 >/dev/null
"${U[@]}" pg_ctl -D "$T/data" -o "-k $T -p 55441 -c listen_addresses=''" -l "$T/log" -w start >/dev/null
P=(psql -X -h "$T" -p 55441 -U tester -v ON_ERROR_STOP=1 -d postgres)
[ "$("${P[@]}" -Atc "select coalesce(inet_server_addr()::text,'socket')")" = socket ]
"${P[@]}" -f "$ROOT/src/test/bankIdentity.sql" > "$T/results" 2>&1 || { tail -20 "$T/results"; exit 1; }
python3 - "$T/setup.sql" <<'PY'
import re, sys
from pathlib import Path
setup='''ALTER TABLE schools ADD COLUMN nome text;
UPDATE schools SET nome='Empresa fictícia '||id;
INSERT INTO schools(id,nome) VALUES('e15dd70b-af33-4c96-8db9-69d44234c2a5','Bairro Alto fictício');
CREATE FUNCTION public.user_has_school_access(u uuid,s uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
CREATE TABLE card_sheet_imports(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),school_id uuid,file_hash text,uploaded_by uuid);
CREATE TABLE card_sheet_rows(id uuid DEFAULT gen_random_uuid(),school_id uuid,adquirente text,origem_upload_id uuid,raw jsonb);
CREATE TABLE card_merchant_ids(school_id uuid,adquirente text,tipo text,valor text,origem_upload_id uuid,created_by uuid,UNIQUE(school_id,adquirente,tipo,valor));
'''
for filename,names in [('0156_card_deposit_coverage.sql',['card_norm_key','card_raw_get','card_text']),('0173_card_merchant_guard_and_daily_sheet_task.sql',['card_merchant_codes','card_merchant_guard'])]:
    text=Path('drizzle/migrations/'+filename).read_text()
    for name in names:
        m=re.search(r'CREATE OR REPLACE FUNCTION public\.'+name+r'\([\s\S]*?\$\$;',text)
        assert m,name
        setup+=m.group()+'\n'
setup+='CREATE TRIGGER card_merchant_guard BEFORE INSERT ON card_sheet_rows FOR EACH ROW EXECUTE FUNCTION card_merchant_guard();\n'
Path(sys.argv[1]).write_text(setup)
PY
"${P[@]}" -f "$T/setup.sql" > "$T/setup.log" 2>&1 || { tail -20 "$T/setup.log"; exit 1; }
"${P[@]}" -f "$ROOT/drizzle/migrations/0175_school_aliases_for_file_identity.sql" >> "$T/setup.log" 2>&1 || { tail -20 "$T/setup.log"; exit 1; }
"${P[@]}" -f "$ROOT/drizzle/migrations/0177_import_identity_warnings.sql" >> "$T/setup.log" 2>&1 || { tail -20 "$T/setup.log"; exit 1; }
"${P[@]}" -f "$ROOT/drizzle/migrations/0178_card_import_review_actor.sql" >> "$T/setup.log" 2>&1 || { tail -20 "$T/setup.log"; exit 1; }
"${P[@]}" -f "$ROOT/src/test/importReview.sql" > "$T/review.log" 2>&1 || { tail -30 "$T/review.log"; exit 1; }
grep 'assertions passed' "$T/review.log"
echo 'Isolated local database only; no live records changed'
