# Phase Roadmap

## Phase 1: Foundation

Status: implemented.

Scope:

- monorepo foundation
- backend app bootstrap
- database connection lifecycle
- configuration validation
- request IDs
- structured logging
- standard responses
- error handling
- health/readiness routes
- frontend foundation screen
- HTTP abstraction
- minimal shared package
- Docker MongoDB
- lint, format, typecheck, tests, build

Stop condition: do not continue into authentication or business modules until the foundation is
reviewed and approved.

## Next Likely Phases

Future phases should be implemented one module at a time after explicit approval.

Likely order:

1. Authentication foundation
2. User and role model
3. Clinic branch model and selection
4. Patient module
5. Appointment module
6. OPD visit module
7. Examination module
8. Prescription module
9. Billing module
10. Reports and settings
11. PWA and offline support

## Future Module Guidance

Backend feature modules should be practical and layered:

```text
routes -> controller -> service -> repository -> Mongoose
```

Frontend feature modules should use practical dependency direction:

```text
presentation -> application -> domain
infrastructure implements external concerns
```

Add extra boundaries only when there is real behavior, validation, test value, offline support,
or alternate data-source complexity.

## Decision Notes

- npm workspaces are used instead of a task runner.
- Axios is centralized behind a small HTTP client abstraction.
- TanStack Query is intentionally not installed.
- Zustand is present only for global app state, currently network status.
- API production build uses `tsconfig.build.json` so test files do not compile into `dist`.
- Vitest ignores `dist` to avoid stale compiled test artifacts.
- Shared package currently contains only framework-independent API response types.
