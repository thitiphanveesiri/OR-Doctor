Browser tests (Playwright + a throwaway Postgres on port 5499 + `next dev` on 3123). They need a local Postgres 16 and `npm i -g playwright`.
Run: `TESTS="roles.js:x all-roles.js:x" bash e2e/run.sh` (each file is `name:screenshot`). `e2e/*.js` expect `e2e2.js`-style users, which each file creates itself.
