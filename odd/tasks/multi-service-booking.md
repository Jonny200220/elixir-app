# Multi-service public booking
Branch: `codex/multi-service-booking`; delivery: `single-pr` (no PR authorized); runner: `pnpm test`, `pnpm typecheck`.
Forecast: >400 authored lines; Engram mirror pending (host session is not registered).

## Specs
S1. Allow one customer to select multiple services in one public booking, sum their durations and prices, and reserve the entire combined interval without overlapping other appointments. User: "se pueda seleccionar mas de un servicio por cliente por ende al seleccionarse mas de uno tendria que hacerse la suma de los horarios, para que no choque con los demás ya que de momento solo habra un profesional."
S2. Keep studio/home selection; remove the home-address reference and map-link fields. User: "al seleccionar en estudio o a domicilio, al seleccionar a domicilio quita los campos de referencia y enlace del mapa".
S3. Hide the professional step, assign Samantha by default, and keep Camila as an inactive backup in the local demo catalog. User: "el paso 3 de 6 comentalo, por default solo seria Samantha de momento los demás eliminalos bueno solo elimina 2 deja a samantha y otra por si las dudas." Clarification: "Si" to replacing Valeria with Samantha, retaining Camila, and hiding step 3.
S4. Send booking email notifications through Resend using collected email, and retain phone for future message/WhatsApp notifications; recommend a provider based on verified documentation. User: "El telefono y correo tienen que servir para mandar notificaciones por mensaje y correo. implementa resend para el envio de las notificaciones por correo y que me recomiendas para la notificaciones por mensaje o whatsapp? verifica, ya deberias de tener acceso al cli y las skills de resend". No production send is possible until a Resend API key and verified sender are configured.

## Tasks
- [ ] T1 (S1; inline; pending): multi-service selection, aggregate availability, server validation/persistence, tests; commit pending.
- [x] T2 (S2-S3; inline; implemented): simplify address and professional steps, Samantha/demo catalog, tests; commit pending.
- [ ] T3 (S4; inline; pending): Resend transactional notification integration, configuration guidance, tests; commit pending.

## Log
L1 (2026-12-04): "En la parte de las reservas necesito modificarlo para que se pueda seleccionar mas de un servicio por cliente por ende al seleccionarse mas de uno tendria que hacerse la suma de los horarios, para que no choque con los demás ya que de momento solo habra un profesional. al seleccionar en estudio o a domicilio, al seleccionar a domicilio quita los campos de referencia y enlace del mapa, el paso 3 de 6 comentalo, por default solo seria Samantha de momento los demás eliminalos bueno solo elimina 2 deja a samantha y otra por si las dudas. El telefono y correo tienen que servir para mandar notificaciones por mensaje y correo. implementa resend para el envio de las notificaciones por correo y que me recomiendas para la notificaciones por mensaje o whatsapp? verifica, ya deberias de tener acceso al cli y las skills de resend"
L2 (2026-12-04): "Si" confirmed replacing Valeria with Samantha, retaining Camila, and hiding step 3.
L3 (2026-12-04): Local inspection found one-service appointments and no notification sender. Resend CLI and `RESEND_API_KEY` are absent; only the Resend skills are installed. Existing unrelated skill files and `skills-lock.json` changes must be preserved.
L4 (2026-12-04): Chose one feature branch and future single-PR delivery to avoid a chain decision for this coherent booking change; no PR or remote operation is authorized.
L5 (2026-12-04): T2 RED: `vitest run features/booking/booking-state.test.ts` failed because professional step remained visible. GREEN: 7 focused tests and 55 full-suite tests passed. `tsc --noEmit` failed in pre-existing generated `.next/types/validator.ts` due missing `app/page.js` and `__InvalidParamMatchingKeys`. Regenerated `supabase/seed.sql`; this insert-only seed does not update existing database rows.
