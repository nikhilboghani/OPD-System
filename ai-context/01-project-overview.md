# Project Overview

## Product

Proctology OPD Management System for a clinic with two branches.

The final system is expected to support patient management, appointments, OPD visits,
proctology examination, prescriptions, billing, reports, settings, multi-branch access, PWA
installation, and offline plus online operation.

## Current Scope

Current scope is only Phase 1 foundation.

Implemented foundation:

- npm workspaces monorepo
- React + TypeScript + Vite frontend
- Tailwind CSS styling
- React Router
- Axios behind a small HTTP client abstraction
- Zustand only for true global state foundation
- Express + TypeScript backend
- MongoDB + Mongoose connection lifecycle
- Zod environment validation
- Pino structured logging
- centralized request IDs
- centralized API responses
- centralized error handling
- health and readiness endpoints
- Docker Compose MongoDB service
- ESLint, Prettier, Husky, lint-staged
- Vitest + Supertest backend foundation tests

## Non-Goals For This Phase

Do not add business entities or workflows during Phase 1. The foundation screen is intentionally not
a final dashboard.

Avoid adding libraries unless they are directly needed by the current request and fit the approved
stack. Do not add TanStack Query, Redux, RTK Query, shadcn/ui, Material UI, Ant Design, Bootstrap,
Nx, Turborepo, Lerna, Redis, queues, WebSockets, or PWA tooling yet.

## Design Intent

The architecture should be production-grade but practical. Prefer clear MERN conventions and
feature-based organization over ceremony. Introduce abstractions only when they protect a real
boundary, improve testing, support future offline work, or reduce meaningful duplication.
