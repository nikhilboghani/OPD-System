# Render Backend Deployment

This repo includes a Render Blueprint at `render.yaml` for the API service.

## Deploy the web frontend

In the Render Dashboard, select **New → Blueprint**, connect `nikhilboghani/OPD-System`, and select `master`. Set **Blueprint Path** to `render-frontend.yaml` and deploy the `opd-system-web` static site.

The frontend builds from the repository root and publishes `apps/web/dist`. Its `/api/v1/*` rewrite forwards requests to the live `opd-system-api` service so browser sessions can use the site's own origin. The second rewrite supports direct links such as `/login` and `/app/appointments`.

Open the static site's URL from the Render Dashboard. Check `/login` and `/api/v1/health/ready`, then sign in and reload to confirm the session persists.

## Required Environment Values

Render will prompt for these `sync: false` values when creating the Blueprint:

```env
MONGODB_URI=mongodb+srv://...
CORS_ORIGIN=https://localhost,https://your-web-domain.com
SYSTEM_ADMIN_PASSWORD=choose-a-strong-production-password
```

Use MongoDB Atlas for `MONGODB_URI`; this project uses MongoDB, while Render's managed database offering is Postgres.

`https://localhost` is required for the Capacitor Android APK origin. The frontend Blueprint routes browser requests through the static site's own origin, so it needs no API CORS entry.

## Render Settings

If creating the service manually instead of from `render.yaml`, use:

```text
Runtime: Node
Branch: master
Build Command: npm ci --include=dev && npm run build --workspace @proctology-opd/api
Start Command: npm run start --workspace @proctology-opd/api
Health Check Path: /api/v1/health
```

After Render deploys, the API URL will look like:

```text
https://opd-system-api.onrender.com/api/v1
```

Put that value in `apps/web/.env` as `VITE_API_BASE_URL`, rebuild the APK, and then hand over the new APK.
