# Feature: elixir-studio-p0

Objective: frontend-only studio app for L'Élixir de Miin (phases 1–2 of `docs/elixir-studio-prompt.md`), prioritizing the interactive agenda and the full booking flow, with mock data persisted in localStorage.
Branch: `feat/elixir-studio-p0` · Delivery: ask-on-risk · Test runner: `pnpm test` (vitest) + `pnpm exec tsc --noEmit` + `pnpm lint` + `pnpm build`.

## Specs

The master spec is `docs/elixir-studio-prompt.md` (sections §1–§27). Requirements below quote it verbatim.

- **S1 Foundations (§2, §5, §6, §22, §23).** "Conserva el preset, las fuentes y las convenciones existentes" · "Esta etapa es exclusivamente frontend. No implementes backend" · "Implementa repositorios locales y servicios asíncronos con interfaces tipadas (`list`, `getById`, `create`, `update`, `remove` cuando proceda) reemplazables por HTTP en una fase futura" · "Usa versión de esquema y manejo de almacenamiento corrupto; ofrece restaurar datos de demostración con confirmación. No accedas a localStorage durante SSR." · "Usa IDs estables, dinero en centavos enteros". App shell: "Sidebar colapsable y responsive … Command Palette con Ctrl/Cmd+K … En móvil utiliza un Sheet de navegación".
- **S2 Availability rules (§7).** "Impide superposición para el mismo profesional o recurso, incluso al mover/redimensionar; excluye la cita editada al comprobarse a sí misma. Las canceladas no bloquean disponibilidad. Usa intervalos semiabiertos [inicio, fin) y considera los buffers. Las citas a domicilio bloquean tiempo de traslado pero no cabina. Revalida al guardar y revierte movimientos inválidos con un mensaje comprensible."
- **S3 Agenda (§7, P0).** "Ruta `/agenda`. Vista semanal predeterminada; vistas diaria, mensual, lista, por profesional y por cabina/recurso." · "Permite seleccionar un espacio libre, crear, editar, duplicar, confirmar, cancelar, reprogramar, arrastrar, redimensionar, cambiar profesional/recurso, bloquear horarios y registrar descansos o días no laborables. Ofrece alternativa mediante formulario para acciones drag-and-drop."
- **S4 Appointment form & detail (§8).** "Autocompleta duración y precio desde el tratamiento … no permitas saldo negativo ni pagos superiores al total" · domicilio address fields, no cabin.
- **S5 Public booking (§12).** "Crear una reserva desde el portal, seleccionar solo horarios válidos, elegir modalidad y obtener folio; verla inmediatamente en agenda del mismo navegador." · "No crees citas duplicadas al hacer doble clic o recargar la confirmación."
- **S6 Admin reservations (§13).** "pestañas pendientes, confirmadas, completadas, canceladas y todas; filtros por fecha y origen … Es una vista de Appointment, no una entidad duplicada."
- **S7 Catalog & CRM (§9–§11).** Treatments (catalog verified against elixirdemiin.com on 2026-12-03: 12 names and prices CONFIRMED; durations/buffers are demo), clients list + profile tabs, professionals with weekly schedule, resources.
- **S8 Acceptance (§26).** "Rechazar conflictos de profesional, recurso, descanso, preparación y traslado; permitir citas contiguas si no hay buffers." · "Mantener datos al recargar y restaurar semilla con confirmación." · "Pruebas de reglas de disponibilidad, importes, pagos duplicados".
- Out of scope this run (phases 3–4, documented as pending): ventas, caja, inventario, fidelización, promociones, reportes, full configuración.

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T0 | S1 | inline | done | `9349e68` preset baseline, `02c38a9` shadcn components + deps |
| T1 | S1, S2, S8 | inline | done | `bb492e0`; RED observed for availability/pricing/payments/status (modules missing), GREEN 28/28; ops tests written after impl |
| T2 | S1 | inline | done | `47617e3` theme tokens, providers, shell, Ctrl+K, pending pages; `57cfae1` prerender fixes |
| T3 | S3, S4, S6 | inline | done | `5c29222` agenda views, drag/resize, editor, detail, blocks, reservaciones |
| T4 | S5 | delegated (parallel: disjoint surface) | done | `142c0e6` booking wizard + confirmation |
| T5 | S7 | delegated (parallel: disjoint surface) | done | `b3d3a66` dashboard, clientes, tratamientos, profesionales, recursos, configuración |
| T6 | S8 | inline | done (browser check pending) | tsc 0 errors; eslint app code 0; vitest 39/39; `pnpm build` OK (21 routes); README |

## Log

- **L1 (2026-12-03, user request verbatim):** "Lee completamente el archivo `elixir-studio-prompt.md` y utilízalo como especificación principal del proyecto. Inspecciona el repositorio actual, conserva el preset de shadcn instalado y comienza la implementación siguiendo las fases y criterios de aceptación definidos. Prioriza la agenda interactiva y el flujo completo de reservaciones. Implementa funcionalidades reales con datos simulados, no únicamente interfaces estáticas. Por el momento, desarrolla exclusivamente el frontend. No implementes ningún backend."
- **L2 (2026-12-03, user):** "Ya tienes varios skills y mcp como el de shadcn instalados usa lo que sea necesario para realizar las tareas, continua"
- L3: The installed preset is `base-maia` (Base UI primitives, `render` prop), not Radix as §2 states; kept as installed. No `src/` dir: root-level `app/`, `components/`, `features/`, `lib/`, `mocks/` follow the existing `@/*` alias.
- L4: Calendar is custom-built (no FullCalendar): resource/professional views are premium in FullCalendar; custom grid avoids licensing.
- L5: Times are interpreted in the browser's local time zone; the business time zone is stored in settings but not applied yet (documented limitation).
- L6 (2026-12-03): Verification. `pnpm exec tsc --noEmit` clean; `pnpm exec eslint hooks app components features lib mocks stores types` clean (`pnpm lint` also reports 17 warnings in untracked user tooling `.agents/`); `pnpm test` 39/39; `pnpm build` success. Browser smoke test not possible: the connected Chrome cannot reach the local dev server. Routes return 200 via curl on the user's dev server (:3000).
- L7: RDD assess (base c513df3, committed-only, untracked excluded) = high (`hot_path` lib/domain/payments.ts), review due; preflight STATUS requires an intended-untracked selection for user tooling dirs and the candidate is ~19.7k lines incl. lockfile/generated UI. Pending user decision. Next: phase 3 (ventas, caja, inventario).

