"use client"

import { addDays, format, isSameDay, isSameMonth, isToday } from "date-fns"
import { es } from "date-fns/locale"
import { CalendarX2, Home } from "lucide-react"
import type { Appointment, Client, ID, Professional, Resource } from "@/types/domain"
import { EmptyState } from "@/components/shared/empty-state"
import { PaymentBadge, StatusBadge, STATUS_CLASSES } from "@/components/shared/status-badge"
import { formatMoney, formatTime, fullName } from "@/lib/format"
import { cn } from "@/lib/utils"

const byStart = (a: Appointment, b: Appointment) => a.start.localeCompare(b.start)

export function MonthView({
  from,
  to,
  anchor,
  appointments,
  clients,
  onOpen,
  onPickDay,
}: {
  from: Date
  to: Date
  anchor: Date
  appointments: Appointment[]
  clients: Client[]
  onOpen: (id: ID) => void
  onPickDay: (day: Date) => void
}) {
  const days: Date[] = []
  for (let d = from; d < to; d = addDays(d, 1)) days.push(d)
  const clientName = (id: ID) => {
    const c = clients.find((x) => x.id === id)
    return c ? fullName(c) : "Cliente"
  }
  const weekdays = days.slice(0, 7)

  return (
    <div className="flex flex-1 flex-col">
      <div className="grid grid-cols-7 border-b bg-background text-center text-xs font-medium text-muted-foreground">
        {weekdays.map((d) => (
          <div key={d.toISOString()} className="py-2">
            {format(d, "EEE", { locale: es })}
          </div>
        ))}
      </div>
      <div className="grid flex-1 grid-cols-7 auto-rows-fr">
        {days.map((day) => {
          const items = appointments.filter((a) => isSameDay(new Date(a.start), day)).sort(byStart)
          const active = items.filter((a) => a.status !== "cancelled")
          return (
            <div key={day.toISOString()} className={cn("flex min-h-24 flex-col gap-0.5 border-r border-b p-1", !isSameMonth(day, anchor) && "bg-muted/40")}>
              <button
                type="button"
                onClick={() => onPickDay(day)}
                aria-label={`Ver ${format(day, "EEEE d 'de' MMMM", { locale: es })} (${active.length} citas)`}
                className={cn(
                  "mb-0.5 flex size-7 items-center justify-center self-end rounded-full text-xs hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  isToday(day) && "bg-primary text-primary-foreground hover:bg-primary/90",
                )}
              >
                {format(day, "d")}
              </button>
              {items.slice(0, 3).map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onOpen(a.id)}
                  className={cn("truncate rounded px-1 text-left text-[11px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none", STATUS_CLASSES[a.status])}
                >
                  <span className="tabular-nums">{formatTime(a.start)}</span> {clientName(a.clientId)}
                </button>
              ))}
              {items.length > 3 ? (
                <button type="button" onClick={() => onPickDay(day)} className="text-left text-[11px] text-muted-foreground hover:text-foreground">
                  +{items.length - 3} más
                </button>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function ListView({
  appointments,
  clients,
  professionals,
  resources,
  onOpen,
}: {
  appointments: Appointment[]
  clients: Client[]
  professionals: Professional[]
  resources: Resource[]
  onOpen: (id: ID) => void
}) {
  if (appointments.length === 0) {
    return <EmptyState icon={CalendarX2} title="Sin citas en este periodo" description="Cambia de semana o ajusta los filtros." className="m-4" />
  }
  const sorted = [...appointments].sort(byStart)
  const groups = new Map<string, Appointment[]>()
  for (const a of sorted) {
    const key = format(new Date(a.start), "yyyy-MM-dd")
    groups.set(key, [...(groups.get(key) ?? []), a])
  }
  const name = (id: ID) => {
    const c = clients.find((x) => x.id === id)
    return c ? fullName(c) : "Cliente"
  }
  return (
    <div className="flex flex-col gap-4 p-3 md:p-4">
      {[...groups.entries()].map(([key, items]) => (
        <section key={key} aria-label={format(new Date(items[0].start), "EEEE d 'de' MMMM", { locale: es })}>
          <h2 className="mb-2 font-sans text-sm font-semibold capitalize text-muted-foreground">
            {format(new Date(items[0].start), "EEEE d 'de' MMMM", { locale: es })}
          </h2>
          <ul className="divide-y rounded-xl border bg-card">
            {items.map((a) => {
              const pro = professionals.find((p) => p.id === a.professionalId)
              const res = resources.find((r) => r.id === a.resourceId)
              return (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(a.id)}
                    className="flex w-full flex-col gap-1 px-3 py-2.5 text-left hover:bg-muted/50 focus-visible:bg-muted focus-visible:outline-none sm:flex-row sm:items-center sm:gap-4"
                  >
                    <span className="w-24 shrink-0 text-sm font-semibold tabular-nums">
                      {formatTime(a.start)}–{formatTime(a.end)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{name(a.clientId)}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {a.pricing.serviceName}
                        {a.pricing.variantName ? ` · ${a.pricing.variantName}` : ""} · {pro?.name}
                        {a.modality === "home" ? " · A domicilio" : res ? ` · ${res.name}` : ""}
                      </span>
                    </span>
                    <span className="flex flex-wrap items-center gap-1.5">
                      {a.modality === "home" ? <Home className="size-3.5 text-muted-foreground" aria-hidden /> : null}
                      <StatusBadge status={a.status} short />
                      <PaymentBadge status={a.paymentStatus} />
                      <span className="text-sm tabular-nums">{formatMoney(a.pricing.totalCents)}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
