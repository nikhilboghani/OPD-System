# Render Web and API Deployment

The Render Blueprint in `render.yaml` builds the React app and Express API on the same web service. Open the service URL in a browser to sign in. The frontend uses `/api/v1` on the same origin so browsers can keep the refresh cookie.

## Required Environment Values

Render will prompt for these `sync: false` values when creating the Blueprint:

```env
MONGODB_URI=mongodb+srv://...
CORS_ORIGIN=https://localhost
SYSTEM_ADMIN_PASSWORD=choose-a-strong-production-password
```

Use MongoDB Atlas for `MONGODB_URI`; this project uses MongoDB, while Render's managed database offering is Postgres.

Keep `https://localhost` for the Capacitor Android APK. The web app uses the service's own origin and needs no additional CORS entry.

## Render Settings

For a manually managed service, open its Render settings and use these values. Run the build from the repository root.

```text
Runtime: Node
Branch: master
Build Command: npm ci --include=dev && VITE_API_BASE_URL=/api/v1 npm run build --workspace @proctology-opd/web && npm run build --workspace @proctology-opd/api
Start Command: npm run start --workspace @proctology-opd/api
Health Check Path: /api/v1/health
```

After deploying, open `https://opd-system-api.onrender.com/` and confirm that the sign-in page loads. Open `/login` directly to check browser routing and `/api/v1/health/ready` to check the database connection.

```text
https://opd-system-api.onrender.com/api/v1
```

Use the absolute URL above for `VITE_API_BASE_URL` when building the Android APK.
