# Linelekunda

- `linelekunda/` patient app (Expo)
- `web/` admin dashboard (Next.js)
- `backend/` API (FastAPI, PostgreSQL)
- `infra/` server setup

## Run on this PC
Use four terminals, each starting in this folder.

1. Database (needs PostgreSQL installed; or use `infra/docker-compose.dev.yml` with Docker):
   `powershell -ExecutionPolicy Bypass -File infra\dev-db.ps1`
2. API:
   `cd backend`, then `.venv\Scripts\alembic upgrade head`, `.venv\Scripts\python -m app.seed` (demo data),
   `.venv\Scripts\python -m uvicorn app.main:app --host 0.0.0.0 --port 8100`
3. Dashboard: `cd web`, then `npm run dev`, open http://localhost:3000
4. App: `cd linelekunda`, then `npx expo start`

Login codes are printed in the API terminal until SMTP is set in `backend/.env`.
Dashboard access goes to the emails in `ADMIN_EMAILS` in the same file.
Use `--host 0.0.0.0` only on a Wi-Fi network you trust; it lets your phone reach the API.

## Tests
`cd backend`, then `.venv\Scripts\python -m pytest -q`. After changing the API, export `openapi.json` and run
`npm run types` in `web` to update the types in both apps:
`.venv\Scripts\python -c "import json; from app.main import app; json.dump(app.openapi(), open('openapi.json','w'), indent=1)"`

## Build the APK
The APK needs the backend online at an https address.
1. `cd linelekunda`, `npx eas-cli@latest login`
2. `npx eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_API_URL --value https://YOUR-DOMAIN --visibility plaintext`
3. `npx eas-cli@latest build -p android --profile preview`

Push messages on Android also need a Firebase key in EAS: https://docs.expo.dev/push-notifications/fcm-credentials/

## Server
If the server already runs other websites, use `infra/docker-compose.vps.yml` and `infra/nginx-vps.conf` instead of
steps 3 and 5; each file says how.

1. Point the domain at the server, install Docker, copy this folder to `/opt/linelekunda`.
2. `cp infra/.env.example infra/.env` and fill it in.
3. First certificate: `certbot certonly --standalone -d YOUR-DOMAIN`
4. `cd infra && docker compose up -d --build`
5. Make the certificate renew by itself (without this the site stops working after 90 days):
   `certbot reconfigure --cert-name YOUR-DOMAIN --webroot -w /var/www/certbot --deploy-hook "docker exec linelekunda-nginx-1 nginx -s reload"`
6. Add `infra/backup.sh` to cron.

Do not run `app.seed` on the server. Add real doctors, units and packages in the dashboard.
