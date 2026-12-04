# L'Élixir de Miin Studio

Studio app for L'Élixir de Miin: interactive agenda, appointment management, public booking portal and management modules. Data lives in Supabase (Postgres + Auth). Staff sign in; clients book through the public portal without an account. There are no real payments or WhatsApp/SMS delivery yet. Booking confirmation email uses Resend when configured.

Spec: [`docs/elixir-studio-prompt.md`](docs/elixir-studio-prompt.md) · Progress logs: [`odd/tasks/elixir-studio-p0.md`](odd/tasks/elixir-studio-p0.md), [`odd/tasks/supabase-backend.md`](odd/tasks/supabase-backend.md)

## Setup

1. Create `.env.local` (never commit it):

   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   SUPABASE_SECRET_KEY=sb_secret_...   # server only: Dashboard → Project Settings → API Keys
   RESEND_API_KEY=re_...            # server only: Resend API key
   RESEND_FROM_EMAIL="L'Élixir de Miin <reservas@your-verified-domain.example>"
   ```

2. Apply the migrations in `supabase/migrations/` (`supabase db push` or the dashboard SQL editor), then load the catalog with `supabase/seed.sql`.
   The seed uses `ON CONFLICT DO NOTHING`; reloading it does not rename existing professionals or replace a customized live catalog.
   The Samantha migration updates only the original demo professional IDs/names. Check existing appointments before applying it: historical appointments linked to `pro-1` will display the new name. Customized professional records require a deliberate manual migration.
3. Create the first admin: add a user in Dashboard → Authentication → Users, then link it:

   ```sql
   insert into public.profiles (id, full_name, role)
   values ('<auth user uuid>', 'Name', 'admin');
   -- A worker also needs the professional they are: role 'worker', professional_id '<professional id>'
   ```

   Accounts without a profile role cannot enter the studio.

## Run

```bash
pnpm install
pnpm dev               # http://localhost:3000 → /login → /agenda
pnpm test              # vitest: availability, pricing, payments, permissions, mappers, public booking
pnpm typecheck         # tsc --noEmit
pnpm lint
pnpm build
pnpm db:types          # regenerate types/supabase.ts from the linked project
pnpm db:seed:generate  # rebuild supabase/seed.sql from mocks/seed (catalog only)
```

## Access model

- **Admin**: everything.
- **Worker**: only their own appointments and agenda, the clients they attend and those payments. No catalog, professionals, resources or settings.
- **Public** (`/reservar`): no table access at all. Server Actions return only the catalog, free slots and the visitor's own booking (folio + private key).
- Reads use the browser client under RLS. Every write is a Server Action: it authenticates, authorizes by role, re-runs the domain rules and writes with the server-only secret key. Postgres exclusion constraints reject overlapping professional or cabin time even under concurrent requests.
- The public portal can book several services in one contiguous appointment. Their duration and intermediate buffers are added, and the full interval blocks Samantha. The email and phone entered for that booking are snapshotted for notifications. A Resend confirmation is attempted after persistence; missing email/configuration or a delivery failure never rolls back the booking. Configure and verify the sender domain before expecting delivery. WhatsApp/SMS and scheduled reminders are not sent yet.
- Multi-service bookings check each selected service's cabin at its segment, but persist one primary cabin. Do not activate a second professional for cross-cabin scheduling without extending the persisted resource model; new distinct-cabin combinations are refused when more than one professional is active.

## Routes

| Route | Status |
|---|---|
| `/agenda` | Week (default), day, month, list, by professional and by cabin views; drag to move, drag the bottom edge to resize, click a free slot to create, blocks/breaks/days off, filters, now indicator |
| `/reservaciones` | Pending / confirmed / completed / cancelled / all tabs over appointments; filters by date, source and text; confirm and reject |
| `/reservar` → `/reservar/confirmacion` | Public mobile-first booking wizard (no studio sidebar), folio confirmation |
| `/dashboard`, `/clientes`, `/clientes/[id]`, `/tratamientos`, `/profesionales`, `/recursos`, `/configuracion` | Management modules |
| `/ventas`, `/caja`, `/inventario`, `/reportes`, `/promociones`, `/fidelizacion` | Pending (phases 3–4). Each page states its planned scope |

Global: collapsible sidebar (sheet on mobile), Ctrl/Cmd+K command palette, appointment editor and detail sheet available from every studio page.

## Architecture

```text
app/(studio)/…        studio routes (sidebar layout)
app/(public)/…        public portal (own layout)
features/<domain>/    UI per domain (agenda, appointments, booking, clients, …)
lib/domain/           business rules: availability, pricing, payments, status transitions
lib/queries.ts        TanStack Query hooks + mutation helper
mocks/db.ts           localStorage database (schema version, recovery, serialized writes)
mocks/seed/           reproducible seed with dates relative to today
mocks/repositories/   async typed repositories (swap for HTTP later)
stores/               Zustand, UI state only
types/domain.ts       domain model
```

### Mock persistence

- One source of truth: `mocks/db.ts` stores the whole demo database under `elixir-studio:db`. TanStack Query only caches it; Zustand only holds UI state (open dialogs, agenda view and filters).
- Writes go through a serialized queue and always start from the latest stored copy. Every write is validated again on save: availability, pricing, status transitions and idempotency.
- Schema version check: corrupt or outdated data is backed up under `elixir-studio:db-corrupt:<timestamp>`, the seed is restored and a toast says so.
- Other tabs on the same origin trigger cache invalidation through the `storage` event. There is no cross-device sync and no transactional consistency between devices.
- Restore the seed from the sidebar user menu or **Configuración**. A confirmation is required first.
- `localStorage` is never read during SSR. Data loads after mount, behind loading states.

### Business rules (`lib/domain`)

- **Intervals are half-open `[start, end)`**, so back-to-back appointments are allowed when there are no buffers.
- **Professional time** = `[start − prep − travel, end + cleanup + travel)`. **Cabin time** = `[start − prep, end + cleanup)`, only for in-studio visits. Home visits block travel time but never a cabin.
- Cancelled appointments never block time. When an appointment is edited, it is excluded from its own check.
- These rules are checked: working hours, schedule breaks, time blocks (team, professional or resource), professional authorization, modality, and eligible, active, exclusive resources.
- The portal and the agenda use the same `findAvailableSlots` / `checkAvailability`.
- Money is stored as integer cents (MXN). Appointments keep a price snapshot, so editing the catalog later does not change past appointments.
- Payments carry an idempotency key, so a double click never creates a duplicate. A payment can never exceed the balance, and a refund can never exceed the amount paid. Public bookings are idempotent by booking key.

## Data notes

- The catalog was verified against <https://www.elixirdemiin.com/> on 2026-12-03: all 12 treatment names, descriptions and prices, plus the Dermapen variants. Durations, buffers, resources, professionals, clients and appointments are **demo data**.
- Clients, addresses and aesthetic profiles are fictitious. Consents are prototypes, not legal documents.

## Known limitations

- Times use the browser's local time zone. The business time zone is stored in settings but not applied yet.
- Each appointment reserves at most one resource (a cabin). Equipment such as Dermapen is listed but not reserved per appointment.
- Phase 3–4 modules (sales, cash register, inventory, loyalty, promotions, reports) are not implemented yet.
