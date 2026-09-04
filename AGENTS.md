# Agent Context

Before making changes in this repository, read the project context in this order:

1. `ai-context/00-start-here.md`
2. `ai-context/01-project-overview.md`
3. `ai-context/02-architecture-map.md`
4. `ai-context/03-coding-rules.md`
5. `ai-context/04-commands-and-verification.md`
6. `ai-context/05-phase-roadmap.md`

Keep implementation aligned with the current phase. Do not add patient, appointment, OPD,
billing, reporting, sync, notification, or advanced permission modules until requested.

Preserve the existing frontend/backend architecture, API response format, validation style,
auth boundaries, and clinic isolation rules.

Clinic-facing screens, especially login and operational forms, must be polished and fully
responsive with mobile, tablet, and laptop as the primary target viewports. Keep layouts
practical, clear, touch-friendly, and consistent with the OPD admin design language.
