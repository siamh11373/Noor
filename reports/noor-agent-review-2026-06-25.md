# Noor Multi-Agent Project Review

Date: 2026-06-25  
Project: `/Users/siamhossain/Downloads/salah-os-next`  
Review method: Six downloaded Codex agent profiles from `.codex/agents`, applied as read-only review lenses.

## Agent Roster

| Agent | Role | Review lens |
| --- | --- | --- |
| Nura | Frontend Developer | UI, UX, accessibility, client rendering, performance |
| Kareem | Backend Architect | Supabase, auth, data model, RLS, sync architecture |
| Amina | AI Engineer | AI readiness, product intelligence, privacy-scoped context |
| Samir | Code Reviewer | Correctness, maintainability, type safety, user-facing bugs |
| Layla | DevOps Automator | CI/CD, dependencies, deployment, reproducibility |
| Idris | SRE | Reliability, failure modes, observability, graceful degradation |

## Executive Summary

Noor has a strong product foundation: a coherent Next.js app, a clear design system, Supabase RLS, thoughtful onboarding, deterministic prayer/task/fitness signals, and a working local-to-cloud state model. The app currently passes type-check and production build, and lint has only two warnings.

The largest risks are concentrated in operational and data-integrity paths:

1. Cloud sync is full-state, client-side, last-write-wins, and non-transactional.
2. Supabase read failures can be treated as missing data, which may make a real account look empty.
3. Recurring task completion currently toggles the master task, so one occurrence can mark the whole series complete.
4. Shared leaderboard snapshots are client-computed and client-writable.
5. The dependency tree has active high-severity audit findings.
6. There is no CI, no automated test suite, and no durable observability layer.

## Verification Baseline

Commands run:

| Check | Result |
| --- | --- |
| `npm run type-check` | Passed |
| `npm run lint` | Passed with 2 warnings |
| `npm run build` | Passed with network access for Google Fonts |
| `npm audit --omit=dev` | Failed: 3 vulnerabilities reported, including high-severity `next` and `ws` advisories |

Lint warnings:

- `components/profile/ProfileAvatar.tsx:53`: uses raw `<img>` instead of `next/image`.
- `components/tasks/TimeField.tsx:157`: `aria-expanded` is not supported on the implicit textbox role.

Build note:

- A sandboxed build failed because `next/font/google` needed `fonts.googleapis.com`. With network permission, production build completed successfully. This is not a local code failure, but it does mean the build currently depends on network font fetches.

## Priority Findings

### P0/P1: Cloud Sync Can Overwrite Newer Data

Evidence:

- `components/providers/AuthProvider.tsx:503` serializes store state and schedules saves after a 900 ms debounce.
- `components/providers/AuthProvider.tsx:424` accepts every async sync completion.
- `lib/supabase/state-sync.ts:15` performs unconditional upserts into `user_state` and `weekly_score_snapshots`.

Impact:

- Slow request A can complete after newer request B and overwrite cloud state with older data.
- Multi-tab or multi-device use has no conflict detection.
- `user_state` and leaderboard snapshot writes can partially fail and drift.

Recommendation:

- Replace the dual browser upsert with a single `sync_user_state` RPC.
- Add `expected_version` or `updated_at` compare-and-set behavior.
- Derive weekly snapshots server-side in the same transaction.
- Return structured statuses for accepted, stale, conflict, and retryable failure.

### P1: Remote Read Failures Can Look Like Empty Accounts

Evidence:

- `components/providers/AuthProvider.tsx:324` fetches `user_state` but does not branch on `error`.
- `components/providers/AuthProvider.tsx:335` falls back to default data when no row is present.
- `components/providers/AuthProvider.tsx:354` writes the defaulted payload to local cache.
- `lib/store.ts:239` has `readLocalStateCache`, but bootstrap does not use it as a degraded fallback.

Impact:

- A transient Supabase or RLS failure can make a real account look like a new empty account.
- Users may be pushed into onboarding/default state even when remote data exists.

Recommendation:

- Treat read errors separately from empty rows.
- On read error, hydrate from local cache if available, show a stale/offline banner, and prevent default data from overwriting cache or cloud.
- Add retry/backoff and manual retry.

### P1: Recurring Task Completion Applies To The Whole Series

Evidence:

- `lib/task-recurrence.ts:217` expands recurring tasks by cloning the master task into virtual occurrences.
- `lib/store.ts:1075` strips virtual occurrence IDs to the master ID and toggles the master `completed` flag.

Impact:

- Completing one occurrence of a recurring task marks every occurrence complete.
- This is likely to confuse users and corrupt task history.

Recommendation:

- Add per-occurrence completion exceptions keyed by `masterId + date`.
- Keep master-level completion separate from occurrence-level completion.
- Add unit tests for recurring task expansion and toggling.

### P1: Shared Leaderboard Scores Are Client-Trusted

Evidence:

- `lib/score.ts:89` computes weekly snapshots client-side.
- `lib/supabase/state-sync.ts:25` writes snapshots from the browser.
- `supabase/migrations/20260414000100_weekly_rls_and_accountability_rpcs.sql:22` allows owner inserts.
- `supabase/migrations/20260417120000_circles_multi.sql:102` lets peers and circle members read snapshots.

Impact:

- A user with their JWT can write arbitrary score rows for themselves.
- Accountability boards can be gamed, and pillar-score trust is weakened.

Recommendation:

- Move snapshot derivation into the server-side sync RPC.
- Restrict direct browser writes to `weekly_score_snapshots`.
- Consider an audit trail for score changes if social trust matters.

### P1: Dependencies Have Active High-Severity Advisories

Evidence:

- `npm audit --omit=dev` reported high-severity advisories for the locked `next` and `ws` versions.
- `package.json:34` declares `next`.
- `package-lock.json` locks the dependency graph.

Impact:

- The app carries known framework and websocket advisories.

Recommendation:

- Update Next, Supabase packages, and transitive `ws` to patched versions.
- Rerun `npm audit --omit=dev`.
- Add audit gating in CI for high-severity issues.

### P1: No CI, Tests, Or Release Gate

Evidence:

- No `.github/workflows` or equivalent CI config was found.
- `package.json` has `lint` and `type-check`, but no `test` script.
- `vercel.json:6` uses `npm install` instead of `npm ci`.

Impact:

- Regressions in sync, recurrence, auth redirects, RLS, and accessibility can ship without a blocking check.
- Deployments are less reproducible than they should be.

Recommendation:

- Add CI with `npm ci`, `npm run lint`, `npm run type-check`, `npm audit --audit-level=high`, and `npm run build`.
- Add focused unit tests for pure helpers and integration tests for Supabase policies/RPCs.
- Change Vercel install to `npm ci`.

## Agent Feedback

### Nura, Frontend Developer

Strengths:

- The design-token system is coherent in `tailwind.config.ts` and `app/globals.css`.
- Radix primitives are already used for dialogs and menus.
- Reduced-motion handling exists in key animation areas.

Findings:

- `app/layout.tsx:28` fetches Supabase/user/profile theme data in the root layout, and `app/layout.tsx:70` wraps every route in `AuthProvider`. Public and auth routes pay dashboard provider cost.
- `components/layout/TopNav.tsx:70` uses an absolute centered nav pill with four text links and no mobile collapse/bottom-nav pattern.
- `components/layout/TopNav.tsx:55` gives the logo image empty alt text while the visible "Noor" text is hidden on mobile, leaving the home link weakly named for assistive tech.
- Several form labels are visual only rather than programmatically associated.
- Broad Zustand subscriptions appear in hot paths, including `hooks/usePrayerTimes.ts:16` and `app/tasks/page.tsx:358`.
- `components/layout/DashboardShell.tsx:36` mounts decorative floral imagery at shell level. The source floral PNGs are about 1.2 to 1.4 MB each.

Recommendations:

- Split public, auth, and dashboard route groups so dashboard providers load only for authenticated app routes.
- Rework mobile navigation and accessible logo naming.
- Introduce a typed field helper that enforces `id`/`htmlFor`.
- Tighten Zustand selectors and optimize/gate decorative imagery.

### Kareem, Backend Architect

Strengths:

- Core tables have RLS enabled.
- RPCs use `security definer` and `set search_path = public`.
- Middleware uses `auth.getUser()` instead of trusting decoded tokens.
- Production security headers exist in `next.config.js`.

Findings:

- `lib/supabase/state-sync.ts:15` uses two independent client upserts for state and snapshots.
- `lib/score.ts:89` and `lib/supabase/state-sync.ts:25` make leaderboard snapshots client-computed and client-writable.
- `components/accountability/PairingInviteDialogs.tsx:59` inserts directly into `accountability_invites`, bypassing the safer `create_accountability_invite` RPC.
- `middleware.ts:18` uses in-memory rate limiting, while auth calls are made directly to Supabase from the browser.
- `lib/supabase/database.ts:15` omits `avatar_url` and `accent_color`, even though `supabase/migrations/20260504000100_profiles_avatar_and_accent.sql:3` adds them.
- `app/account/page.tsx:90` uses `as never` to write profile fields, weakening type safety at the data boundary.

Recommendations:

- Create a transactional sync RPC with revision control and server-derived snapshots.
- Route invite lifecycle through RPCs and remove direct insert/update policies where possible.
- Regenerate Supabase types and remove `as never` writes.
- Move abuse controls to durable infrastructure such as Supabase Auth controls, Turnstile, or Redis-backed server routes.

### Amina, AI Engineer

Strengths:

- Noor has useful deterministic signals: prayers, tasks, recurrence, weekly scoring, timers, onboarding preferences, and accountability.
- `user_state` is owner-only via RLS, while shared weekly snapshots are separated.
- `lib/supabase/state-sync.ts:7` is a clean integration point for derived features.

Findings:

- There are no AI/ML/vector/provider dependencies in `package.json`, and no AI API route.
- `types/index.ts:49` includes `aiPlanUsed`, but the product does not currently implement AI behavior.
- `user_state` contains sensitive raw data, including reflections, family entries, food transcripts, location, savings, and fitness logs.
- `components/public/landing/PrivacyAccountability.tsx:78` says partners see "a single number", while circle members can read `pillar_scores`.
- `components/public/landing/HowItWorks.tsx:8` says "No social login", but Google OAuth exists in `components/auth/AuthPage.tsx:277`.
- Automation is client-local rather than durable.

Recommendations:

- Define the first AI feature narrowly, such as weekly plan suggestions, prayer-window task planning, food parsing, or reflection summary.
- Add a server-only AI boundary.
- Build an allowlisted `AIContext` layer that defaults to derived features and requires explicit consent for raw notes.
- Add `ai_runs` metadata for model/provider, prompt version, input scope, output, user response, latency, cost, and safety status.
- Fix trust copy around Google login, third-party services, pillar-score sharing, and future AI processing.

### Samir, Code Reviewer

Strengths:

- Strict TypeScript passes.
- Shared logic is modular enough for focused tests.
- Auth/security improvements are already visible in multiple places.
- Task calendar interaction logic is thoughtful and testable.

Findings:

- Cloud autosave can complete out of order and overwrite newer state.
- Recurring task completion toggles the whole series.
- `components/onboarding/OnboardingFlow.tsx:111` validates a city string, but `hooks/usePrayerTimes.ts:25` only uses lat/lng and falls back to geolocation or defaults.
- `app/page.tsx:20`, `components/auth/AuthPage.tsx:97`, and `components/auth/VerifyEmailClient.tsx:18` still pass/read email addresses in URLs.
- Supabase types are stale, forcing unsafe casts.

Recommendations:

- Serialize or version cloud writes.
- Add per-occurrence recurring task state.
- Geocode typed cities or stop asking for city as if it determines prayer times.
- Remove email from verification URLs.
- Add tests for recurrence, sync ordering, onboarding location, and auth redirect privacy.

### Layla, DevOps Automator

Strengths:

- `package.json` declares Node 24.
- Security headers are centralized.
- `.gitignore` covers env files, logs, build output, and TypeScript artifacts.
- Supabase migrations show security intent.

Findings:

- `npm audit --omit=dev` reports active vulnerabilities.
- There is no CI workflow, release config, `.env.example`, Supabase CLI config, or test script.
- `vercel.json:6` uses `npm install` instead of `npm ci`.
- Supabase migration deployment is manual and drift-prone.
- Production env validation fails open.
- Middleware rate limiting is per-instance and not durable.

Recommendations:

- Patch dependencies first.
- Add CI and dependency automation.
- Switch Vercel install to `npm ci`.
- Add `.env.example` and production env validation.
- Add Supabase CLI config and migration scripts.

### Idris, SRE

Strengths:

- Supabase env validation exists.
- Sign-out clears cached user state.
- Loading UX covers slow startup.
- Database has RLS, indexes, triggers, and security-definer RPCs.

Findings:

- Remote read errors can be mistaken for missing data.
- Sync has no retry, backoff, online resume, or conflict control.
- Middleware makes private route access depend on Supabase reads and ignores onboarding query errors.
- `supabase/migrations/20260417120000_circles_multi.sql:53` defines a `circle_members` policy that queries `circle_members` inside its own policy, which may produce recursive-policy failure modes.
- There are no `app/**/error.tsx`, `app/**/loading.tsx`, `instrumentation.ts`, health endpoint, Sentry/OpenTelemetry, or SLO metrics.

Recommendations:

- Add degraded mode for Supabase failures.
- Add retry/backoff and conflict detection.
- Move onboarding DB checks out of middleware or handle DB errors without redirecting users into onboarding.
- Replace recursive RLS checks with security-definer membership helper functions.
- Add route error boundaries, health checks, and telemetry for auth bootstrap, sync attempts, RPC failures, and hydration latency.

## Suggested Remediation Roadmap

### Week 1: Data Safety And Correctness

- Implement versioned transactional `sync_user_state` RPC.
- Add degraded startup path using local cache on read errors.
- Fix recurring task completion to store per-occurrence state.
- Remove email addresses from verification URLs.
- Regenerate Supabase types.

### Week 2: Release Safety

- Patch audited dependencies.
- Add CI with install, lint, type-check, audit, build.
- Switch Vercel install to `npm ci`.
- Add `.env.example` and production env validation.
- Add focused tests for recurrence, sync ordering, auth redirects, and prayer location.

### Week 3: Backend And Reliability Hardening

- Move invite creation and score derivation fully server-side.
- Replace recursive circle RLS with helper functions and integration tests.
- Add retry/backoff and offline/online resume for sync.
- Add app error/loading boundaries.
- Add health/telemetry instrumentation.

### Week 4: UX And AI Readiness

- Split public/auth/dashboard route groups.
- Rework mobile navigation and form labeling.
- Optimize decorative assets.
- Define the first AI feature and introduce a privacy-scoped `AIContext`.
- Align public privacy copy with actual sharing and auth behavior.

## Immediate Next Fixes

1. Fix cloud sync ordering and transactional consistency.
2. Fix recurring task occurrence completion.
3. Patch high-severity dependency advisories.
4. Add CI and a test script.
5. Regenerate Supabase types and remove `as never`.
6. Remove email from verification URLs.
7. Add degraded mode for Supabase read failures.
8. Move leaderboard score derivation server-side.
