# zephyr-optimised

## Quickstart

1. Backend config
   - `ZEPHYR_ROOT` defaults to `X:/Zephyr` (adjust for your environment)
   - `PORT` defaults to `3001`

2. Frontend config
   - `frontend/vite.config.js` proxies `/api` to `http://localhost:3001`
   - dev: `cd frontend && npm install && npm run dev`
   - prod: `cd frontend && npm run build`

3. Run backend
   - `cargo run`
   - Dev mode: backend + frontend separately (recommended during development)
   - Prod mode: frontend dist is served from backend if `frontend/dist/index.html` exists

## Test

- Backend unit tests: `cargo test`
- API connectivity test (now added):
  - Run backend on `3001`
  - `cd frontend && npm run test:api`

## Health endpoint

- `GET /api/health` returns `{ "status": "ok" }`
