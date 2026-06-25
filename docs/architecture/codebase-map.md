# Noor Codebase Map

Noor is organized by product context first, with routing, shared primitives, infrastructure, state, and types kept behind stable boundaries.

## Routing

`app/` is for Next.js routing only: layouts, route wrappers, loading and error states, API routes, metadata, globals, and auth callback handling.

Dashboard route files should stay thin and import their implementation from `features/<domain>/pages`.

## Features

Feature folders own product behavior and feature-specific UI:

- `features/marketing`
- `features/auth`
- `features/onboarding`
- `features/dashboard-shell`
- `features/faith`
- `features/tasks`
- `features/fitness`
- `features/family`
- `features/circles`
- `features/account`
- `features/timer`
- `features/theme`
- `features/ai-readiness`

Feature code should prefer imports from its own feature first, then `shared`, then `infrastructure`.

## Shared

`shared/` contains cross-feature code:

- `shared/ui` for generic visual primitives.
- `shared/hooks` for cross-cutting hooks.
- `shared/date` for date-key helpers.
- `shared/scoring` for score calculation.
- `shared/shortcuts` for keyboard shortcut infrastructure.
- `shared/types` for the central domain type surface.
- `shared/utils` for generic utilities.

## Infrastructure

`infrastructure/` contains external-system boundaries:

- `infrastructure/supabase` for Supabase clients, generated database types, environment helpers, middleware helpers, and sync mapping.
- `infrastructure/telemetry` for event logging and metadata sanitization.

Feature code should not import infrastructure unless it is directly handling auth, persistence, or an external boundary.

## Store

`store/` owns the Zustand store boundary.

- `store/use-salah-store.ts` contains the active store implementation.
- `store/defaults.ts` exposes default-state helpers.
- `store/serialization.ts` exposes persistence and cache helpers.
- `store/slices/` is reserved for future action-slice extraction that preserves the public `useSalahStore` API.

`@/lib/store` remains a compatibility adapter.

## Compatibility Adapters

The old public paths remain available while the app migrates:

- `@/lib/*`
- `@/components/ui*`
- `@/hooks/*`
- `@/types`

New code should prefer the new feature, shared, infrastructure, and store paths.
