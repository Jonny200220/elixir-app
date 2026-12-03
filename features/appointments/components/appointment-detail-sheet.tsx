"use client"

import { useState } from "react"
import Link from "next/link"
import { CalendarClock, Copy, ExternalLink, Home, Pencil } from "lucide-react"
import type { Appointment, AppointmentStatus, PaymentKind, PaymentMethod } from "@/types/domain"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { DemoBadge } from "@/components/shared/empty-state"
import { SimpleSelect } from "@/components/shared/simple-select"
import { PaymentBadge, StatusBadge } from "@/components/shared/status-badge"
import { checkAvailability } from "@/lib/domain/availability"
import {
  isEditable,
  MODALITY_LABEL,
  nextStatuses,
  PAYMENT_METHOD_LABEL,
  SOURCE_LABEL,
  STATUS_ACTION,
  STATUS_LABEL,
} from "@/lib/domain/appointment-status"
import { paidAmount } from "@/lib/domain/payments"
import { formatDateTime, formatMoney, formatTime, fromDateTimeInputs, fullName, pesosToCents, toDateInput, toTimeInput } from "@/lib/format"
import { errorMessage, useAvailabilitySnapshot, useClients, useDemoMutation, usePayments } from "@/lib/queries"
import { api } from "@/mocks/repositories"
import { useUIStore } from "@/stores/ui-store"

type Snapshot = NonNullable<ReturnType<typeof useAvailabilitySnapshot>["data"]>

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-2 py-1 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  )
}

function RescheduleForm({ appointment, snapshot, onDone }: { appointment: Appointment; snapshot: Snapshot; onDone: () => void }) {
  const start = new Date(appointment.start)
  const [date, setDate] = useState(toDateInput(start))
  const [time, setTime] = useState(toTimeInput(start))
  const [duration, setDuration] = useState(Math.round((new Date(appointment.end).getTime() - start.getTime()) / 60_000))
  const [professionalId, setProfessionalId] = useState(appointment.professionalId)
  const [resourceId, setResourceId] = useState<string>(appointment.resourceId ?? "")
  const [error, setError] = useState<string | null>(null)
  const service = snapshot.services.find((s) => s.id === appointment.serviceId)
  const pros = snapshot.professionals.filter((p) => p.active && service && p.serviceIds.includes(service.id))
  const resources = snapshot.resources.filter((r) => service?.resourceIds.includes(r.id))

  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(time) && duration >= 5
  const conflicts = valid
    ? checkAvailability(snapshot, {
        appointmentId: appointment.id,
        professionalId,
        resourceId: appointment.modality === "home" ? null : resourceId || null,
        serviceId: appointment.serviceId,
        modality: appointment.modality,
        start: fromDateTimeInputs(date, time),
        durationMin: duration,
        prepMin: appointment.prepMin,
        cleanupMin: appointment.cleanupMin,
        travelMin: appointment.travelMin,
      })
    : []

  const save = useDemoMutation(
    () =>
      api.appointments.reschedule(appointment.id, {
        start: fromDateTimeInputs(date, time).toISOString(),
        durationMin: duration,
        professionalId,
        resourceId: appointment.modality === "home" ? null : resourceId || null,
      }),
    { success: "Cita reprogramada.", silentError: true, onSuccess: onDone, onError: (e) => setError(errorMessage(e)) },
  )

  return (
    <form
      className="grid gap-3 rounded-xl border bg-muted/30 p-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        save.mutate()
      }}
    >
      <p className="text-sm font-medium sm:col-span-2">Reprogramar, cambiar duración o reasignar (alternativa a arrastrar)</p>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="rs-date">Fecha</Label>
        <Input id="rs-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rs-time">Inicio</Label>
          <Input id="rs-time" type="time" step={300} value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rs-duration">Minutos</Label>
          <Input id="rs-duration" type="number" min={5} step={5} value={duration} onChange={(e) => setDuration(Number(e.target.value))} />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="rs-pro">Profesional</Label>
        <SimpleSelect id="rs-pro" value={professionalId} onValueChange={setProfessionalId} options={pros.map((p) => ({ value: p.id, label: p.name }))} />
      </div>
      {appointment.modality === "studio" ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rs-res">Cabina o recurso</Label>
          <SimpleSelect id="rs-res" value={resourceId} onValueChange={setResourceId} options={resources.map((r) => ({ value: r.id, label: r.name }))} />
        </div>
      ) : null}
      {conflicts.length > 0 ? (
        <ul role="alert" className="list-disc space-y-1 rounded-lg bg-destructive/5 p-2 pl-6 text-xs text-destructive sm:col-span-2">
          {conflicts.map((c, i) => (
            <li key={i}>{c.message}</li>
          ))}
        </ul>
      ) : null}
      {error ? (
        <p role="alert" className="text-xs text-destructive sm:col-span-2">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          Cerrar
        </Button>
        <Button type="submit" size="sm" disabled={!valid || conflicts.length > 0 || save.isPending}>
          {save.isPending ? "Guardando…" : "Guardar horario"}
        </Button>
      </div>
    </form>
  )
}

function newKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now() + Math.random())
}

function PaymentForm({ appointment, paidCents }: { appointment: Appointment; paidCents: number }) {
  const balance = appointment.pricing.totalCents - paidCents
  const [kind, setKind] = useState<PaymentKind>("payment")
  const [amount, setAmount] = useState(() => (balance > 0 ? (balance / 100).toFixed(2) : ""))
  const [method, setMethod] = useState<PaymentMethod>("cash")
  const [note, setNote] = useState("")
  // One idempotency key per attempt: double clicks reuse it and never duplicate the payment.
  const [key, setKey] = useState(newKey)
  const [error, setError] = useState<string | null>(null)
  const cents = pesosToCents(amount || "0")
  const max = kind === "payment" ? balance : paidCents

  const pay = useDemoMutation(
    () => api.payments.register({ appointmentId: appointment.id, amountCents: cents, method, kind, note, idempotencyKey: key }),
    {
      success: kind === "refund" ? "Reembolso registrado (simulado)." : "Pago registrado (simulado).",
      silentError: true,
      onSuccess: () => {
        setKey(newKey())
        setNote("")
        setAmount("")
      },
      onError: (e) => setError(errorMessage(e)),
    },
  )

  const invalid = !Number.isFinite(cents) || cents <= 0 || cents > max

  return (
    <form
      className="grid gap-3 rounded-xl border p-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        if (!invalid) pay.mutate()
      }}
    >
      <div className="flex items-center justify-between gap-2 sm:col-span-2">
        <p className="text-sm font-medium">Registrar cobro</p>
        <DemoBadge>Cobro simulado</DemoBadge>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="pay-kind">Tipo</Label>
        <SimpleSelect
          id="pay-kind"
          value={kind}
          onValueChange={(v) => setKind(v as PaymentKind)}
          options={[
            { value: "payment", label: "Pago" },
            { value: "refund", label: "Reembolso", disabled: paidCents <= 0 },
          ]}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="pay-method">Método</Label>
        <SimpleSelect id="pay-method" value={method} onValueChange={(v) => setMethod(v as PaymentMethod)} options={(Object.keys(PAYMENT_METHOD_LABEL) as PaymentMethod[]).map((m) => ({ value: m, label: PAYMENT_METHOD_LABEL[m] }))} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="pay-amount">Importe (MXN)</Label>
        <Input id="pay-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={(amount !== "" && invalid) || undefined} aria-describedby="pay-hint" />
        <p id="pay-hint" className="text-xs text-muted-foreground">
          Máximo {formatMoney(Math.max(0, max))}
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="pay-note">Nota</Label>
        <Input id="pay-note" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      {error ? (
        <p role="alert" className="text-xs text-destructive sm:col-span-2">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end sm:col-span-2">
        <Button type="submit" size="sm" disabled={invalid || pay.isPending}>
          {pay.isPending ? "Registrando…" : kind === "refund" ? "Registrar reembolso" : "Registrar pago"}
        </Button>
      </div>
    </form>
  )
}

function DetailBody({ appointment, snapshot }: { appointment: Appointment; snapshot: Snapshot }) {
  const clients = useClients()
  const payments = usePayments({ appointmentId: appointment.id })
  const openEdit = useUIStore((s) => s.openEdit)
  const openCreate = useUIStore((s) => s.openCreate)
  const closeDetail = useUIStore((s) => s.closeDetail)
  const [rescheduling, setRescheduling] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [cancelReason, setCancelReason] = useState("")

  const client = clients.data?.find((c) => c.id === appointment.clientId)
  const pro = snapshot.professionals.find((p) => p.id === appointment.professionalId)
  const resource = snapshot.resources.find((r) => r.id === appointment.resourceId)
  const paid = paidAmount(payments.data ?? [])
  const editable = isEditable(appointment.status)

  const status = useDemoMutation(({ to, note }: { to: AppointmentStatus; note: string }) => api.appointments.changeStatus(appointment.id, to, note), {
    success: (a) => `Estado actualizado: ${STATUS_LABEL[a.status]}.`,
    onSuccess: () => setConfirmCancel(false),
  })

  const actions = nextStatuses(appointment.status).filter((s) => s !== "cancelled")

  return (
    <div className="flex flex-col gap-5 px-4 pb-6">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={appointment.status} />
        <PaymentBadge status={appointment.paymentStatus} />
        <span className="text-xs text-muted-foreground">Origen: {SOURCE_LABEL[appointment.source]}</span>
      </div>

      {/* Status actions */}
      {actions.length > 0 || appointment.status !== "cancelled" ? (
        <div className="flex flex-wrap gap-2">
          {actions.map((to) => (
            <Button key={to} size="sm" variant={to === "no_show" || to === "pending" ? "outline" : "default"} disabled={status.isPending} onClick={() => status.mutate({ to, note: "" })}>
              {STATUS_ACTION[to]}
            </Button>
          ))}
          {nextStatuses(appointment.status).includes("cancelled") ? (
            <Button size="sm" variant="destructive" disabled={status.isPending} onClick={() => setConfirmCancel(true)}>
              {STATUS_ACTION.cancelled}
            </Button>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={!editable} onClick={() => openEdit(appointment.id)}>
          <Pencil /> Editar
        </Button>
        <Button size="sm" variant="outline" disabled={!editable} onClick={() => setRescheduling((v) => !v)} aria-expanded={rescheduling}>
          <CalendarClock /> Reprogramar
        </Button>
        <Button size="sm" variant="outline" onClick={() => openCreate({ duplicateOf: appointment.id })}>
          <Copy /> Duplicar
        </Button>
      </div>
      {rescheduling && editable ? <RescheduleForm appointment={appointment} snapshot={snapshot} onDone={() => setRescheduling(false)} /> : null}

      <section aria-label="Resumen">
        <h3 className="mb-1 font-heading text-lg font-semibold">Resumen</h3>
        <dl>
          <Row label="Cliente">
            {client ? (
              <Link href={`/clientes/${client.id}`} onClick={closeDetail} className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline">
                {fullName(client)} <ExternalLink className="size-3" aria-hidden />
              </Link>
            ) : (
              "—"
            )}
            {client ? <span className="block text-xs text-muted-foreground">{client.phone}</span> : null}
          </Row>
          <Row label="Tratamiento">
            {appointment.pricing.serviceName}
            {appointment.pricing.variantName ? ` · ${appointment.pricing.variantName}` : ""}
          </Row>
          <Row label="Fecha">
            <span className="capitalize">{formatDateTime(appointment.start)}</span> – {formatTime(appointment.end)}
          </Row>
          <Row label="Profesional">{pro?.name ?? "—"}</Row>
          <Row label="Modalidad">
            <span className="inline-flex items-center gap-1">
              {appointment.modality === "home" ? <Home className="size-3.5" aria-hidden /> : null}
              {MODALITY_LABEL[appointment.modality]}
              {appointment.modality === "studio" && resource ? ` · ${resource.name}` : ""}
            </span>
          </Row>
          {appointment.address ? (
            <Row label="Dirección">
              {appointment.address.street} {appointment.address.exteriorNumber}
              {appointment.address.interiorNumber ? ` int. ${appointment.address.interiorNumber}` : ""}, {appointment.address.neighborhood}, {appointment.address.municipality}, CP {appointment.address.postalCode}
              {appointment.address.references ? <span className="block text-xs text-muted-foreground">{appointment.address.references}</span> : null}
              <span className="block text-xs text-muted-foreground">Traslado: {appointment.travelMin} min por trayecto</span>
            </Row>
          ) : null}
          {appointment.prepMin || appointment.cleanupMin ? (
            <Row label="Buffers">
              Preparación {appointment.prepMin} min · Limpieza {appointment.cleanupMin} min
            </Row>
          ) : null}
          {appointment.notes ? <Row label="Notas">{appointment.notes}</Row> : null}
          <Row label="Recordatorios">
            {[appointment.reminders.whatsapp && "WhatsApp", appointment.reminders.email && "Correo"].filter(Boolean).join(" y ") || "Ninguno"} · {appointment.reminders.hoursBefore} h antes
            <span className="block text-xs text-muted-foreground">Demo: no se envían mensajes reales.</span>
          </Row>
        </dl>
      </section>

      <Separator />

      <section aria-label="Importes y pagos" className="flex flex-col gap-3">
        <h3 className="font-heading text-lg font-semibold">Importes y pagos</h3>
        <dl className="grid grid-cols-2 gap-y-1 text-sm">
          <dt className="text-muted-foreground">Precio</dt>
          <dd className="text-right tabular-nums">{formatMoney(appointment.pricing.basePriceCents)}</dd>
          <dt className="text-muted-foreground">Descuento</dt>
          <dd className="text-right tabular-nums">−{formatMoney(appointment.pricing.discountCents)}</dd>
          <dt className="text-muted-foreground">Traslado</dt>
          <dd className="text-right tabular-nums">{formatMoney(appointment.pricing.travelFeeCents)}</dd>
          <dt className="font-medium">Total</dt>
          <dd className="text-right font-semibold tabular-nums">{formatMoney(appointment.pricing.totalCents)}</dd>
          <dt className="text-muted-foreground">Anticipo solicitado</dt>
          <dd className="text-right tabular-nums">{formatMoney(appointment.pricing.depositCents)}</dd>
          <dt className="text-muted-foreground">Pagado</dt>
          <dd className="text-right tabular-nums">{formatMoney(paid)}</dd>
          <dt className="font-medium">Saldo</dt>
          <dd className="text-right font-semibold tabular-nums">{formatMoney(appointment.pricing.totalCents - paid)}</dd>
        </dl>
        {payments.data && payments.data.length > 0 ? (
          <ul className="divide-y rounded-xl border text-sm">
            {payments.data.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 px-3 py-2">
                <span>
                  {p.kind === "refund" ? "Reembolso" : "Pago"} · {PAYMENT_METHOD_LABEL[p.method]}
                  <span className="block text-xs text-muted-foreground">
                    {formatDateTime(p.createdAt)}
                    {p.note ? ` · ${p.note}` : ""}
                  </span>
                </span>
                <span className={p.kind === "refund" ? "text-destructive tabular-nums" : "tabular-nums"}>
                  {p.kind === "refund" ? "−" : ""}
                  {formatMoney(p.amountCents)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Sin pagos registrados.</p>
        )}
        {appointment.status !== "cancelled" || paid > 0 ? <PaymentForm key={`${appointment.id}-${paid}`} appointment={appointment} paidCents={paid} /> : null}
      </section>

      <Separator />

      <section aria-label="Historial">
        <h3 className="mb-2 font-heading text-lg font-semibold">Historial</h3>
        <ol className="flex flex-col gap-2 border-l pl-4 text-sm">
          {[
            ...appointment.statusHistory.map((h) => ({ id: h.id, at: h.at, text: `${h.from ? `${STATUS_LABEL[h.from]} → ` : ""}${STATUS_LABEL[h.to]}${h.note ? ` · ${h.note}` : ""}` })),
            ...appointment.changes.map((c) => ({ id: c.id, at: c.at, text: c.description })),
          ]
            .sort((a, b) => b.at.localeCompare(a.at))
            .map((e) => (
              <li key={e.id}>
                <span className="block text-xs text-muted-foreground">{formatDateTime(e.at)}</span>
                {e.text}
              </li>
            ))}
        </ol>
      </section>

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title={`¿Cancelar la cita ${appointment.folio}?`}
        description={
          <span className="flex flex-col gap-2">
            <span>El horario quedará libre. Los pagos registrados se conservan; registra un reembolso si corresponde.</span>
            <Label htmlFor="cancel-reason" className="text-foreground">
              Motivo (opcional)
            </Label>
            <Textarea id="cancel-reason" rows={2} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />
          </span>
        }
        confirmLabel="Cancelar cita"
        destructive
        pending={status.isPending}
        onConfirm={() => status.mutate({ to: "cancelled", note: cancelReason })}
      />
    </div>
  )
}

export function AppointmentDetailSheet() {
  const detailId = useUIStore((s) => s.detailId)
  const closeDetail = useUIStore((s) => s.closeDetail)
  const snapshot = useAvailabilitySnapshot()
  const appointment = detailId ? snapshot.data?.appointments.find((a) => a.id === detailId) : undefined

  return (
    <Sheet open={!!detailId} onOpenChange={(o) => !o && closeDetail()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle className="font-heading text-2xl">{appointment ? `Cita ${appointment.folio}` : "Cita"}</SheetTitle>
          <SheetDescription>{appointment ? `Creada ${formatDateTime(appointment.createdAt)}` : "Cargando detalle…"}</SheetDescription>
        </SheetHeader>
        {snapshot.isPending ? (
          <div className="flex flex-col gap-3 px-4">
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : appointment && snapshot.data ? (
          <DetailBody key={appointment.id} appointment={appointment} snapshot={snapshot.data} />
        ) : (
          <p className="px-4 text-sm text-muted-foreground">{snapshot.isError ? errorMessage(snapshot.error) : "La cita no existe o fue eliminada."}</p>
        )}
      </SheetContent>
    </Sheet>
  )
}
