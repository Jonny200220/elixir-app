"use client"

import { useMemo } from "react"
import { CalendarX2, Receipt } from "lucide-react"
import type { Appointment, Client, Payment, Professional, Service } from "@/types/domain"
import { EmptyState } from "@/components/shared/empty-state"
import { PaymentBadge, StatusBadge } from "@/components/shared/status-badge"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatDate, formatDateTime, formatMoney } from "@/lib/format"
import { MODALITY_LABEL, PAYMENT_METHOD_LABEL } from "@/lib/domain/appointment-status"
import { paidAmount } from "@/lib/domain/payments"
import { useUIStore } from "@/stores/ui-store"
import { appointmentBalance, isUpcoming } from "../lib/client-stats"

interface ActivityProps {
  client: Client
  appointments: Appointment[]
  payments: Payment[]
  services: Service[]
  professionals: Professional[]
  now: Date
  loading: boolean
}

function Loading() {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-14 w-full" />
      ))}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
    </div>
  )
}

export function ClientHistoryTab({ appointments, professionals, now, loading }: ActivityProps) {
  const openDetail = useUIStore((s) => s.openDetail)
  if (loading) return <Loading />
  const proName = new Map(professionals.map((p) => [p.id, p.name]))
  const upcoming = appointments.filter((a) => isUpcoming(a, now)).sort((a, b) => a.start.localeCompare(b.start))
  const past = appointments.filter((a) => !isUpcoming(a, now))
  const cancelled = appointments.filter((a) => a.status === "cancelled").length
  const noShows = appointments.filter((a) => a.status === "no_show").length
  const completed = appointments.filter((a) => a.status === "completed").length

  const list = (items: Appointment[]) => (
    <ul className="flex flex-col gap-2">
      {items.map((a) => (
        <li key={a.id}>
          <button
            type="button"
            onClick={() => openDetail(a.id)}
            className="flex w-full flex-col gap-1 rounded-xl border bg-card px-4 py-3 text-left text-sm transition-colors hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="min-w-0">
              <span className="block font-medium">
                {a.pricing.serviceName}
                {a.pricing.variantName ? ` · ${a.pricing.variantName}` : ""}
              </span>
              <span className="block text-muted-foreground">
                {formatDateTime(a.start)} · {proName.get(a.professionalId) ?? "Profesional"} · {MODALITY_LABEL[a.modality]} · Folio {a.folio}
              </span>
            </span>
            <span className="flex flex-wrap items-center gap-1.5">
              <StatusBadge status={a.status} short />
              <PaymentBadge status={a.paymentStatus} />
            </span>
          </button>
        </li>
      ))}
    </ul>
  )

  if (appointments.length === 0) {
    return <EmptyState icon={CalendarX2} title="Sin citas" description="Esta clienta aún no tiene citas registradas." />
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Próximas" value={upcoming.length} />
        <Stat label="Completadas" value={completed} />
        <Stat label="Canceladas" value={cancelled} />
        <Stat label="No asistió" value={noShows} />
      </div>
      <section className="flex flex-col gap-2">
        <h2 className="font-heading text-lg font-semibold">Próximas citas</h2>
        {upcoming.length ? list(upcoming) : <p className="text-sm text-muted-foreground">No hay citas próximas.</p>}
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="font-heading text-lg font-semibold">Citas anteriores, canceladas e inasistencias</h2>
        {past.length ? list(past) : <p className="text-sm text-muted-foreground">Sin historial.</p>}
      </section>
    </div>
  )
}

export function ClientTreatmentsTab({ appointments, services, now, loading }: ActivityProps) {
  const rows = useMemo(() => {
    const map = new Map<string, { name: string; booked: number; completed: number; upcoming: number; missed: number; last: string | null }>()
    for (const a of appointments) {
      const name = services.find((s) => s.id === a.serviceId)?.name ?? a.pricing.serviceName
      const row = map.get(a.serviceId) ?? { name, booked: 0, completed: 0, upcoming: 0, missed: 0, last: null }
      if (a.status !== "cancelled") row.booked += 1
      if (a.status === "completed") {
        row.completed += 1
        if (!row.last || a.start > row.last) row.last = a.start
      }
      if (isUpcoming(a, now)) row.upcoming += 1
      if (a.status === "cancelled" || a.status === "no_show") row.missed += 1
      map.set(a.serviceId, row)
    }
    return [...map.values()].sort((a, b) => b.booked - a.booked)
  }, [appointments, services, now])

  if (loading) return <Loading />
  if (rows.length === 0) {
    return <EmptyState icon={CalendarX2} title="Sin tratamientos" description="Los tratamientos aparecerán aquí cuando la clienta tenga citas." />
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Conteos derivados de las citas. Los paquetes de sesiones contratadas se implementarán con el módulo de fidelización.
      </p>
      <div className="overflow-hidden rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tratamiento</TableHead>
              <TableHead className="text-right">Agendadas</TableHead>
              <TableHead className="text-right">Realizadas</TableHead>
              <TableHead className="text-right">Pendientes</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Canceladas / no asistió</TableHead>
              <TableHead className="hidden md:table-cell">Última sesión</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.name}>
                <TableCell className="font-medium">{r.name}</TableCell>
                <TableCell className="text-right tabular-nums">{r.booked}</TableCell>
                <TableCell className="text-right tabular-nums">{r.completed}</TableCell>
                <TableCell className="text-right tabular-nums">{r.upcoming}</TableCell>
                <TableCell className="hidden text-right tabular-nums sm:table-cell">{r.missed}</TableCell>
                <TableCell className="hidden md:table-cell">{r.last ? formatDate(r.last, "d MMM yyyy") : "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

export function ClientPaymentsTab({ appointments, payments, loading }: ActivityProps) {
  if (loading) return <Loading />
  const folio = new Map(appointments.map((a) => [a.id, a]))
  const net = paidAmount(payments)
  const refunds = payments.filter((p) => p.kind === "refund").reduce((s, p) => s + p.amountCents, 0)
  const depositsRequested = appointments
    .filter((a) => a.status !== "cancelled" && a.status !== "no_show")
    .reduce((s, a) => s + a.pricing.depositCents, 0)
  const balance = appointments.reduce((s, a) => s + appointmentBalance(a, payments), 0)
  const sorted = [...payments].sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Gasto neto pagado" value={formatMoney(net)} />
        <Stat label="Anticipos solicitados" value={formatMoney(depositsRequested)} />
        <Stat label="Saldo pendiente" value={formatMoney(balance)} />
        <Stat label="Reembolsos" value={formatMoney(refunds)} />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Historial de pagos</CardTitle>
        </CardHeader>
        <CardContent>
          {sorted.length === 0 ? (
            <EmptyState icon={Receipt} title="Sin pagos" description="Los pagos se registran desde el detalle de cada cita." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead className="hidden sm:table-cell">Cita</TableHead>
                  <TableHead>Método</TableHead>
                  <TableHead className="hidden md:table-cell">Nota</TableHead>
                  <TableHead className="text-right">Importe</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.map((p) => {
                  const a = p.appointmentId ? folio.get(p.appointmentId) : undefined
                  return (
                    <TableRow key={p.id}>
                      <TableCell>{formatDateTime(p.createdAt)}</TableCell>
                      <TableCell className="hidden sm:table-cell">{a ? `${a.folio} · ${a.pricing.serviceName}` : "—"}</TableCell>
                      <TableCell>
                        {PAYMENT_METHOD_LABEL[p.method]}
                        {p.kind === "refund" ? (
                          <Badge variant="outline" className="ml-1.5">
                            Reembolso
                          </Badge>
                        ) : null}
                      </TableCell>
                      <TableCell className="hidden max-w-60 truncate text-muted-foreground md:table-cell">{p.note || "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{p.kind === "refund" ? `−${formatMoney(p.amountCents)}` : formatMoney(p.amountCents)}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
