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
4. App: `cd linelekunda`, then `npx expo start`. Sign-in needs a development build, not Expo Go (see below).

Dashboard access goes to the emails in `ADMIN_EMAILS` in `backend/.env`.
Use `--host 0.0.0.0` only on a Wi-Fi network you trust; it lets your phone reach the API.

## Sign-in (Firebase, project `linelekunda-app`)
Patients sign in with their phone number and an SMS code, admins with email and password.
In the [Firebase console](https://console.firebase.google.com/project/linelekunda-app/overview):

1. Authentication > Sign-in method: turn on **Phone** and **Email/Password**. SMS needs the paid Blaze plan.
   In Authentication > Settings > SMS region policy, allow only the countries you serve, to avoid fraud charges.
2. Authentication > Users > Add user: add each admin **before** putting the email in `ADMIN_EMAILS`. Otherwise a
   stranger could register that email first. Admins must open the link they get by email on their first sign-in.
3. Project settings > Your apps:
   - Web app: copy `apiKey` into `web/.env.local` (see `web/.env.example`).
   - Android app `com.linelekunda.app`: add the SHA-1 and SHA-256 shown by `npx eas-cli@latest credentials -p android`
     (and those from Play Console once the app is on Google Play), then save `google-services.json` in `linelekunda/`.
   - iPhone app `com.linelekunda.app`, only if you build for iPhone: save `GoogleService-Info.plist` in `linelekunda/`.
4. Commit those two files (they hold no secrets), because the cloud build only sees files known to git.
5. Development build for your phone: `cd linelekunda`, `npx eas-cli@latest build -p android --profile development`

For testing without real SMS, add a test number and code under Sign-in method > Phone. Remove it before launch.

Keep `@react-native-firebase` on 26.x while the app is on Expo SDK 58. Version 27 needs Kotlin 2.4, which SDK 58 does
not support, so the Android build fails.

## Coupons and Refer & Earn
There is no online payment. A coupon is saved on the booking and staff take the discount off the bill; the dashboard
shows it on the request page. Make coupons under **Coupons** in the dashboard.
A new patient can enter a friend's code within 7 days of joining and gets a coupon at once. The person who invited them gets one when
that patient's first booking (not an ambulance) is marked completed. Amounts are in `backend/app/config.py`
(`referral_*`).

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
