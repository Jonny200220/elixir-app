"use client"

import { useMemo } from "react"
import { addDays, startOfDay } from "date-fns"
import { es } from "react-day-picker/locale"
import { CalendarX2Icon, HomeIcon, SparklesIcon, UserRoundIcon, UsersRoundIcon } from "lucide-react"
import type { AppointmentModality, BusinessSettings, ID, Service, ServiceCategory } from "@/types/domain"
import { usePublicSlots } from "../public-queries"
import { MODALITY_LABEL } from "@/lib/domain/appointment-status"
import { formatDate, formatMoney, formatTime, fromDateTimeInputs, toDateInput } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Calendar } from "@/components/ui/calendar"
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel, FieldTitle } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Textarea } from "@/components/ui/textarea"
import { EmptyState } from "@/components/shared/empty-state"
import type { AddressDraft, BookableProfessional, ContactDraft, SelectedSlot, ServiceSelection } from "../booking-state"
import type { FieldErrors } from "../booking-schemas"

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

function ChoiceCard({
  id,
  value,
  title,
  description,
  aside,
}: {
  id: string
  value: string
  title: React.ReactNode
  description?: React.ReactNode
  aside?: React.ReactNode
}) {
  return (
    <FieldLabel htmlFor={id} className="w-full">
      <Field orientation="horizontal">
        <FieldContent>
          <FieldTitle>{title}</FieldTitle>
          {description ? <FieldDescription>{description}</FieldDescription> : null}
        </FieldContent>
        {aside ? <span className="shrink-0 text-sm font-medium text-foreground tabular-nums">{aside}</span> : null}
        <RadioGroupItem value={value} id={id} />
      </Field>
    </FieldLabel>
  )
}

function TextField({
  id,
  label,
  value,
  onChange,
  error,
  optional,
  ...props
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  optional?: boolean
} & Omit<React.ComponentProps<"input">, "value" | "onChange" | "id">) {
  return (
    <Field data-invalid={!!error || undefined}>
      <FieldLabel htmlFor={id}>
        {label}
        {optional ? <span className="font-normal text-muted-foreground">(opcional)</span> : null}
      </FieldLabel>
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error || undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...props}
      />
      {error ? <FieldError id={`${id}-error`}>{error}</FieldError> : null}
    </Field>
  )
}

export function StepError({ message }: { message?: string }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
      {message}
    </p>
  )
}

const durationLabel = (min: number) => `${min} min`

// ---------------------------------------------------------------------------
// 1. Ritual
// ---------------------------------------------------------------------------

export function ServiceStep({
  services,
  categories,
  serviceId,
  variantId,
  additionalServices,
  onService,
  onVariant,
  error,
}: {
  services: Service[]
  categories: ServiceCategory[]
  serviceId: ID | null
  variantId: ID | null
  additionalServices: ServiceSelection[]
  onService: (id: ID) => void
  onVariant: (serviceId: ID, variantId: ID) => void
  error?: string
}) {
  const selections = serviceId ? [{ serviceId, variantId }, ...additionalServices] : []
  const groups = useMemo(() => {
    const order = ["facial", "body"]
    return [...categories]
      .sort((a, b) => order.indexOf(a.slug) - order.indexOf(b.slug))
      .map((c) => ({ category: c, items: services.filter((s) => s.categoryId === c.id) }))
      .filter((g) => g.items.length > 0)
  }, [categories, services])

  if (services.length === 0) {
    return <EmptyState icon={SparklesIcon} title="No hay rituales disponibles en línea" description="Por ahora no hay tratamientos publicados para reservar." />
  }

  return (
    <div className="flex flex-col gap-8">
      <div role="group" aria-label="Rituales" className="flex flex-col gap-8">
        {groups.map(({ category, items }) => (
          <section key={category.id} aria-labelledby={`cat-${category.id}`} className="flex flex-col gap-3">
            <h3 id={`cat-${category.id}`} className="font-heading text-lg text-foreground">
              {category.slug === "facial" ? "Faciales" : category.slug === "body" ? "Corporales" : category.name}
            </h3>
            <div className="grid gap-3">
              {items.map((s) => (
                <button key={s.id} type="button" aria-pressed={selections.some((x) => x.serviceId === s.id)} onClick={() => onService(s.id)}
                  className={cn("flex w-full items-center justify-between gap-4 rounded-xl border p-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50", selections.some((x) => x.serviceId === s.id) ? "border-primary bg-primary/5" : "border-border hover:bg-muted")}>
                  <span className="flex flex-col gap-1"><span className="font-medium">{s.name}</span><span className="text-sm text-muted-foreground">{[s.description, durationLabel(s.durationMin)].filter(Boolean).join(" · ")}</span></span>
                  <span className="shrink-0 text-sm font-medium tabular-nums">{formatMoney(s.priceCents)}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>

      {selections.map((selection) => services.find((s) => s.id === selection.serviceId)).filter((s): s is Service => Boolean(s && s.variants.length > 0)).map((selected) => (
        <section key={selected.id} aria-labelledby={`variant-title-${selected.id}`} className="flex flex-col gap-3">
          <div>
            <h3 id={`variant-title-${selected.id}`} className="font-heading text-lg text-foreground">
              Elige la variante de {selected.name}
            </h3>
            <p className="text-sm text-muted-foreground">Cada variante tiene un enfoque distinto.</p>
          </div>
          <RadioGroup value={selections.find((s) => s.serviceId === selected.id)?.variantId ?? ""} onValueChange={(v) => onVariant(selected.id, String(v))} aria-label={`Variante de ${selected.name}`} className="grid gap-3 sm:grid-cols-2">
            {selected.variants.map((v) => (
              <ChoiceCard
                key={v.id}
                id={`var-${v.id}`}
                value={v.id}
                title={v.name}
                description={`${durationLabel(selected.durationMin + v.durationDeltaMin)}`}
                aside={formatMoney(selected.priceCents + v.priceDeltaCents)}
              />
            ))}
          </RadioGroup>
        </section>
      ))}
      <StepError message={error} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// 2. Modalidad
// ---------------------------------------------------------------------------

export function ModalityStep({
  modalities,
  modality,
  onModality,
  address,
  onAddress,
  settings,
  errors,
  error,
}: {
  modalities: AppointmentModality[]
  modality: AppointmentModality | null
  onModality: (m: AppointmentModality) => void
  address: AddressDraft
  onAddress: (patch: Partial<AddressDraft>) => void
  settings: BusinessSettings
  errors: FieldErrors
  error?: string
}) {
  if (modalities.length === 0) {
    return (
      <EmptyState
        icon={CalendarX2Icon}
        title="Este ritual no tiene modalidades disponibles"
        description="Por ahora no es posible reservarlo en línea. Elige otro ritual."
      />
    )
  }
  return (
    <div className="flex flex-col gap-8">
      <RadioGroup value={modality ?? ""} onValueChange={(v) => onModality(v as AppointmentModality)} aria-label="Modalidad" className="grid gap-3 sm:grid-cols-2">
        {modalities.map((m) => (
          <ChoiceCard
            key={m}
            id={`mod-${m}`}
            value={m}
            title={MODALITY_LABEL[m]}
            description={
              m === "home"
                ? `Vamos a tu domicilio. Cargo de traslado: ${formatMoney(settings.defaultTravelFeeCents)}.`
                : "Te recibimos en el estudio."
            }
          />
        ))}
      </RadioGroup>

      {modality === "home" ? (
        <fieldset className="flex flex-col gap-4">
          <legend className="mb-1 flex items-center gap-2 font-heading text-lg text-foreground">
            <HomeIcon className="size-4 text-muted-foreground" aria-hidden />
            Dirección del servicio
          </legend>
          <TextField id="addr-street" label="Calle" autoComplete="address-line1" value={address.street} onChange={(street) => onAddress({ street })} error={errors.street} />
          <div className="grid grid-cols-2 gap-4">
            <TextField id="addr-ext" label="Número exterior" value={address.exteriorNumber} onChange={(exteriorNumber) => onAddress({ exteriorNumber })} error={errors.exteriorNumber} />
            <TextField id="addr-int" label="Número interior" optional value={address.interiorNumber} onChange={(interiorNumber) => onAddress({ interiorNumber })} />
          </div>
          <TextField id="addr-col" label="Colonia" value={address.neighborhood} onChange={(neighborhood) => onAddress({ neighborhood })} error={errors.neighborhood} />
          <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
            <TextField id="addr-mun" label="Municipio" autoComplete="address-level2" value={address.municipality} onChange={(municipality) => onAddress({ municipality })} error={errors.municipality} />
            <TextField
              id="addr-cp"
              label="Código postal"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={5}
              value={address.postalCode}
              onChange={(postalCode) => onAddress({ postalCode: postalCode.replace(/\D/g, "") })}
              error={errors.postalCode}
            />
          </div>
          <p className="text-sm text-muted-foreground">
            El cargo de traslado de {formatMoney(settings.defaultTravelFeeCents)} se suma al total y consideramos {settings.defaultTravelMinutes} min de trayecto en la agenda.
          </p>
        </fieldset>
      ) : null}
      <StepError message={error} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// 3. Profesional
// ---------------------------------------------------------------------------

export function ProfessionalStep({
  professionals,
  professionalId,
  onProfessional,
}: {
  professionals: BookableProfessional[]
  professionalId: ID | "any"
  onProfessional: (id: ID | "any") => void
}) {
  return (
    <RadioGroup value={professionalId} onValueChange={(v) => onProfessional(String(v))} aria-label="Profesional" className="grid gap-3">
      <ChoiceCard
        id="pro-any"
        value="any"
        title={
          <span className="flex items-center gap-2">
            <UsersRoundIcon className="size-4 text-muted-foreground" aria-hidden />
            Cualquiera disponible
          </span>
        }
        description="Te mostramos todos los horarios libres y asignamos a quien esté disponible."
      />
      {professionals.map((p) => (
        <ChoiceCard
          key={p.id}
          id={`pro-${p.id}`}
          value={p.id}
          title={
            <span className="flex items-center gap-2">
              <UserRoundIcon className="size-4 text-muted-foreground" aria-hidden />
              {p.name}
            </span>
          }
          description={p.specialties.length ? p.specialties.join(" · ") : undefined}
        />
      ))}
    </RadioGroup>
  )
}

// ---------------------------------------------------------------------------
// 4. Fecha y hora
// ---------------------------------------------------------------------------

export function DateTimeStep({
  settings,
  serviceId,
  variantId,
  additionalServices,
  modality,
  professionalId,
  date,
  slot,
  onDate,
  onSlot,
  professionals,
  error,
}: {
  settings: BusinessSettings
  serviceId: ID
  variantId: ID | null
  additionalServices: ServiceSelection[]
  modality: AppointmentModality
  professionalId: ID | "any"
  date: string | null
  slot: SelectedSlot | null
  onDate: (date: string) => void
  onSlot: (slot: SelectedSlot | null) => void
  professionals: BookableProfessional[]
  error?: string
}) {
  const today = useMemo(() => startOfDay(new Date()), [])
  const lastDay = useMemo(() => addDays(today, Math.max(0, settings.bookingHorizonDays)), [today, settings.bookingHorizonDays])
  const selectedDate = useMemo(() => (date ? fromDateTimeInputs(date, "00:00") : undefined), [date])

  const slotQuery = usePublicSlots(date ? { serviceId, variantId, additionalServices, modality, professionalId, date } : null)
  const slots = useMemo(
    () => (slotQuery.data ?? []).map((s) => ({ start: new Date(s.start), professionalId: s.professionalId })),
    [slotQuery.data],
  )

  const proName = (id: ID) => professionals.find((p) => p.id === id)?.name ?? ""

  return (
    <div className="flex flex-col gap-6 md:flex-row md:items-start">
      <div className="self-center rounded-2xl border border-border md:self-start">
        <Calendar
          mode="single"
          locale={es}
          selected={selectedDate}
          onSelect={(d) => d && onDate(toDateInput(d))}
          disabled={[{ before: today }, { after: lastDay }]}
          startMonth={today}
          endMonth={lastDay}
          defaultMonth={selectedDate ?? today}
          className="rounded-2xl"
        />
      </div>

      <section aria-labelledby="slots-title" className="flex min-w-0 flex-1 flex-col gap-3">
        <h3 id="slots-title" className="font-heading text-lg text-foreground">
          {selectedDate ? <span className="first-letter:uppercase">{formatDate(selectedDate, "EEEE d 'de' MMMM")}</span> : "Elige un día"}
        </h3>
        {!selectedDate ? (
          <p className="text-sm text-muted-foreground">
            Puedes reservar desde hoy y hasta {settings.bookingHorizonDays} días después.
          </p>
        ) : slotQuery.isPending ? (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" aria-busy="true" aria-label="Buscando horarios disponibles">
            {Array.from({ length: 8 }, (_, i) => (
              <span key={i} className="h-10 animate-pulse rounded-full bg-muted" />
            ))}
          </div>
        ) : slotQuery.error ? (
          <p role="alert" className="text-sm text-destructive">
            No pudimos consultar los horarios. Revisa tu conexión y vuelve a elegir el día.
          </p>
        ) : slots.length === 0 ? (
          <EmptyState
            icon={CalendarX2Icon}
            title="Sin horarios disponibles"
            description="No hay espacios libres para este ritual en el día elegido. Prueba con otra fecha."
          />
        ) : (
          <div role="group" aria-label="Horarios disponibles" className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {slots.map((s) => {
              const iso = s.start.toISOString()
              const active = slot?.start === iso
              return (
                <button
                  key={iso}
                  type="button"
                  aria-pressed={active}
                  aria-label={professionalId === "any" ? `${formatTime(s.start)}, con ${proName(s.professionalId)}` : formatTime(s.start)}
                  onClick={() => onSlot(active ? null : { start: iso, professionalId: s.professionalId })}
                  className={cn(
                    "h-10 rounded-full border border-border text-sm font-medium tabular-nums transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
                    active ? "border-primary bg-primary text-primary-foreground" : "bg-background text-foreground hover:bg-muted",
                  )}
                >
                  {formatTime(s.start)}
                </button>
              )
            })}
          </div>
        )}
        {slot && professionalId === "any" ? (
          <p className="text-sm text-muted-foreground">Te atenderá {proName(slot.professionalId)}.</p>
        ) : null}
        <StepError message={error} />
      </section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 5. Tus datos
// ---------------------------------------------------------------------------

export function ContactStep({
  contact,
  onContact,
  errors,
}: {
  contact: ContactDraft
  onContact: (patch: Partial<ContactDraft>) => void
  errors: FieldErrors
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField id="c-first" label="Nombre" autoComplete="given-name" value={contact.firstName} onChange={(firstName) => onContact({ firstName })} error={errors.firstName} />
        <TextField id="c-last" label="Apellido" autoComplete="family-name" value={contact.lastName} onChange={(lastName) => onContact({ lastName })} error={errors.lastName} />
      </div>
      <TextField id="c-phone" label="Teléfono" type="tel" inputMode="tel" autoComplete="tel" placeholder="10 dígitos" value={contact.phone} onChange={(phone) => onContact({ phone })} error={errors.phone} />
      <TextField id="c-email" label="Correo electrónico" optional type="email" autoComplete="email" value={contact.email} onChange={(email) => onContact({ email })} error={errors.email} />
      <Field data-invalid={!!errors.comments || undefined}>
        <FieldLabel htmlFor="c-comments">
          Comentarios <span className="font-normal text-muted-foreground">(opcional)</span>
        </FieldLabel>
        <Textarea
          id="c-comments"
          rows={3}
          value={contact.comments}
          onChange={(e) => onContact({ comments: e.target.value })}
          placeholder="Alergias, sensibilidades o algo que debamos saber."
          aria-invalid={!!errors.comments || undefined}
        />
        {errors.comments ? <FieldError>{errors.comments}</FieldError> : null}
      </Field>
    </div>
  )
}
