"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useForm, useStore } from "@tanstack/react-form"
import { addDays } from "date-fns"
import { AlertTriangle, Check, ChevronsUpDown, Home, UserPlus } from "lucide-react"
import type { Appointment, AppointmentStatus, Client, Service } from "@/types/domain"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { SimpleSelect } from "@/components/shared/simple-select"
import { checkAvailability, pickResource, serviceTiming } from "@/lib/domain/availability"
import { MODALITY_LABEL, nextStatuses, SOURCE_LABEL, STATUS_LABEL } from "@/lib/domain/appointment-status"
import { computePricing, PricingError } from "@/lib/domain/pricing"
import { formatMoney, fromDateTimeInputs, fullName, pesosToCents, toDateInput, toTimeInput } from "@/lib/format"
import { errorMessage, useAvailabilitySnapshot, useClients, useDemoMutation } from "@/lib/queries"
import { cn } from "@/lib/utils"
import { api, type AppointmentInput } from "@/mocks/repositories"
import { useUIStore, type AppointmentDefaults } from "@/stores/ui-store"
import { appointmentFormSchema, SOURCES, type AppointmentFormValues } from "../schema"

type Snapshot = NonNullable<ReturnType<typeof useAvailabilitySnapshot>["data"]>

const pesos = (cents: number) => (cents / 100).toFixed(2).replace(/\.00$/, "")

function defaultsFor(snapshot: Snapshot, defaults: AppointmentDefaults, editing: Appointment | null): AppointmentFormValues {
  const source = editing ?? (defaults.duplicateOf ? snapshot.appointments.find((a) => a.id === defaults.duplicateOf) ?? null : null)
  const settings = snapshot.settings
  const firstService = snapshot.services.find((s) => s.active)
  const service = (source && snapshot.services.find((s) => s.id === source.serviceId)) || firstService
  const proId =
    source?.professionalId ??
    defaults.professionalId ??
    snapshot.professionals.find((p) => p.active && service && p.serviceIds.includes(service.id))?.id ??
    ""
  let start: Date
  if (editing) start = new Date(editing.start)
  else if (defaults.start) start = new Date(defaults.start)
  else if (source) start = addDays(new Date(source.start), 7)
  else {
    start = new Date()
    start.setMinutes(Math.ceil(start.getMinutes() / 30) * 30, 0, 0)
  }
  const duration = source
    ? Math.round((new Date(source.end).getTime() - new Date(source.start).getTime()) / 60_000)
    : service
      ? serviceTiming(service, null).durationMin
      : 60
  const address = source?.address
  return {
    clientMode: source || defaults.clientId ? "existing" : "existing",
    clientId: source?.clientId ?? defaults.clientId ?? "",
    firstName: "",
    lastName: "",
    phone: "",
    email: "",
    serviceId: service?.id ?? "",
    variantId: source?.variantId ?? "",
    professionalId: proId,
    resourceId: editing ? (editing.resourceId ?? "auto") : defaults.resourceId ? defaults.resourceId : "auto",
    modality: source?.modality ?? (defaults.resourceId === null ? "home" : "studio"),
    date: toDateInput(start),
    time: toTimeInput(start),
    durationMin: duration,
    street: address?.street ?? "",
    exteriorNumber: address?.exteriorNumber ?? "",
    interiorNumber: address?.interiorNumber ?? "",
    neighborhood: address?.neighborhood ?? "",
    municipality: address?.municipality ?? "",
    postalCode: address?.postalCode ?? "",
    references: address?.references ?? "",
    mapUrl: address?.mapUrl ?? "",
    travelMin: source?.travelMin || settings.defaultTravelMinutes,
    travelFee: pesos(source?.pricing.travelFeeCents || settings.defaultTravelFeeCents),
    price: pesos(source?.pricing.basePriceCents ?? service?.priceCents ?? 0),
    discount: pesos(source?.pricing.discountCents ?? 0),
    deposit: pesos(editing?.pricing.depositCents ?? 0),
    status: editing?.status ?? "confirmed",
    source: source?.source ?? "manual",
    notes: editing?.notes ?? "",
    remWhatsapp: source?.reminders.whatsapp ?? true,
    remEmail: source?.reminders.email ?? false,
    remHours: source?.reminders.hoursBefore ?? 24,
  }
}

function toInput(v: AppointmentFormValues): AppointmentInput {
  return {
    client:
      v.clientMode === "existing"
        ? { mode: "existing", clientId: v.clientId }
        : { mode: "new", firstName: v.firstName, lastName: v.lastName, phone: v.phone, email: v.email || undefined },
    serviceId: v.serviceId,
    variantId: v.variantId || null,
    professionalId: v.professionalId,
    resourceId: v.modality === "home" ? null : v.resourceId === "auto" ? "auto" : v.resourceId || null,
    modality: v.modality,
    address:
      v.modality === "home"
        ? {
            street: v.street,
            exteriorNumber: v.exteriorNumber,
            interiorNumber: v.interiorNumber || undefined,
            neighborhood: v.neighborhood,
            municipality: v.municipality,
            postalCode: v.postalCode,
            references: v.references || undefined,
            mapUrl: v.mapUrl || undefined,
          }
        : null,
    travelMin: v.modality === "home" ? v.travelMin : 0,
    start: fromDateTimeInputs(v.date, v.time).toISOString(),
    durationMin: v.durationMin,
    status: v.status,
    source: v.source,
    basePriceCents: pesosToCents(v.price || "0"),
    discountCents: pesosToCents(v.discount || "0"),
    travelFeeCents: v.modality === "home" ? pesosToCents(v.travelFee || "0") : 0,
    depositCents: pesosToCents(v.deposit || "0"),
    notes: v.notes,
    reminders: { whatsapp: v.remWhatsapp, email: v.remEmail, hoursBefore: v.remHours },
  }
}

function FieldMessage({ errors }: { errors: unknown[] }) {
  const first = errors.find(Boolean) as { message?: string } | string | undefined
  if (!first) return null
  return <p className="text-xs text-destructive">{typeof first === "string" ? first : first.message}</p>
}

function ClientPicker({ clients, value, onChange, invalid }: { clients: Client[]; value: string; onChange: (id: string) => void; invalid: boolean }) {
  const [open, setOpen] = useState(false)
  const selected = clients.find((c) => c.id === value)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            id="clientId"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-invalid={invalid || undefined}
            className="w-full justify-between font-normal"
          />
        }
      >
        {selected ? `${fullName(selected)} · ${selected.phone}` : <span className="text-muted-foreground">Buscar cliente…</span>}
        <ChevronsUpDown className="opacity-50" />
      </PopoverTrigger>
      <PopoverContent className="w-(--anchor-width) p-0" align="start">
        <Command>
          <CommandInput placeholder="Nombre o teléfono…" />
          <CommandList>
            <CommandEmpty>Sin coincidencias.</CommandEmpty>
            <CommandGroup>
              {clients.map((c) => (
                <CommandItem
                  key={c.id}
                  value={`${fullName(c)} ${c.phone}`}
                  onSelect={() => {
                    onChange(c.id)
                    setOpen(false)
                  }}
                >
                  <Check className={cn(c.id === value ? "opacity-100" : "opacity-0")} />
                  {fullName(c)}
                  <span className="ml-auto text-xs text-muted-foreground">{c.phone}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

function EditorForm({ snapshot, clients, defaults, editing, onDone }: { snapshot: Snapshot; clients: Client[]; defaults: AppointmentDefaults; editing: Appointment | null; onDone: () => void }) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const openDetail = useUIStore((s) => s.openDetail)
  const save = useDemoMutation((input: AppointmentInput) => (editing ? api.appointments.update(editing.id, input) : api.appointments.create(input)), {
    silentError: true,
    success: (a) => (editing ? `Cita ${a.folio} actualizada.` : `Cita ${a.folio} creada.`),
    onSuccess: (a) => {
      onDone()
      openDetail(a.id)
    },
    onError: (e) => setSubmitError(errorMessage(e)),
  })

  const form = useForm({
    defaultValues: defaultsFor(snapshot, defaults, editing),
    validators: { onSubmit: appointmentFormSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null)
      await save.mutateAsync(toInput(value)).catch(() => undefined)
    },
  })
  const values = useStore(form.store, (s) => s.values)

  const service: Service | undefined = snapshot.services.find((s) => s.id === values.serviceId)
  const eligiblePros = snapshot.professionals.filter((p) => p.active && service && p.serviceIds.includes(service.id) && service.professionalIds.includes(p.id))
  const eligibleResources = snapshot.resources.filter((r) => service?.resourceIds.includes(r.id))
  const variantDelta = service?.variants.find((v) => v.id === values.variantId)?.priceDeltaCents ?? 0

  const pricing = useMemo(() => {
    try {
      return {
        ok: true as const,
        result: computePricing({
          basePriceCents: pesosToCents(values.price || "0"),
          variantDeltaCents: variantDelta,
          discountCents: pesosToCents(values.discount || "0"),
          travelFeeCents: values.modality === "home" ? pesosToCents(values.travelFee || "0") : 0,
          depositCents: pesosToCents(values.deposit || "0"),
        }),
      }
    } catch (e) {
      return { ok: false as const, message: e instanceof PricingError ? e.message : "Importes no válidos" }
    }
  }, [values.price, values.discount, values.travelFee, values.deposit, values.modality, variantDelta])

  const availability = useMemo(() => {
    if (!service || !values.professionalId || !/^\d{4}-\d{2}-\d{2}$/.test(values.date) || !/^\d{2}:\d{2}$/.test(values.time)) return null
    const start = fromDateTimeInputs(values.date, values.time)
    const base = {
      appointmentId: editing?.id ?? null,
      professionalId: values.professionalId,
      serviceId: service.id,
      modality: values.modality,
      start,
      durationMin: values.durationMin,
      prepMin: service.prepMin,
      cleanupMin: service.cleanupMin,
      travelMin: values.modality === "home" ? values.travelMin : 0,
    }
    let resourceId: string | null
    if (values.modality === "home") resourceId = null
    else if (values.resourceId === "auto" || !values.resourceId) {
      const picked = pickResource(snapshot, base)
      if (picked === undefined) {
        return { conflicts: [{ code: "resource_busy", message: "No hay cabina o recurso compatible libre en ese horario." }], resourceId: null }
      }
      resourceId = picked
    } else resourceId = values.resourceId
    return { conflicts: checkAvailability(snapshot, { ...base, resourceId }), resourceId }
  }, [snapshot, service, values.professionalId, values.date, values.time, values.durationMin, values.modality, values.resourceId, values.travelMin, editing?.id])

  const statusOptions: AppointmentStatus[] = editing ? [editing.status, ...nextStatuses(editing.status).filter((s) => s !== "cancelled" && s !== "no_show")] : ["pending", "confirmed"]
  const conflicts = values.status === "cancelled" ? [] : (availability?.conflicts ?? [])
  const blocked = conflicts.length > 0 || !pricing.ok
  const autoResourceName = availability?.resourceId ? snapshot.resources.find((r) => r.id === availability.resourceId)?.name : null
  const end = /^\d{2}:\d{2}$/.test(values.time) && /^\d{4}-\d{2}-\d{2}$/.test(values.date) ? new Date(fromDateTimeInputs(values.date, values.time).getTime() + values.durationMin * 60_000) : null

  const onServiceChange = (serviceId: string) => {
    const next = snapshot.services.find((s) => s.id === serviceId)
    if (!next) return
    form.setFieldValue("serviceId", serviceId)
    form.setFieldValue("variantId", "")
    form.setFieldValue("durationMin", serviceTiming(next, null).durationMin)
    form.setFieldValue("price", pesos(next.priceCents))
    form.setFieldValue("resourceId", "auto")
    if (!next.modalities.includes(values.modality)) form.setFieldValue("modality", next.modalities[0])
    if (!next.professionalIds.includes(values.professionalId)) {
      const pro = snapshot.professionals.find((p) => p.active && p.serviceIds.includes(next.id) && next.professionalIds.includes(p.id))
      form.setFieldValue("professionalId", pro?.id ?? "")
    }
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        e.stopPropagation()
        void form.handleSubmit()
      }}
      className="flex flex-col gap-5"
    >
      {/* Client */}
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 font-heading text-lg font-semibold">Cliente</legend>
        <form.Field name="clientMode">
          {(field) => (
            <ToggleGroup
              value={[field.state.value]}
              onValueChange={(v) => v[0] && field.handleChange(v[0] as "existing" | "new")}
              variant="outline"
              size="sm"
              aria-label="Tipo de cliente"
              disabled={!!editing}
            >
              <ToggleGroupItem value="existing">Cliente existente</ToggleGroupItem>
              <ToggleGroupItem value="new">
                <UserPlus /> Cliente nuevo
              </ToggleGroupItem>
            </ToggleGroup>
          )}
        </form.Field>
        {values.clientMode === "existing" ? (
          <form.Field name="clientId">
            {(field) => (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="clientId">Cliente</Label>
                <ClientPicker clients={clients} value={field.state.value} onChange={field.handleChange} invalid={field.state.meta.errors.length > 0} />
                <FieldMessage errors={field.state.meta.errors} />
                {field.state.value ? (
                  <Link href={`/clientes/${field.state.value}`} className="text-xs text-primary underline-offset-4 hover:underline" onClick={onDone}>
                    Ver perfil del cliente
                  </Link>
                ) : null}
              </div>
            )}
          </form.Field>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["firstName", "Nombre", "text", "given-name"],
                ["lastName", "Apellidos", "text", "family-name"],
                ["phone", "Teléfono", "tel", "tel"],
                ["email", "Correo (opcional)", "email", "email"],
              ] as const
            ).map(([name, label, type, autoComplete]) => (
              <form.Field key={name} name={name}>
                {(field) => (
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={name}>{label}</Label>
                    <Input
                      id={name}
                      type={type}
                      autoComplete={autoComplete}
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                      onBlur={field.handleBlur}
                      aria-invalid={field.state.meta.errors.length > 0 || undefined}
                    />
                    <FieldMessage errors={field.state.meta.errors} />
                  </div>
                )}
              </form.Field>
            ))}
          </div>
        )}
      </fieldset>

      {/* Service */}
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-1 font-heading text-lg font-semibold">Tratamiento</legend>
        <form.Field name="serviceId">
          {(field) => (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="serviceId">Tratamiento</Label>
              <SimpleSelect
                id="serviceId"
                value={field.state.value}
                onValueChange={onServiceChange}
                invalid={field.state.meta.errors.length > 0}
                options={snapshot.services
                  .filter((s) => s.active || s.id === field.state.value)
                  .map((s) => ({ value: s.id, label: `${s.name} · ${formatMoney(s.priceCents)}` }))}
              />
              <FieldMessage errors={field.state.meta.errors} />
            </div>
          )}
        </form.Field>
        <form.Field name="variantId">
          {(field) => (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="variantId">Variante</Label>
              <SimpleSelect
                id="variantId"
                value={field.state.value || "none"}
                onValueChange={(v) => field.handleChange(v === "none" ? "" : v)}
                disabled={!service?.variants.length}
                options={[{ value: "none", label: service?.variants.length ? "Sin variante" : "No aplica" }, ...(service?.variants ?? []).map((v) => ({ value: v.id, label: v.name }))]}
              />
            </div>
          )}
        </form.Field>
        <form.Field name="professionalId">
          {(field) => (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="professionalId">Profesional</Label>
              <SimpleSelect
                id="professionalId"
                value={field.state.value}
                onValueChange={field.handleChange}
                invalid={field.state.meta.errors.length > 0}
                options={eligiblePros.map((p) => ({ value: p.id, label: p.name }))}
                placeholder={eligiblePros.length ? "Selecciona…" : "Ninguna profesional autorizada"}
              />
              <FieldMessage errors={field.state.meta.errors} />
            </div>
          )}
        </form.Field>
        <form.Field name="modality">
          {(field) => (
            <div className="flex flex-col gap-1.5">
              <Label id="modality-label">Modalidad</Label>
              <ToggleGroup
                aria-labelledby="modality-label"
                value={[field.state.value]}
                onValueChange={(v) => v[0] && field.handleChange(v[0] as "studio" | "home")}
                variant="outline"
                size="sm"
              >
                {(["studio", "home"] as const).map((m) => (
                  <ToggleGroupItem key={m} value={m} disabled={!service?.modalities.includes(m) || !snapshot.settings.modalities[m]}>
                    {m === "home" ? <Home /> : null} {MODALITY_LABEL[m]}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          )}
        </form.Field>
      </fieldset>

      {/* Schedule */}
      <fieldset className="grid gap-3 sm:grid-cols-4">
        <legend className="mb-1 font-heading text-lg font-semibold">Horario</legend>
        <form.Field name="date">
          {(field) => (
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="date">Fecha</Label>
              <Input id="date" type="date" value={field.state.value} onChange={(e) => field.handleChange(e.target.value)} aria-invalid={field.state.meta.errors.length > 0 || undefined} />
              <FieldMessage errors={field.state.meta.errors} />
            </div>
          )}
        </form.Field>
        <form.Field name="time">
          {(field) => (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="time">Inicio</Label>
              <Input id="time" type="time" step={300} value={field.state.value} onChange={(e) => field.handleChange(e.target.value)} aria-invalid={field.state.meta.errors.length > 0 || undefined} />
              <FieldMessage errors={field.state.meta.errors} />
            </div>
          )}
        </form.Field>
        <form.Field name="durationMin">
          {(field) => (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="durationMin">Duración (min)</Label>
              <Input id="durationMin" type="number" min={5} step={5} value={field.state.value} onChange={(e) => field.handleChange(Number(e.target.value))} aria-invalid={field.state.meta.errors.length > 0 || undefined} />
              <FieldMessage errors={field.state.meta.errors} />
            </div>
          )}
        </form.Field>
        <p className="text-sm text-muted-foreground sm:col-span-4">
          Termina a las <strong className="text-foreground tabular-nums">{end ? toTimeInput(end) : "—"}</strong>
          {service && (service.prepMin || service.cleanupMin) ? ` · Preparación ${service.prepMin} min, limpieza ${service.cleanupMin} min` : ""}
          {values.modality === "home" ? ` · Traslado ${values.travelMin} min antes y después` : ""}
        </p>
        {values.modality === "studio" ? (
          <form.Field name="resourceId">
            {(field) => (
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="resourceId">Cabina o recurso</Label>
                <SimpleSelect
                  id="resourceId"
                  value={field.state.value || "auto"}
                  onValueChange={field.handleChange}
                  options={[
                    { value: "auto", label: autoResourceName ? `Automática (${autoResourceName})` : "Automática" },
                    ...eligibleResources.map((r) => ({ value: r.id, label: r.name })),
                  ]}
                />
              </div>
            )}
          </form.Field>
        ) : null}
      </fieldset>

      {/* Home address */}
      {values.modality === "home" ? (
        <fieldset className="grid gap-3 sm:grid-cols-6">
          <legend className="mb-1 font-heading text-lg font-semibold">Dirección del servicio a domicilio</legend>
          {(
            [
              ["street", "Calle", "sm:col-span-3"],
              ["exteriorNumber", "Núm. ext.", "sm:col-span-1"],
              ["interiorNumber", "Núm. int.", "sm:col-span-2"],
              ["neighborhood", "Colonia", "sm:col-span-2"],
              ["municipality", "Municipio", "sm:col-span-2"],
              ["postalCode", "CP", "sm:col-span-2"],
              ["references", "Referencias", "sm:col-span-3"],
              ["mapUrl", "Enlace de ubicación (opcional)", "sm:col-span-3"],
            ] as const
          ).map(([name, label, span]) => (
            <form.Field key={name} name={name}>
              {(field) => (
                <div className={cn("flex flex-col gap-1.5", span)}>
                  <Label htmlFor={name}>{label}</Label>
                  <Input id={name} value={field.state.value} onChange={(e) => field.handleChange(e.target.value)} aria-invalid={field.state.meta.errors.length > 0 || undefined} inputMode={name === "postalCode" ? "numeric" : undefined} />
                  <FieldMessage errors={field.state.meta.errors} />
                </div>
              )}
            </form.Field>
          ))}
          <form.Field name="travelMin">
            {(field) => (
              <div className="flex flex-col gap-1.5 sm:col-span-3">
                <Label htmlFor="travelMin">Traslado estimado (min, por trayecto)</Label>
                <Input id="travelMin" type="number" min={0} step={5} value={field.state.value} onChange={(e) => field.handleChange(Number(e.target.value))} />
              </div>
            )}
          </form.Field>
          <form.Field name="travelFee">
            {(field) => (
              <div className="flex flex-col gap-1.5 sm:col-span-3">
                <Label htmlFor="travelFee">Cargo de desplazamiento (MXN)</Label>
                <Input id="travelFee" inputMode="decimal" value={field.state.value} onChange={(e) => field.handleChange(e.target.value)} aria-invalid={field.state.meta.errors.length > 0 || undefined} />
                <FieldMessage errors={field.state.meta.errors} />
              </div>
            )}
          </form.Field>
        </fieldset>
      ) : null}

      {/* Amounts */}
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="mb-1 font-heading text-lg font-semibold">Importes</legend>
        {(
          [
            ["price", "Precio (MXN)"],
            ["discount", "Descuento (MXN)"],
            ["deposit", "Anticipo solicitado (MXN)"],
          ] as const
        ).map(([name, label]) => (
          <form.Field key={name} name={name}>
            {(field) => (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={name}>{label}</Label>
                <Input id={name} inputMode="decimal" value={field.state.value} onChange={(e) => field.handleChange(e.target.value)} aria-invalid={field.state.meta.errors.length > 0 || undefined} />
                <FieldMessage errors={field.state.meta.errors} />
              </div>
            )}
          </form.Field>
        ))}
        <div className="rounded-xl border bg-muted/40 p-3 text-sm sm:col-span-3" aria-live="polite">
          {pricing.ok ? (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd className="text-right tabular-nums sm:text-left">{formatMoney(pricing.result.subtotalCents)}</dd>
              <dt className="text-muted-foreground">Traslado</dt>
              <dd className="text-right tabular-nums sm:text-left">{formatMoney(pricing.result.travelFeeCents)}</dd>
              <dt className="font-medium">Total</dt>
              <dd className="text-right font-semibold tabular-nums sm:text-left">{formatMoney(pricing.result.totalCents)}</dd>
              <dt className="text-muted-foreground">Saldo tras anticipo</dt>
              <dd className="text-right tabular-nums sm:text-left">{formatMoney(pricing.result.balanceCents)}</dd>
            </dl>
          ) : (
            <p className="text-destructive">{pricing.message}</p>
          )}
          <p className="mt-2 text-xs text-muted-foreground">El anticipo es el importe solicitado; los pagos se registran desde el detalle de la cita (simulado).</p>
        </div>
      </fieldset>

      {/* Status, source, notes, reminders */}
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-1 font-heading text-lg font-semibold">Estado y notas</legend>
        <form.Field name="status">
          {(field) => (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="status">Estado</Label>
              <SimpleSelect id="status" value={field.state.value} onValueChange={(v) => field.handleChange(v as AppointmentStatus)} options={statusOptions.map((s) => ({ value: s, label: STATUS_LABEL[s] }))} />
            </div>
          )}
        </form.Field>
        <form.Field name="source">
          {(field) => (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="source">Origen</Label>
              <SimpleSelect id="source" value={field.state.value} onValueChange={(v) => field.handleChange(v as AppointmentFormValues["source"])} options={SOURCES.map((s) => ({ value: s, label: SOURCE_LABEL[s] }))} />
            </div>
          )}
        </form.Field>
        <form.Field name="notes">
          {(field) => (
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="notes">Notas internas</Label>
              <Textarea id="notes" rows={2} value={field.state.value} onChange={(e) => field.handleChange(e.target.value)} />
            </div>
          )}
        </form.Field>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 sm:col-span-2">
          <span className="text-sm font-medium">Recordatorios (simulados)</span>
          <form.Field name="remWhatsapp">
            {(field) => (
              <div className="flex items-center gap-2">
                <Checkbox id="remWhatsapp" checked={field.state.value} onCheckedChange={(c) => field.handleChange(c)} />
                <Label htmlFor="remWhatsapp" className="font-normal">WhatsApp</Label>
              </div>
            )}
          </form.Field>
          <form.Field name="remEmail">
            {(field) => (
              <div className="flex items-center gap-2">
                <Checkbox id="remEmail" checked={field.state.value} onCheckedChange={(c) => field.handleChange(c)} />
                <Label htmlFor="remEmail" className="font-normal">Correo</Label>
              </div>
            )}
          </form.Field>
          <form.Field name="remHours">
            {(field) => (
              <div className="flex items-center gap-2">
                <Input id="remHours" type="number" min={1} max={168} className="w-20" value={field.state.value} onChange={(e) => field.handleChange(Number(e.target.value))} />
                <Label htmlFor="remHours" className="font-normal">horas antes</Label>
              </div>
            )}
          </form.Field>
        </div>
      </fieldset>

      {/* Availability */}
      <div aria-live="polite">
        {conflicts.length > 0 ? (
          <div role="alert" className="flex gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <ul className="flex flex-col gap-1">
              {conflicts.map((c, i) => (
                <li key={i}>{c.message}</li>
              ))}
            </ul>
          </div>
        ) : availability ? (
          <p className="flex items-center gap-2 rounded-xl border border-status-completed-foreground/25 bg-status-completed p-3 text-sm text-status-completed-foreground">
            <Check className="size-4" aria-hidden /> Horario disponible{autoResourceName ? ` · ${autoResourceName}` : values.modality === "home" ? " · sin cabina (domicilio)" : ""}
          </p>
        ) : null}
        {submitError ? (
          <p role="alert" className="mt-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            {submitError}
          </p>
        ) : null}
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <form.Subscribe selector={(s) => s.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" disabled={isSubmitting || save.isPending || blocked}>
              {isSubmitting || save.isPending ? "Guardando…" : editing ? "Guardar cambios" : "Crear cita"}
            </Button>
          )}
        </form.Subscribe>
      </DialogFooter>
    </form>
  )
}

export function AppointmentEditor() {
  const editor = useUIStore((s) => s.editor)
  const closeEditor = useUIStore((s) => s.closeEditor)
  const snapshot = useAvailabilitySnapshot()
  const clients = useClients()
  const open = editor !== null
  const editing = editor?.mode === "edit" ? (snapshot.data?.appointments.find((a) => a.id === editor.appointmentId) ?? null) : null
  const formKey = editor ? JSON.stringify(editor) : "closed"

  return (
    <Dialog open={open} onOpenChange={(o) => !o && closeEditor()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl">{editor?.mode === "edit" ? `Editar cita ${editing?.folio ?? ""}` : editor?.mode === "create" && editor.defaults.duplicateOf ? "Duplicar cita" : "Nueva cita"}</DialogTitle>
          <DialogDescription>Los cambios se validan contra la disponibilidad de profesionales, cabinas, descansos y bloqueos.</DialogDescription>
        </DialogHeader>
        {!snapshot.data || !clients.data || (editor?.mode === "edit" && !editing) ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : editor ? (
          <EditorForm key={formKey} snapshot={snapshot.data} clients={clients.data} defaults={editor.mode === "create" ? editor.defaults : {}} editing={editing} onDone={closeEditor} />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
