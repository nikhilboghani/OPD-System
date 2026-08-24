# AI Context: Start Here

This folder is the working memory pack for AI assistants contributing to this repository.
Read these files before making architectural or code changes.

## Reading Order

1. `00-start-here.md`
2. `01-project-overview.md`
3. `02-architecture-map.md`
4. `03-coding-rules.md`
5. `04-commands-and-verification.md`
6. `05-phase-roadmap.md`

## Current Phase

The project is in Phase 1: production-grade project foundation.

Do not implement business modules yet:

- authentication
- users, roles, permissions
- clinics or branches
- patients
- appointments
- visits
- examinations
- prescriptions
- billing
- reports
- settings
- audit logs
- PWA, offline mode, sync engine

The correct work right now is foundation quality: architecture, tooling, environment validation,
request lifecycle, health checks, shared primitives, and clean maintainable structure.

## Source Of Truth

- `requirements.md` is the full product and Phase 1 requirement source.
- `README.md` is the developer onboarding document.
- This `ai-context` folder is the fast operational context for future AI work.

If a future request conflicts with this folder, check `requirements.md` and the actual code before
changing direction.
