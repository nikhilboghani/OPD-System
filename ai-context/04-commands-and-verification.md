# Commands And Verification

Run commands from the repository root.

## Install

```powershell
npm install
```

## Environment Files

```powershell
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env
```

## MongoDB

```powershell
docker compose up -d
```

Docker Compose defines MongoDB only. If this fails on Windows, make sure Docker Desktop is running
with the Linux engine.

## Development

Start frontend and backend together:

```powershell
npm run dev
```

Start backend only:

```powershell
npm run dev:api
```

Start frontend only:

```powershell
npm run dev:web
```

Frontend:

```text
http://localhost:5173
```

Backend:

```text
http://localhost:5000
```

## Health Checks

```powershell
Invoke-RestMethod -Uri http://localhost:5000/api/v1/health
Invoke-RestMethod -Uri http://localhost:5000/api/v1/health/ready
```

Expected `/health` response:

```json
{
  "success": true,
  "message": "Service is healthy",
  "data": {
    "status": "UP"
  }
}
```

Expected `/health/ready` status is `200` only when MongoDB is connected.

## Quality Checks

```powershell
npm run lint
npm run format:check
npm run typecheck
npm run test
npm run build
```

## Current Verified Status

As of Phase 1 foundation creation:

- `npm install`: passed
- `npm run lint`: passed
- `npm run format:check`: passed
- `npm run typecheck`: passed
- `npm run test`: passed
- `npm run build`: passed
- `npm audit --audit-level=moderate`: passed with zero vulnerabilities
- live `/api/v1/health`: returned 200
- live `/api/v1/health/ready`: returned 200 with MongoDB connected
- `npm run dev`: started API and web together

Note: during initial verification, Docker Compose could not start because Docker Desktop's Linux
engine was not running, but a MongoDB service was already available on `localhost:27017`.
