# Coding Rules

## TypeScript

- Strict TypeScript is required.
- Avoid `any`; use `unknown` with narrowing when necessary.
- Do not disable type errors just to make checks pass.
- Keep files focused and avoid giant generic utility modules.

## Environment

- Backend code must use `apps/api/src/config/env.ts`, not scattered `process.env`.
- Frontend code must use `apps/web/src/app/config/env.ts`, not scattered `import.meta.env`.
- Fail fast on invalid configuration.
- Never expose secrets in errors.

## Backend Rules

- `app.ts` configures Express only.
- `server.ts` handles startup and shutdown.
- All APIs are mounted under `/api/v1`.
- Use standard API responses from `shared/utils/api-response.ts`.
- Use `AppError` for expected operational errors.
- Use global error middleware for unknown errors.
- Every request must have an `X-Request-ID` response header.
- Use Pino structured logs.
- Never log passwords, tokens, auth cookies, MongoDB credentials, clinical notes, examination
  findings, prescriptions, or sensitive patient data.

## Frontend Rules

- Do not call Axios directly from components or pages.
- Use the HTTP abstraction in `infrastructure/http`.
- Use Zustand only for true global client state.
- Do not store normal API response data globally by default.
- Use React Hook Form and Zod for future forms.
- Keep React components focused on presentation and workflow state.
- Use Tailwind CSS only; do not add a component framework.

## Architecture Rules

- Prefer composition over inheritance.
- Prefer plain functions over classes unless a class has real value.
- Do not add dependency injection frameworks.
- Do not add interfaces merely for architectural ceremony.
- Do not create empty folders just to display a pattern.
- Keep business boundaries clear.
- Keep future offline support in mind, but do not implement offline/PWA features yet.

## Dependency Rules

Approved frontend stack:

- React
- TypeScript
- Vite
- Tailwind CSS
- React Router
- Axios
- Zustand
- React Hook Form
- Zod

Approved backend stack:

- Node.js
- Express.js
- TypeScript
- MongoDB
- Mongoose
- Zod
- Pino

Do not add TanStack Query, Redux, RTK Query, shadcn/ui, Material UI, Ant Design, Bootstrap, Nx,
Turborepo, or Lerna.
