"use client"

import { useMemo, useState } from "react"
import { CalendarSearch, Check, X } from "lucide-react"
import type { Appointment, AppointmentSource, AppointmentStatus } from "@/types/domain"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { EmptyState, ErrorState } from "@/components/shared/empty-state"
import { PageContainer, PageHeader } from "@/components/shared/page-header"
import { SimpleSelect } from "@/components/shared/simple-select"
import { PaymentBadge, StatusBadge } from "@/components/shared/status-badge"
import { SOURCE_LABEL } from "@/lib/domain/appointment-status"
import { formatDate, formatMoney, formatTime, fromDateTimeInputs, fullName } from "@/lib/format"
import { useAppointments, useClients, useDemoMutation, useProfessionals } from "@/lib/queries"
import { api } from "@/mocks/repositories"
import { useUIStore } from "@/stores/ui-store"

type Tab = "pending" | "confirmed" | "completed" | "cancelled" | "all"

const TABS: { value: Tab; label: string; statuses: AppointmentStatus[] | null }[] = [
  { value: "pending", label: "Pendientes", statuses: ["pending"] },
  { value: "confirmed", label: "Confirmadas", statuses: ["confirmed", "arrived", "in_progress"] },
  { value: "completed", label: "Completadas", statuses: ["completed"] },
  { value: "cancelled", label: "Canceladas", statuses: ["cancelled", "no_show"] },
  { value: "all", label: "Todas", statuses: null },
]

const PAGE_SIZE = 15

/** Administrative view over Appointment (not a separate entity). */
export function ReservationsView() {
  const [tab, setTab] = useState<Tab>("pending")
  const [source, setSource] = useState<AppointmentSource | "all">("all")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [query, setQuery] = useState("")
  const [page, setPage] = useState(0)
  const [rejecting, setRejecting] = useState<Appointment | null>(null)
  const appointments = useAppointments()
  const clients = useClients()
  const professionals = useProfessionals()
  const openDetail = useUIStore((s) => s.openDetail)

  const confirm = useDemoMutation((id: string) => api.appointments.changeStatus(id, "confirmed", "Confirmada desde reservaciones"), {
    success: (a) => `Reservación ${a.folio} confirmada.`,
  })
  const reject = useDemoMutation((id: string) => api.appointments.changeStatus(id, "cancelled", "Rechazada desde reservaciones"), {
    success: (a) => `Reservación ${a.folio} rechazada.`,
    onSuccess: () => setRejecting(null),
  })

  const clientName = useMemo(() => {
    const map = new Map((clients.data ?? []).map((c) => [c.id, fullName(c)]))
    return (id: string) => map.get(id) ?? "Cliente"
  }, [clients.data])

  const all = appointments.data ?? []
  const counts = Object.fromEntries(TABS.map((t) => [t.value, all.filter((a) => !t.statuses || t.statuses.includes(a.status)).length])) as Record<Tab, number>

  const rows = useMemo(() => {
    const statuses = TABS.find((t) => t.value === tab)?.statuses
    const fromDate = from ? fromDateTimeInputs(from, "00:00") : null
    const toDate = to ? fromDateTimeInputs(to, "23:59") : null
    const q = query.trim().toLowerCase()
    return (appointments.data ?? [])
      .filter(
        (a) =>
          (!statuses || statuses.includes(a.status)) &&
          (source === "all" || a.source === source) &&
          (!fromDate || new Date(a.start) >= fromDate) &&
          (!toDate || new Date(a.start) <= toDate) &&
          (!q || a.folio.toLowerCase().includes(q) || clientName(a.clientId).toLowerCase().includes(q) || a.pricing.serviceName.toLowerCase().includes(q)),
      )
      .sort((a, b) => (tab === "pending" || tab === "confirmed" ? a.start.localeCompare(b.start) : b.start.localeCompare(a.start)))
  }, [appointments.data, tab, source, from, to, query, clientName])

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const current = Math.min(page, pages - 1)
  const visible = rows.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE)
  const proName = (id: string) => professionals.data?.find((p) => p.id === id)?.name ?? "—"

  return (
    <PageContainer>
      <PageHeader title="Reservaciones" description="Confirma, rechaza o reprograma las citas recibidas por web, WhatsApp, Instagram y otros canales." />

      <Tabs
        value={tab}
        onValueChange={(v) => {
          setTab(v as Tab)
          setPage(0)
        }}
      >
        <TabsList className="flex-wrap">
          {TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>
              {t.label} <span className="ml-1 text-xs text-muted-foreground tabular-nums">{appointments.data ? counts[t.value] : ""}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="r-q">Buscar</Label>
          <Input id="r-q" placeholder="Folio, cliente o tratamiento" value={query} onChange={(e) => (setQuery(e.target.value), setPage(0))} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="r-source">Origen</Label>
          <SimpleSelect
            id="r-source"
            value={source}
            onValueChange={(v) => (setSource(v as AppointmentSource | "all"), setPage(0))}
            options={[{ value: "all", label: "Todos" }, ...(Object.keys(SOURCE_LABEL) as AppointmentSource[]).map((s) => ({ value: s, label: SOURCE_LABEL[s] }))]}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="r-from">Desde</Label>
          <Input id="r-from" type="date" value={from} onChange={(e) => (setFrom(e.target.value), setPage(0))} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="r-to">Hasta</Label>
          <Input id="r-to" type="date" value={to} onChange={(e) => (setTo(e.target.value), setPage(0))} />
        </div>
      </div>

      {appointments.isError ? (
        <ErrorState message="No se pudieron cargar las reservaciones." onRetry={() => appointments.refetch()} />
      ) : appointments.isPending || clients.isPending ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState icon={CalendarSearch} title="No hay reservaciones con estos filtros" description="Prueba otra pestaña, otro origen o amplía el rango de fechas." />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Folio</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead className="hidden md:table-cell">Tratamiento</TableHead>
                <TableHead className="hidden lg:table-cell">Profesional</TableHead>
                <TableHead className="hidden lg:table-cell">Origen</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="hidden sm:table-cell text-right">Total</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((a) => (
                <TableRow key={a.id} className="cursor-pointer" onClick={() => openDetail(a.id)}>
                  <TableCell className="font-medium tabular-nums">{a.folio}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatDate(a.start, "EEE d MMM")} · {formatTime(a.start)}
                  </TableCell>
                  <TableCell>{clientName(a.clientId)}</TableCell>
                  <TableCell className="hidden md:table-cell">{a.pricing.serviceName}</TableCell>
                  <TableCell className="hidden lg:table-cell">{proName(a.professionalId)}</TableCell>
                  <TableCell className="hidden lg:table-cell">{SOURCE_LABEL[a.source]}</TableCell>
                  <TableCell>
                    <div className="flex flex-col items-start gap-1">
                      <StatusBadge status={a.status} short />
                      <PaymentBadge status={a.paymentStatus} className="hidden xl:inline-flex" />
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-right tabular-nums sm:table-cell">{formatMoney(a.pricing.totalCents)}</TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    {a.status === "pending" ? (
                      <div className="flex justify-end gap-1">
                        <Button size="icon-sm" aria-label={`Confirmar ${a.folio}`} disabled={confirm.isPending} onClick={() => confirm.mutate(a.id)}>
                          <Check />
                        </Button>
                        <Button size="icon-sm" variant="destructive" aria-label={`Rechazar ${a.folio}`} onClick={() => setRejecting(a)}>
                          <X />
                        </Button>
                      </div>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => openDetail(a.id)}>
                        Detalle
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex items-center justify-between border-t px-3 py-2 text-sm text-muted-foreground">
            <span>
              {rows.length} reservaciones · página {current + 1} de {pages}
            </span>
            <div className="flex gap-1">
              <Button size="sm" variant="outline" disabled={current === 0} onClick={() => setPage(current - 1)}>
                Anterior
              </Button>
              <Button size="sm" variant="outline" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
                Siguiente
              </Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!rejecting}
        onOpenChange={(o) => !o && setRejecting(null)}
        title={`¿Rechazar la reservación ${rejecting?.folio ?? ""}?`}
        description="La cita quedará cancelada y el horario se liberará. No se envía ningún mensaje real al cliente en esta demo."
        confirmLabel="Rechazar"
        destructive
        pending={reject.isPending}
        onConfirm={() => rejecting && reject.mutate(rejecting.id)}
      />
    </PageContainer>
  )
}
