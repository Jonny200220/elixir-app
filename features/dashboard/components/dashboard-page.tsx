"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Bar, BarChart, CartesianGrid, Pie, PieChart, XAxis, YAxis } from "recharts"
import { CalendarDays, CalendarPlus } from "lucide-react"
import type { AppointmentStatus } from "@/types/domain"
import { PageContainer, PageHeader } from "@/components/shared/page-header"
import { EmptyState, ErrorState } from "@/components/shared/empty-state"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Skeleton } from "@/components/ui/skeleton"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  useAppointments,
  useCategories,
  useClients,
  usePayments,
  useProfessionals,
  useServices,
  useTimeBlocks,
} from "@/lib/queries"
import { formatDate, formatDateTime, formatMoney } from "@/lib/format"
import { STATUS_SHORT } from "@/lib/domain/appointment-status"
import { useUIStore } from "@/stores/ui-store"
import { computeMetrics, PERIOD_LABEL, periodRange, type Period } from "../lib/metrics"

const STATUS_ORDER: AppointmentStatus[] = ["pending", "confirmed", "arrived", "in_progress", "completed", "cancelled", "no_show"]

const popularConfig = { count: { label: "Citas", color: "var(--chart-1)" } } satisfies ChartConfig
const splitConfig = {
  count: { label: "Citas" },
  facial: { label: "Faciales", color: "var(--chart-1)" },
  body: { label: "Corporales", color: "var(--chart-3)" },
} satisfies ChartConfig

const percent = new Intl.NumberFormat("es-MX", { style: "percent", maximumFractionDigits: 0 })

function hours(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  return m ? `${h} h ${m} min` : `${h} h`
}

export function DashboardPage() {
  const [now] = useState(() => new Date())
  const [period, setPeriod] = useState<Period>("today")
  const range = useMemo(() => periodRange(period, now), [period, now])
  const queryRange = useMemo(() => ({ from: range.from.toISOString(), to: range.to.toISOString() }), [range])
  const upcomingRange = useMemo(() => ({ from: now.toISOString() }), [now])

  const appointments = useAppointments(queryRange)
  const upcoming = useAppointments(upcomingRange)
  const payments = usePayments()
  const clients = useClients()
  const services = useServices()
  const categories = useCategories()
  const professionals = useProfessionals()
  const blocks = useTimeBlocks()
  const openDetail = useUIStore((s) => s.openDetail)
  const openCreate = useUIStore((s) => s.openCreate)

  const queries = [appointments, payments, clients, services, categories, professionals, blocks]
  const loading = queries.some((q) => q.isPending)
  const failed = queries.find((q) => q.error)

  const metrics = useMemo(
    () =>
      loading
        ? null
        : computeMetrics({
            appointments: appointments.data ?? [],
            payments: payments.data ?? [],
            clients: clients.data ?? [],
            services: services.data ?? [],
            categories: categories.data ?? [],
            professionals: professionals.data ?? [],
            blocks: blocks.data ?? [],
            from: range.from,
            to: range.to,
          }),
    [loading, appointments.data, payments.data, clients.data, services.data, categories.data, professionals.data, blocks.data, range],
  )

  const nextAppointments = (upcoming.data ?? [])
    .filter((a) => ["pending", "confirmed", "arrived", "in_progress"].includes(a.status) && new Date(a.end) > now)
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 6)

  const rangeText =
    period === "today" ? formatDate(range.from, "EEEE d 'de' MMMM") : `${formatDate(range.from, "d MMM")} – ${formatDate(range.to, "d MMM yyyy")}`

  return (
    <PageContainer>
      <PageHeader
        title="Inicio"
        description={`Indicadores calculados con las citas y pagos registrados · ${rangeText}`}
        actions={
          <>
            <ToggleGroup
              variant="outline"
              spacing={0}
              value={[period]}
              onValueChange={(v) => v[0] && setPeriod(v[0] as Period)}
              aria-label="Periodo"
            >
              {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => (
                <ToggleGroupItem key={p} value={p}>
                  {PERIOD_LABEL[p]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <Button onClick={() => openCreate()}>
              <CalendarPlus data-icon="inline-start" /> Nueva cita
            </Button>
          </>
        }
      />

      {failed ? (
        <ErrorState message="No se pudieron calcular los indicadores." onRetry={() => queries.forEach((q) => void q.refetch())} />
      ) : !metrics ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Citas" value={String(metrics.total)} detail={`${metrics.completedCount} completadas · ${metrics.byStatus.cancelled} canceladas`} />
            <Kpi
              label="Ingresos cobrados"
              value={formatMoney(metrics.collectedCents)}
              detail={`Previstos: ${formatMoney(metrics.expectedCents)} (citas no canceladas)`}
            />
            <Kpi
              label="Ticket promedio"
              value={metrics.averageTicketCents === null ? "—" : formatMoney(metrics.averageTicketCents)}
              detail="Total promedio de citas completadas"
            />
            <Kpi
              label="Ocupación"
              value={metrics.occupancy === null ? "—" : percent.format(metrics.occupancy)}
              detail={
                metrics.availableMinutes > 0
                  ? `${hours(metrics.bookedMinutes)} reservadas de ${hours(metrics.availableMinutes)} laborables`
                  : "Sin horario laboral en el periodo"
              }
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Citas por estado</CardTitle>
                <CardDescription>{metrics.newClients} clientes nuevos en el periodo</CardDescription>
              </CardHeader>
              <CardContent>
                {metrics.total === 0 ? (
                  <p className="text-sm text-muted-foreground">No hay citas en este periodo.</p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {STATUS_ORDER.filter((s) => metrics.byStatus[s] > 0).map((s) => (
                      <li key={s} className="flex items-center justify-between gap-2 text-sm">
                        <StatusBadge status={s} short />
                        <span className="font-medium tabular-nums" aria-label={`${STATUS_SHORT[s]}: ${metrics.byStatus[s]}`}>
                          {metrics.byStatus[s]}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Tratamientos populares</CardTitle>
                <CardDescription>Citas no canceladas del periodo</CardDescription>
              </CardHeader>
              <CardContent>
                {metrics.popular.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sin datos para este periodo.</p>
                ) : (
                  <>
                    <ChartContainer config={popularConfig} className="aspect-auto h-56 w-full" aria-hidden>
                      <BarChart data={metrics.popular} layout="vertical" margin={{ left: 0, right: 12 }}>
                        <CartesianGrid horizontal={false} />
                        <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
                        <YAxis type="category" dataKey="name" width={120} tickLine={false} axisLine={false} />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <Bar dataKey="count" fill="var(--color-count)" radius={6} />
                      </BarChart>
                    </ChartContainer>
                    <ul className="sr-only">
                      {metrics.popular.map((p) => (
                        <li key={p.name}>
                          {p.name}: {p.count}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Faciales vs. corporales</CardTitle>
                <CardDescription>Distribución de citas no canceladas</CardDescription>
              </CardHeader>
              <CardContent>
                {metrics.categorySplit.every((c) => c.count === 0) ? (
                  <p className="text-sm text-muted-foreground">Sin datos para este periodo.</p>
                ) : (
                  <>
                    <ChartContainer config={splitConfig} className="mx-auto aspect-square h-44" aria-hidden>
                      <PieChart>
                        <ChartTooltip content={<ChartTooltipContent nameKey="slug" hideLabel />} />
                        <Pie
                          data={metrics.categorySplit.map((c) => ({ ...c, fill: `var(--color-${c.slug})` }))}
                          dataKey="count"
                          nameKey="slug"
                          innerRadius={45}
                          strokeWidth={2}
                        />
                      </PieChart>
                    </ChartContainer>
                    <ul className="mt-3 flex flex-col gap-1.5 text-sm">
                      {metrics.categorySplit.map((c) => {
                        const total = metrics.categorySplit.reduce((s, x) => s + x.count, 0)
                        return (
                          <li key={c.slug} className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-2">
                              <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: `var(--chart-${c.slug === "facial" ? 1 : 3})` }} />
                              {c.name}
                            </span>
                            <span className="tabular-nums">
                              {c.count} · {percent.format(total ? c.count / total : 0)}
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Próximas citas</CardTitle>
          <CardDescription>Las siguientes citas activas a partir de ahora</CardDescription>
        </CardHeader>
        <CardContent>
          {upcoming.isPending || clients.isPending ? (
            <div className="flex flex-col gap-2">
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          ) : nextAppointments.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="Sin citas próximas"
              action={
                <Button variant="outline" render={<Link href="/agenda" />}>
                  Ir a la agenda
                </Button>
              }
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {nextAppointments.map((a) => {
                const client = clients.data?.find((c) => c.id === a.clientId)
                return (
                  <li key={a.id}>
                    <button
                      type="button"
                      onClick={() => openDetail(a.id)}
                      className="flex w-full flex-col gap-1 rounded-xl border px-4 py-3 text-left text-sm transition-colors hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none sm:flex-row sm:items-center sm:justify-between"
                    >
                      <span className="min-w-0">
                        <span className="block font-medium">{client ? `${client.firstName} ${client.lastName}` : "Cliente"}</span>
                        <span className="block text-muted-foreground">
                          {formatDateTime(a.start)} · {a.pricing.serviceName}
                        </span>
                      </span>
                      <StatusBadge status={a.status} short />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </PageContainer>
  )
}

function Kpi({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="font-heading text-2xl tabular-nums">{value}</CardTitle>
      </CardHeader>
      <CardContent className="text-xs text-muted-foreground">{detail}</CardContent>
    </Card>
  )
}
