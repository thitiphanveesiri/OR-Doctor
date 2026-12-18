S=$(cd "$(dirname "$0")"; pwd); cd "$S/.."
B=/usr/lib/postgresql/16/bin; D=/var/lib/postgresql/e2e6; mkdir -p $D && chown postgres $D; [ -f $D/PG_VERSION ] || su postgres -c "$B/initdb -D $D -A trust >/dev/null"; su postgres -c "$B/pg_ctl -D $D -o '-p 5499 -k /tmp' -l $D/log start >/dev/null"
export E2E_ANY_DATE=${STRICT_DATE:+} ; [ -z "$STRICT_DATE" ] && export E2E_ANY_DATE=1 || unset E2E_ANY_DATE
export DATABASE_URL=postgres://postgres@127.0.0.1:5499/postgres APP_SECRET=$(head -c32 /dev/urandom | base64) ADMIN_PASSWORD=test-admin-pw
if [ -n "$PROD" ]; then npx next build > $S/build.log 2>&1; (setsid npx next start -p 3123 > $S/dev.log 2>&1 &); sleep 5; else (setsid npx next dev -p 3123 > $S/dev.log 2>&1 &); sleep 8; fi # PROD=1 runs the production build, which has the strict CSP
for t in ${TESTS:-"e2e4.js:simple.png e2e2.js:adj61.png"}; do set -- ${t%:*} ${t#*:}; echo "== $1"
 su postgres -c "psql -h /tmp -p 5499 -qc 'drop schema public cascade; create schema public' postgres" >/dev/null 2>&1; node scripts/init-db.mjs >/dev/null; curl -s -o /dev/null localhost:3123/login
 NODE_PATH=$(npm root -g) timeout 590 node $S/$1 $S/$2 2>&1 | head -30; done
pkill -f "next dev -p 3123"; pkill -f next-server; su postgres -c "$B/pg_ctl -D $D stop >/dev/null"
