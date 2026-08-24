# Architecture Map

## Monorepo

```text
apps/
  web/      React frontend
  api/      Express backend
packages/
  shared/   framework-independent shared TypeScript
```

Workspace management is plain npm workspaces. Do not add Nx, Turborepo, or Lerna.

## Backend

Important files:

- `apps/api/src/server.ts`: bootstraps config, MongoDB, HTTP server, and shutdown handlers.
- `apps/api/src/app.ts`: creates and configures the Express app. It must not start the server.
- `apps/api/src/config/env.ts`: validates environment variables with Zod.
- `apps/api/src/config/database.ts`: Mongoose connection, readiness, disconnect handling.
- `apps/api/src/config/logger.ts`: Pino structured logger and redaction.
- `apps/api/src/routes/index.ts`: API v1 route registration.
- `apps/api/src/shared/errors/AppError.ts`: application error type.
- `apps/api/src/shared/middleware/*`: request ID, 404, and global error middleware.
- `apps/api/src/shared/utils/*`: async handler and API response helpers.

Current API routes:

```text
GET /api/v1/health
GET /api/v1/health/ready
```

Future backend business modules should live under `apps/api/src/modules/<feature>/` and generally
follow:

```text
<feature>.model.ts
<feature>.repository.ts
<feature>.service.ts
<feature>.controller.ts
<feature>.routes.ts
<feature>.schema.ts
<feature>.types.ts
```

Expected future request lifecycle:

```text
Route -> Controller -> Service -> Repository -> Mongoose -> MongoDB
```

Keep controllers thin. Keep Mongoose queries inside repositories. Keep business rules in services.

## Frontend

Important files:

- `apps/web/src/main.tsx`: React entry point.
- `apps/web/src/app/router/AppRouter.tsx`: centralized routing.
- `apps/web/src/app/providers/AppProviders.tsx`: actual cross-app providers.
- `apps/web/src/app/config/env.ts`: typed frontend environment config.
- `apps/web/src/infrastructure/http/http.types.ts`: small HTTP client contract.
- `apps/web/src/infrastructure/http/axios-http-client.ts`: Axios implementation.
- `apps/web/src/App.tsx`: Phase 1 foundation screen.
- `apps/web/src/shared/components/*`: small reusable UI components used today.
- `apps/web/src/stores/network-status.store.ts`: global online/offline status.

Frontend dependency direction:

```text
Presentation -> Application -> Domain
Infrastructure implements external concerns
```

Do not create empty future feature layers. When a feature becomes real, use practical layers only
where they help testing, business rules, offline support, alternate data sources, or maintainability.

## Shared Package

`packages/shared` must remain framework-independent.

Allowed:

- common API response types
- constants
- enums
- API-compatible plain TypeScript types

Not allowed:

- React components
- Express middleware
- Mongoose schemas or models
- browser-specific code
