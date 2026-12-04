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
| T1 | S1, S2, S4 | inline | pending | |
| T2 | S5 | inline | pending | |
| T3 | S3, S4 | inline | pending | |
| T4 | S1, S4 | inline | pending | |
| T5 | S5 | inline | pending | |
| T6 | S6 | inline | pending | |

T1 schema, constraints, RLS, migration files · T2 time-zone aware availability · T3 Supabase clients, login/logout, proxy, studio guard, role-aware navigation · T4 data layer (browser reads under RLS, Server Actions for writes with authorization) · T5 public booking through Server Actions · T6 seed script, RLS checks, full verification.
Route evidence: no Writer trigger (units depend on each other: T4/T5 need T1's schema and T3's clients), so all inline.

## Log

- **L1 (2026-12-03, user request verbatim):** "Actualmente el proyecto tiene caché en los componentes y está mostrando información moqueada, pero esto lo voy a pasar a una base de datos, obviamente va a tener login, autenticación, manejo de estados operaciones crud etc. hacerlo funcionar practicamente. Pero esta es la aplicación que va a tener el cliente o el usuario final, es decir, esto lo va a tener un administrador, lo va a tener un trabajador, etc. Pero ahora necesito hacer la parte desde donde se van a agendar las citas, que es la parte en la que los clientes de mis usuarios van a tener que agendar y a mis usuarios les van a llegar todas esas citas y se van a ir acomodando en el calendario, etc. Por eso digo que necesita un login, autenticación, etc., ya que solamente usuarios autorizados van a poder acceder a este panel administrativo."
- **L2 (2026-12-03, user):** provider choice "Supabase"; worker scope "Solo lo suyo".
- L3 Architecture: reads go through the browser Supabase client under RLS (parallel, role-scoped); writes go through Server Actions that authenticate, authorize (S4) and run the existing pure domain operations (`mocks/repositories/appointment-ops.ts`) over a working set loaded from Postgres, then persist with the server-only secret key. The exclusion constraint is the final race guard. Public booking never exposes appointments or clients to `anon`.
- L4 Time zone: the server runs in UTC, so availability must use `settings.timeZone` (America/Mexico_City by default) instead of the process time zone (previous limitation L5 of elixir-studio-p0).
