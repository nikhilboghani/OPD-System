# Proctology OPD Management System

Phase 1 establishes a production-grade but practical MERN foundation for a two-branch proctology OPD system. Business modules such as patients, appointments, prescriptions, billing, authentication, PWA, and offline sync are intentionally not implemented yet.

## Architecture

This is an npm workspaces monorepo:

- `apps/web`: React, TypeScript, Vite, Tailwind CSS, React Router, Axios abstraction, Zustand foundation state.
- `apps/api`: Express, TypeScript, MongoDB, Mongoose, Zod configuration validation, Pino logging.
- `packages/shared`: framework-independent TypeScript types shared by apps.

The backend keeps Express setup in `app.ts`, bootstrapping in `server.ts`, validated configuration in `config/env.ts`, database lifecycle in `config/database.ts`, and reusable middleware/utilities under `shared`.

The frontend keeps routing and providers under `app`, external HTTP concerns under `infrastructure/http`, reusable UI under `shared/components`, and true global client state under `stores`.

## Prerequisites

- Node.js 22 or newer
- npm 10 or newer
- Docker and Docker Compose

## Environment Setup

Create local environment files from the examples:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

## Installation

```bash
npm install
```

## Start MongoDB

```bash
docker compose up -d
```

## Development

Run frontend and backend together:

```bash
npm run dev
```

Run only the API:

```bash
npm run dev:api
```

Run only the web app:

```bash
npm run dev:web
```

## Quality Checks

```bash
npm run lint
npm run typecheck
npm run test
npm run format:check
```

## Production Build

```bash
npm run build
```

The API compiles TypeScript into `apps/api/dist`. The web app builds through Vite into `apps/web/dist`.

## Health Endpoints

```text
GET http://localhost:5000/api/v1/health
GET http://localhost:5000/api/v1/health/ready
```

`/health` verifies that the API process is alive. `/health/ready` verifies required dependencies and currently checks MongoDB connectivity.
