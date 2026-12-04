# Feature: supabase-backend

Objective: replace the localStorage demo database with Supabase (Postgres + Auth + RLS) so public bookings reach the studio agenda, and only authorized staff (admin, worker) can access the studio panel.
Branch: `feat/supabase-backend` (from `feat/elixir-studio-p0`) · Delivery: ask-on-risk · Test runner: `pnpm test` (vitest) + `pnpm typecheck` + `pnpm lint` + `pnpm build`. Supabase project: `elixir-app` (ref `yqmjcsxdrqgbmwvolssd`).

## Specs

- **S1 Real database.** "esto lo voy a pasar a una base de datos" · "manejo de estados operaciones crud etc. hacerlo funcionar practicamente". Every entity in `types/domain.ts` is persisted in Supabase Postgres; the UI keeps using the same `api` surface. Migrations live in `supabase/migrations/`.
- **S2 Integrity at the database.** Double bookings are impossible even under concurrent requests: a Postgres exclusion constraint mirrors `lib/domain/availability.ts` (professional interval `[start - prep - travel, end + cleanup + travel)`, exclusive in-studio resource interval `[start - prep, end + cleanup)`, cancelled appointments never block). Folio and booking key are unique; payment idempotency keys are unique.
- **S3 Authentication and roles.** "obviamente va a tener login, autenticación" · "esto lo va a tener un administrador, lo va a tener un trabajador" · "solamente usuarios autorizados van a poder acceder a este panel administrativo." Email/password login; every `(studio)` route requires a signed-in user with a role. Role and professional link live in `public.profiles` (never in `user_metadata`).
- **S4 Worker scope (user decision 2026-12-03, "Solo lo suyo").** "Ve y gestiona únicamente sus propias citas y su agenda; ve los datos de los clientes que atiende. No toca catálogo, profesionales, recursos ni configuración. El admin ve y gestiona todo." Enforced by RLS for reads and by server-side authorization for writes.
- **S5 Public booking reaches the studio.** "necesito hacer la parte desde donde se van a agendar las citas, que es la parte en la que los clientes de mis usuarios van a tener que agendar y a mis usuarios les van a llegar todas esas citas y se van a ir acomodando en el calendario". `/reservar` stays public; slots and the booking are computed and validated on the server in the business time zone; the appointment appears in the studio agenda for any staff browser.
- **S6 Verification.** Existing domain tests stay green; new tests cover worker authorization rules and time-zone aware availability; RLS is checked with SQL as `anon`, worker and admin.

Assumption (stated to the user, not contradicted): single business (L'Élixir de Miin), not multi-tenant.
Out of scope: staff user-management UI (users are created in the Supabase dashboard and linked via SQL for now), payments gateway, notifications, phases 3–4 modules.

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S1, S2, S4 | inline | done | 86d8f8f; overlap/contiguous/cancelled checked in SQL |
| T2 | S5 | inline | done | f4cea59; RED then GREEN (Asia/Tokyo tests) |
| T3 | S3, S4 | inline | done | 5e65059; permissions.test.ts 4/4 |
| T4 | S1, S4 | inline | done | 7dbe5ad; mappers round-trip test; build OK |
| T5 | S5 | inline | done | 815e016; public-booking tests 6/6 |
| T6 | S6 | inline | done | this commit; RLS matrix, typecheck, 54/54 tests, build |

T1 schema, constraints, RLS, migration files · T2 time-zone aware availability · T3 Supabase clients, login/logout, proxy, studio guard, role-aware navigation · T4 data layer (browser reads under RLS, Server Actions for writes with authorization) · T5 public booking through Server Actions · T6 seed script, RLS checks, full verification.
Route evidence: no Writer trigger (units depend on each other: T4/T5 need T1's schema and T3's clients), so all inline.

## Log

- **L1 (2026-12-03, user request verbatim):** "Actualmente el proyecto tiene caché en los componentes y está mostrando información moqueada, pero esto lo voy a pasar a una base de datos, obviamente va a tener login, autenticación, manejo de estados operaciones crud etc. hacerlo funcionar practicamente. Pero esta es la aplicación que va a tener el cliente o el usuario final, es decir, esto lo va a tener un administrador, lo va a tener un trabajador, etc. Pero ahora necesito hacer la parte desde donde se van a agendar las citas, que es la parte en la que los clientes de mis usuarios van a tener que agendar y a mis usuarios les van a llegar todas esas citas y se van a ir acomodando en el calendario, etc. Por eso digo que necesita un login, autenticación, etc., ya que solamente usuarios autorizados van a poder acceder a este panel administrativo."
- **L2 (2026-12-03, user):** provider choice "Supabase"; worker scope "Solo lo suyo".
- L3 Architecture: reads go through the browser Supabase client under RLS (parallel, role-scoped); writes go through Server Actions that authenticate, authorize (S4) and run the existing pure domain operations (`mocks/repositories/appointment-ops.ts`) over a working set loaded from Postgres, then persist with the server-only secret key. The exclusion constraint is the final race guard. Public booking never exposes appointments or clients to `anon`.
- L4 Time zone: the server runs in UTC, so availability must use `settings.timeZone` (America/Mexico_City by default) instead of the process time zone (previous limitation L5 of elixir-studio-p0).
- L5 Verification (T6): RLS checked in a rolled-back transaction per role: anon denied on every table; signed-in user without role sees 0 rows; worker sees 1 own appointment/client/payment, all 12 services, only own profile, and cannot insert or update; admin sees all rows and also cannot write directly (writes only via Server Actions). Security advisor: only finding is the pre-existing `public.rls_auto_enable()` SECURITY DEFINER function (not created here, left untouched). Catalog seed applied (12 services, 2 professionals, 4 resources, settings).
- L6 CLI link (user request): "Usa el cli para conectarte al proyecto." Project linked with `supabase link`; local migration files renamed to the versions the MCP recorded remotely (20261204051602, 20261204052102) so `supabase migration list --remote` matches. `db:types` now uses `--remote`.
- L7 Pending: `.env.local` creation was denied in auto mode, so the user creates it; no browser verification yet; Engram mirror pending (save blocked). Follow-ups: rate limiting/BotID on public actions, staff user-management UI, availability snapshot loads all appointments, public slot labels use the browser time zone.
- L8 (2026-12-04) Browser feedback after the user signed in: auth-js read `Date.now()` during runtime prerendering (partialPrefetching resolves `cookies()` there), fixed with `await io()` in `getServerClient` (24a189b). Phone access over LAN was blocked by the dev-origin guard: added `allowedDevOrigins`; the root redirect moved to `next.config` `redirects()` so `/` is no longer rendered during instant validation (36ede10). Admin profile linked for the first auth user.
- L9 (2026-12-04, user request verbatim): "Haz commits en la rama y pushea, crea el pr al main". Branch rebased onto `origin/main` (drops the duplicate agent-skills commit already on main; tree unchanged), so the PR carries P0 plus the Supabase backend.
