# Archived Wakayama Quiz

This directory preserves the former `/quiz` site and its FastAPI backend outside the public static deployment tree.

## Archived Contents

- `app/` - former `apps/quiz/` frontend
- `api/` - former `api/` FastAPI backend, seed scripts, and question batches
- `docs/` - former `docs/implemented/quiz/` specifications
- `test_quiz_api.py` - former API endpoint tests
- `test_quiz_seed.py` - former seed script tests
- `run-api-tests.js` - former API test runner

## Restore Map

To publish the quiz again on a server-capable host:

- move `archive/quiz/app/` back to `apps/quiz/`
- move `archive/quiz/api/` back to `api/`
- move `archive/quiz/test_quiz_api.py` and `archive/quiz/test_quiz_seed.py` back to `tests/`
- move `archive/quiz/run-api-tests.js` back to `tools/run-api-tests.js`
- restore the `test:api` npm script if API tests should be part of normal verification
- add `/quiz` back to `apps/sites.json` and, if it should be globally navigable, `_partials/nav.html`
- run `node tools/build-partials.js` and `node tools/build-sitemap.js` to regenerate cards and `apps/sitemap.xml`
- update README if `/quiz` becomes public again

The original implementation expects FastAPI, SQLite, and `/api/quiz/*` reverse proxying.
