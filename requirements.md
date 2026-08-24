# Project: Proctology OPD Management System

We are starting **Phase 1: Production-Grade Project Foundation** for a Proctology OPD Management System.

The clinic has two branches. The final application will eventually support:

* Patient Management
* Appointment Management
* OPD Visits
* Proctology Examination
* Prescription
* Billing
* Reports
* Settings
* Multi-branch access
* PWA installation
* Offline + Online operation

However, **DO NOT implement any business modules in this phase**.

The goal of this phase is only to establish a **clean, scalable, maintainable, production-grade MERN foundation**.

The architecture must be professional, but **do not over-engineer it**.

Use practical separation of concerns rather than blindly implementing every Clean Architecture or Hexagonal Architecture pattern.

---

# 1. Technology Stack

## Frontend

Use:

* React
* TypeScript
* Vite
* Tailwind CSS
* React Router
* Axios
* Zustand
* React Hook Form
* Zod

Do NOT use:

* TanStack Query / React Query
* Redux
* RTK Query
* shadcn/ui
* Material UI
* Ant Design
* Bootstrap

The UI should be built using React + Tailwind CSS.

## Backend

Use:

* Node.js
* Express.js
* TypeScript
* MongoDB
* Mongoose
* Zod
* Pino

## Development / Infrastructure

Use:

* npm Workspaces
* Docker
* Docker Compose
* ESLint
* Prettier
* Husky
* lint-staged
* Vitest
* Supertest

Use current stable and mutually compatible versions.

Do not install dependencies that are not actually needed.

---

# 2. Architecture Philosophy

This project should be **production-grade but practical**.

Apply these principles:

* separation of concerns
* dependency direction
* feature-based organization
* reusable infrastructure
* centralized configuration
* centralized error handling
* testability
* maintainability
* clear business boundaries

Avoid:

* unnecessary interfaces
* unnecessary base classes
* unnecessary factories
* unnecessary dependency injection frameworks
* excessive abstraction
* creating files only to satisfy an architectural pattern

Use abstractions only where they provide real value.

The code should remain understandable to a normal MERN developer.

---

# 3. Monorepo Structure

Create an npm workspaces monorepo.

```text
proctology-opd/
│
├── apps/
│   ├── web/
│   └── api/
│
├── packages/
│   └── shared/
│
├── docker-compose.yml
├── package.json
├── .gitignore
├── .prettierrc
├── eslint.config.js
└── README.md
```

Responsibilities:

```text
apps/web
→ React frontend

apps/api
→ Express backend

packages/shared
→ framework-independent shared TypeScript code
```

Do NOT add:

* Nx
* Turborepo
* Lerna

Keep workspace management simple.

---

# 4. Backend Architecture

Use a modular layered architecture.

Inside:

```text
apps/api/src
```

create:

```text
src/
│
├── config/
│   ├── env.ts
│   ├── database.ts
│   └── logger.ts
│
├── modules/
│
├── routes/
│   └── index.ts
│
├── shared/
│   ├── errors/
│   │   └── AppError.ts
│   │
│   ├── middleware/
│   │   ├── error.middleware.ts
│   │   ├── not-found.middleware.ts
│   │   └── request-id.middleware.ts
│   │
│   ├── types/
│   └── utils/
│       ├── async-handler.ts
│       └── api-response.ts
│
├── app.ts
└── server.ts
```

Do not create unnecessary empty folders.

---

# 5. Future Backend Module Structure

Future business modules should generally follow:

```text
modules/
└── patient/
    ├── patient.model.ts
    ├── patient.repository.ts
    ├── patient.service.ts
    ├── patient.controller.ts
    ├── patient.routes.ts
    ├── patient.schema.ts
    └── patient.types.ts
```

Expected request lifecycle:

```text
Request
   ↓
Route
   ↓
Controller
   ↓
Service
   ↓
Repository
   ↓
Mongoose
   ↓
MongoDB
```

Responsibilities:

### Controller

Responsible for:

* HTTP request/response
* params/query/body extraction
* calling services
* returning standardized responses

Keep controllers thin.

### Service

Responsible for:

* business logic
* application rules
* orchestration

### Repository

Responsible for:

* Mongoose queries
* persistence operations
* database-specific logic

### Model

Responsible for:

* Mongoose schema
* indexes
* persistence configuration

### Schema

Use Zod for request validation.

Do not implement actual domain modules in Phase 1.

---

# 6. Environment Configuration

Create:

```text
apps/api/.env.example
```

with:

```env
NODE_ENV=development
PORT=5000

MONGODB_URI=mongodb://localhost:27017/proctology_opd

CORS_ORIGIN=http://localhost:5173

LOG_LEVEL=info
```

Create:

```text
config/env.ts
```

Use Zod to:

* read environment variables
* validate them
* transform them when necessary
* expose a typed configuration object

Do NOT use `process.env` throughout the codebase.

All application code should use the validated configuration module.

The application should fail fast on invalid configuration.

Never expose secrets in error messages.

---

# 7. MongoDB Configuration

Create:

```text
config/database.ts
```

Implement proper Mongoose connection handling.

Requirements:

* use validated MongoDB URI
* connect before starting the HTTP server
* log successful connection
* log connection failures
* handle connection events
* disconnect cleanly during shutdown
* never log credentials

Do not create business schemas yet.

---

# 8. Express Application

Create:

```text
app.ts
```

Configure:

* JSON parsing
* URL-encoded parsing
* CORS
* Helmet
* compression
* request IDs
* request logging
* API routes
* 404 handling
* global error handling

Use sensible body-size limits.

Middleware ordering must be intentional.

`app.ts` must not start the server.

---

# 9. Server Bootstrap

Create:

```text
server.ts
```

Responsibilities:

```text
Load validated config
        ↓
Connect MongoDB
        ↓
Start HTTP server
        ↓
Register shutdown handlers
```

Keep server bootstrapping separate from Express configuration.

---

# 10. API Versioning

All APIs should be under:

```text
/api/v1
```

Create:

```text
routes/index.ts
```

Future routes should be registerable here.

Do not implement business routes yet.

---

# 11. Standard API Responses

Create one consistent response format.

## Success

```json
{
  "success": true,
  "message": "Service is healthy",
  "data": {}
}
```

## Error

```json
{
  "success": false,
  "message": "Something went wrong",
  "code": "INTERNAL_SERVER_ERROR"
}
```

Create small typed response utilities.

Do not build an unnecessarily complex response class hierarchy.

---

# 12. Application Error

Create:

```text
shared/errors/AppError.ts
```

Support:

* message
* statusCode
* code
* optional details
* optional operational flag if useful

Example future usage:

```ts
throw new AppError(
  "Patient not found",
  404,
  "PATIENT_NOT_FOUND"
);
```

---

# 13. Async Handler

Create a typed async request handler wrapper to avoid repetitive try/catch blocks.

Keep it simple.

Do not introduce unnecessary base controller classes.

---

# 14. Global Error Handling

Create:

```text
error.middleware.ts
```

Handle:

* AppError
* Zod validation errors
* malformed JSON
* unknown errors

Unknown errors should:

* be logged internally
* return a generic safe API error

Never expose stack traces in production.

Never expose:

* credentials
* internal file paths
* sensitive configuration
* patient information

---

# 15. 404 Handling

Unknown API routes should return:

```json
{
  "success": false,
  "message": "Route not found",
  "code": "ROUTE_NOT_FOUND"
}
```

Use the standard API response structure.

---

# 16. Request IDs

Every request should have a request ID.

Support:

```text
X-Request-ID
```

If no valid request ID exists, generate one using:

```ts
crypto.randomUUID()
```

Return the request ID in response headers.

Make it available to logs.

---

# 17. Logging

Use Pino.

Create:

```text
config/logger.ts
```

Use structured logging.

Include useful request metadata:

* requestId
* method
* path
* statusCode
* responseTime

Development logs may be readable.

Production logs should remain structured.

Never log:

* passwords
* tokens
* auth cookies
* MongoDB credentials
* clinical notes
* examination findings
* prescriptions
* other sensitive patient data

---

# 18. Security Foundation

Configure:

* Helmet
* CORS
* compression
* request body size limits

CORS must use environment configuration.

Do not allow all origins in production.

Do not implement yet:

* JWT
* authentication
* refresh tokens
* permissions
* roles

Those will come in the authentication phase.

---

# 19. Health APIs

Create:

```text
GET /api/v1/health
```

This checks whether the application process is alive.

Example:

```json
{
  "success": true,
  "message": "Service is healthy",
  "data": {
    "status": "UP"
  }
}
```

Also create:

```text
GET /api/v1/health/ready
```

This verifies required dependencies.

For now check MongoDB connectivity.

If MongoDB is unavailable, readiness should return an appropriate non-success status.

---

# 20. Graceful Shutdown

Handle:

```text
SIGINT
SIGTERM
```

Expected flow:

```text
Signal received
      ↓
Stop accepting new requests
      ↓
Close HTTP server
      ↓
Disconnect MongoDB
      ↓
Exit
```

Also handle:

```text
uncaughtException
unhandledRejection
```

appropriately.

Prevent shutdown from executing multiple times.

---

# 21. Frontend Architecture Philosophy

The frontend should also be production-grade.

Use a **practical feature-based architecture inspired by Clean/Hexagonal Architecture**, but do not make it unnecessarily complex.

The frontend should maintain this dependency direction:

```text
Presentation
     ↓
Application
     ↓
Domain

Infrastructure implements external concerns.
```

However, do not create interfaces and use-case classes for every trivial operation.

Apply stronger separation only where business logic actually exists.

---

# 22. Frontend Base Structure

Inside:

```text
apps/web/src
```

create:

```text
src/
│
├── app/
│   ├── router/
│   │   └── AppRouter.tsx
│   │
│   ├── providers/
│   │   └── AppProviders.tsx
│   │
│   └── config/
│
├── core/
│   ├── errors/
│   ├── types/
│   └── utils/
│
├── infrastructure/
│   └── http/
│       ├── http-client.ts
│       ├── axios-http-client.ts
│       └── http.types.ts
│
├── features/
│
├── shared/
│   ├── components/
│   ├── hooks/
│   └── utils/
│
├── stores/
│
├── styles/
│   └── index.css
│
├── App.tsx
└── main.tsx
```

Do not create business features yet.

Do not create folders merely to make the architecture look impressive.

If a folder is not required yet, it may remain absent until needed.

---

# 23. Future Feature Architecture

For important business features such as:

* patients
* appointments
* visits
* examinations
* prescriptions
* billing

use this practical structure:

```text
features/
└── patients/
    │
    ├── domain/
    │
    ├── application/
    │
    ├── infrastructure/
    │
    └── presentation/
```

But only introduce these layers when the feature is implemented.

Do NOT create all of them as empty folders during Phase 1.

---

# 24. Domain Layer

The domain layer contains core business concepts.

Future examples:

```text
domain/
├── patient.types.ts
├── patient.repository.ts
└── patient.rules.ts
```

Domain code must NOT import:

* React
* Axios
* Zustand
* Tailwind
* browser APIs

Keep domain code framework-independent.

Do not force classes/entities where plain TypeScript objects and functions are sufficient.

---

# 25. Application Layer

The application layer coordinates business operations.

Future example:

```text
application/
├── create-patient.ts
├── search-patients.ts
└── get-patient-details.ts
```

A use case may be a simple function.

Do NOT create a class just because Clean Architecture examples use classes.

For example, prefer:

```ts
export async function createPatient(...) {
  ...
}
```

when that is sufficient.

Use classes only when they provide real value.

---

# 26. Infrastructure Layer

The infrastructure layer contains implementation details.

Future examples:

```text
infrastructure/
├── patient.api.ts
└── patient.repository.ts
```

It may use:

* Axios
* browser storage
* IndexedDB later
* external APIs

Infrastructure may implement contracts expected by the domain/application layer.

---

# 27. Presentation Layer

The presentation layer contains:

```text
presentation/
├── pages/
├── components/
├── hooks/
└── forms/
```

It may use:

* React
* Tailwind CSS
* React Hook Form
* Zustand where appropriate

React components should not contain significant business logic.

---

# 28. Practical Dependency Rule

For a future patient feature, the flow should conceptually be:

```text
PatientPage
     ↓
usePatients
     ↓
Application function
     ↓
Repository abstraction
     ↓
HTTP repository
     ↓
HTTP client
     ↓
Axios
     ↓
Backend API
```

But keep this practical.

If a feature is only doing a trivial read with no business behavior, do not create six layers just to make one GET request.

Introduce the extra boundary when it helps:

* testing
* offline support
* business rules
* alternate data sources
* maintainability

---

# 29. HTTP Client Abstraction

We do NOT want Axios used directly throughout components.

Create a small HTTP abstraction.

Example interface:

```ts
export interface HttpClient {
  get<T>(url: string, config?: unknown): Promise<T>;

  post<TResponse, TBody>(
    url: string,
    body: TBody
  ): Promise<TResponse>;

  put<TResponse, TBody>(
    url: string,
    body: TBody
  ): Promise<TResponse>;

  delete<T>(url: string): Promise<T>;
}
```

Create:

```text
infrastructure/http/axios-http-client.ts
```

that implements the abstraction using Axios.

Keep the abstraction small.

Do not try to recreate Axios.

---

# 30. Axios Configuration

Create:

```text
apps/web/.env.example
```

Example:

```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
```

Create one configured Axios instance.

Configure:

* base URL
* JSON headers
* reasonable timeout

Do not implement authentication interceptors yet.

Do not access Axios directly in React pages/components.

---

# 31. Frontend Environment Validation

Do not directly scatter:

```ts
import.meta.env.VITE_...
```

throughout the application.

Create a small frontend config module.

Example:

```text
app/config/env.ts
```

Validate required frontend environment values.

Use Zod if appropriate.

The rest of the application should consume the typed config.

---

# 32. API State Handling

Do NOT install TanStack Query.

Future feature hooks can manage:

```text
data
loading
error
```

using normal React state.

Example concept:

```ts
const [data, setData] = useState<T | null>(null);
const [loading, setLoading] = useState(false);
const [error, setError] = useState<string | null>(null);
```

Do not create a homemade React Query replacement.

Avoid complicated caching during Phase 1.

---

# 33. Zustand Rules

Use Zustand only for true global client state.

Future examples:

* current authenticated user
* selected clinic branch
* network status
* application preferences

Do NOT put every API response into Zustand.

Do NOT use Zustand for basic local component state.

---

# 34. React Hook Form + Zod

Use:

```text
React Hook Form
+
Zod
```

for future forms.

Do not create business forms yet.

Keep validation schemas close to the feature that owns them.

---

# 35. Tailwind CSS

Use Tailwind CSS only for styling.

Do not install a component framework.

Do NOT use:

* shadcn/ui
* Material UI
* Ant Design
* Bootstrap

Create reusable components gradually.

Do not build a huge design system during Phase 1.

---

# 36. Shared UI Components

Create only a few components if the foundation page actually needs them.

Examples:

```text
Button
Loader
StatusBadge
```

Do not prebuild:

```text
Input
Select
Modal
Drawer
Table
Pagination
DatePicker
```

unless they are currently needed.

We will add shared components as real use cases appear.

---

# 37. React Router

Create:

```text
app/router/AppRouter.tsx
```

Use centralized routing.

For now, create only a foundation/root route.

Do not create:

* auth guards
* patient routes
* appointment routes
* dashboard routes

yet.

Keep routing ready for future nested layouts.

---

# 38. Application Providers

Create:

```text
app/providers/AppProviders.tsx
```

Use it for actual cross-application providers.

Do not put unnecessary providers there.

Avoid making `main.tsx` contain all application configuration.

---

# 39. Composition

Do not install a dependency injection framework.

If future features need dependency composition, use simple TypeScript modules/functions.

Example future concept:

```ts
const repository = createPatientRepository(httpClient);

const patientService = createPatientService(repository);
```

Keep dependency wiring explicit and understandable.

Do not build a container, service locator or decorator-based DI system.

---

# 40. Starter Frontend Screen

Create a clean responsive foundation screen using Tailwind CSS.

Display:

```text
Proctology OPD Management System

System Foundation

API
Connected

Database
Connected

Environment
Development
```

The screen should verify:

```text
React
  ↓
HTTP abstraction
  ↓
Axios
  ↓
Express API
  ↓
Mongoose
  ↓
MongoDB
```

Handle:

* loading state
* success state
* error state

Do not build the actual clinic dashboard yet.

---

# 41. Responsive Requirements

Use mobile-first responsive styling.

Ensure the starter application works properly on:

* mobile
* tablet
* laptop
* desktop

No final sidebar or bottom navigation is required yet.

---

# 42. Shared Package

Create:

```text
packages/shared
```

Use it only for framework-independent shared code.

Potential future examples:

* enums
* constants
* API-compatible types

Do not put:

* React components
* Express middleware
* Mongoose models
* database schemas

inside the shared package.

Keep it minimal during Phase 1.

---

# 43. TypeScript

Enable strict TypeScript.

Use:

```json
{
  "strict": true
}
```

Avoid:

```ts
any
```

Use:

```ts
unknown
```

with proper type narrowing where appropriate.

Do not disable errors merely to make compilation succeed.

---

# 44. Path Aliases

Frontend:

```text
@/*
```

Backend:

```text
@/config/*
@/shared/*
@/modules/*
```

Use aliases only where useful.

Verify they work for:

* development
* tests
* builds

---

# 45. ESLint + Prettier

Configure repository-wide:

* ESLint
* Prettier

Support:

* React
* TypeScript
* Node.js

Avoid overly complicated rules.

Do not disable important rules globally just to make validation pass.

---

# 46. Husky + lint-staged

Configure Husky and lint-staged.

On staged files, run appropriate:

* linting
* formatting

Do not run full production builds on every commit.

---

# 47. Root Commands

Create root commands such as:

```text
npm run dev
npm run dev:web
npm run dev:api

npm run build

npm run lint
npm run typecheck

npm run test

npm run format
npm run format:check
```

`npm run dev` should conveniently run frontend and backend.

Use `concurrently` if needed.

Do not add a heavy task runner.

---

# 48. Docker Compose

Create:

```text
docker-compose.yml
```

For Phase 1 include MongoDB only.

Configure:

* MongoDB
* port 27017
* named persistent volume
* healthcheck

Do NOT add:

* Redis
* RabbitMQ
* Kafka
* Elasticsearch
* Nginx

yet.

Frontend/backend can run through npm during development.

---

# 49. Testing

Use:

```text
Vitest
Supertest
```

for backend foundation tests.

Test at minimum:

```text
GET /api/v1/health
```

and:

```text
unknown API route
```

Verify:

* status
* response format
* expected body

Do not create business tests yet.

Frontend tests may remain minimal during this foundation phase.

---

# 50. Production Build

Ensure:

```text
apps/web
```

builds successfully through Vite.

Ensure:

```text
apps/api
```

compiles TypeScript into production-ready JavaScript.

Do not depend on TypeScript runtime execution in production.

---

# 51. README

Create a useful root README.

Include:

* project overview
* architecture overview
* prerequisites
* environment setup
* dependency installation
* Docker MongoDB startup
* development commands
* build commands
* tests
* lint/typecheck
* health endpoints

A new developer should be able to clone and run the application without guessing.

---

# 52. Important Engineering Rules

Follow these rules throughout Phase 1:

1. Keep architecture production-grade but practical.
2. Do not over-engineer.
3. Do not create abstractions without a real purpose.
4. Keep React components focused on presentation.
5. Do not call Axios directly from random components.
6. Keep API/infrastructure concerns centralized.
7. Keep business logic outside React components.
8. Keep controllers thin on the backend.
9. Keep MongoDB access inside repositories.
10. Keep business rules inside services/application code.
11. Use strict TypeScript.
12. Avoid `any`.
13. Validate environments at startup.
14. Centralize error handling.
15. Use structured logging.
16. Do not log sensitive patient information.
17. Do not expose internal errors.
18. Do not commit secrets.
19. Avoid giant files.
20. Avoid giant generic utility modules.
21. Do not introduce frameworks just for architectural purity.
22. Prefer composition over inheritance.
23. Prefer plain functions over classes when functions are enough.
24. Keep code understandable to another MERN developer.
25. Architecture should make future offline support easier, not harder.

---

# 53. Things NOT Required Yet

Do NOT implement:

```text
Authentication
JWT
Refresh tokens

Users
Roles
Permissions

Clinic
Branches

Patients
Appointments

Visits
Examinations

Prescriptions

Billing
Payments

Reports
Settings

Audit Logs

PWA
Service Worker

IndexedDB
Dexie

Offline Mode
Sync Engine

WebSockets
Redis
Queues
Cron Jobs

PDF Generation

File Uploads

WhatsApp Integration
Notifications
```

These will be implemented in later phases.

---

# 54. Verification

After implementation, actually run the project and verify:

```text
npm install
     ↓
PASS

docker compose up -d
     ↓
MongoDB healthy

npm run dev
     ↓
Frontend starts
Backend starts

Backend
     ↓
MongoDB connected

GET /api/v1/health
     ↓
200

GET /api/v1/health/ready
     ↓
200

Frontend
     ↓
HTTP abstraction
     ↓
Axios
     ↓
Backend
     ↓
Health status displayed

npm run lint
     ↓
PASS

npm run typecheck
     ↓
PASS

npm run test
     ↓
PASS

npm run build
     ↓
PASS
```

If something fails:

1. inspect the real error
2. fix the root cause
3. rerun validation

Do not disable linting, type checks or tests just to make validation pass.

---

# 55. Final Response After Implementation

When Phase 1 is complete, provide:

## Folder Structure

Show the actual final folder structure.

## Backend Architecture

Briefly explain:

* startup lifecycle
* request lifecycle
* error handling
* database handling
* logging

## Frontend Architecture

Briefly explain:

* presentation layer
* application/business boundary
* infrastructure HTTP layer
* shared components
* state management
* dependency direction

## Commands

Give exact commands for:

```text
installation
MongoDB
development
frontend only
backend only
lint
typecheck
tests
production build
```

## Verification

Tell me which commands were actually executed and whether they passed.

---

# 56. STOP CONDITION

Once the production-grade project foundation works:

**STOP.**

Do NOT proceed to authentication.

Do NOT create business models.

Do NOT create patient or appointment functionality.

Do NOT create the final dashboard.

Do NOT implement PWA/offline support.

I will review this foundation first.

After approval, we will continue **one module at a time**.
