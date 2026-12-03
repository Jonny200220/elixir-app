"use client"

import { useEffect, useMemo, useState } from "react"
import { addDays, format, isToday } from "date-fns"
import { es } from "date-fns/locale"
import { CalendarPlus, ChevronLeft, ChevronRight, Filter, Lock } from "lucide-react"
import type { ID, TimeBlock } from "@/types/domain"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { ErrorState } from "@/components/shared/empty-state"
import { SimpleSelect } from "@/components/shared/simple-select"
import { STATUS_CLASSES } from "@/components/shared/status-badge"
import { useIsMobile } from "@/hooks/use-mobile"
import { STATUS_SHORT } from "@/lib/domain/appointment-status"
import { formatDateTime } from "@/lib/format"
import {
  useAvailabilitySnapshot,
  useCategories,
  useClients,
  useDemoMutation,
} from "@/lib/queries"
import { api } from "@/mocks/repositories"
import { useUIStore } from "@/stores/ui-store"
import { activeFilterCount, useAgendaStore, type AgendaView as View } from "../store"
import { filterAppointments, stepAnchor, visibleRange, WEEK_OPTIONS } from "../utils"
import { AgendaFiltersPanel } from "./agenda-filters"
import { ListView, MonthView } from "./month-and-list"
import { TimeGrid, type GridColumn, type MoveRequest } from "./time-grid"

const VIEWS: { value: View; label: string }[] = [
  { value: "day", label: "Día" },
  { value: "week", label: "Semana" },
  { value: "month", label: "Mes" },
  { value: "list", label: "Lista" },
  { value: "professional", label: "Profesional" },
  { value: "resource", label: "Cabina" },
]

function rangeLabel(view: View, anchor: Date): string {
  if (view === "month") return format(anchor, "MMMM yyyy", { locale: es })
  if (view === "week" || view === "list") {
    const { from } = visibleRange(view, anchor)
    const to = addDays(from, 6)
    return from.getMonth() === to.getMonth()
      ? `${format(from, "d")} – ${format(to, "d 'de' MMMM yyyy", { locale: es })}`
      : `${format(from, "d MMM", { locale: es })} – ${format(to, "d MMM yyyy", { locale: es })}`
  }
  return format(anchor, "EEEE d 'de' MMMM yyyy", { locale: es })
}

export function AgendaView() {
  const { view, date, filters, setView, setDate } = useAgendaStore()
  const anchor = useMemo(() => (date ? new Date(date) : new Date(0)), [date])
  const ready = date !== ""
  const isMobile = useIsMobile()
  const openCreate = useUIStore((s) => s.openCreate)
  const openDetail = useUIStore((s) => s.openDetail)
  const openBlockDialog = useUIStore((s) => s.openBlockDialog)
  const [pendingMove, setPendingMove] = useState<MoveRequest | null>(null)
  const [blockToRemove, setBlockToRemove] = useState<TimeBlock | null>(null)

  useEffect(() => {
    void useAgendaStore.persist.rehydrate()
    if (!useAgendaStore.getState().date) setDate(new Date())
  }, [setDate])

  // The week grid is too dense on phones: fall back to the day view.
  useEffect(() => {
    if (isMobile && (view === "week" || view === "professional" || view === "resource")) setView("day")
  }, [isMobile, view, setView])

  const snapshot = useAvailabilitySnapshot()
  const clients = useClients()
  const categories = useCategories()

  const range = useMemo(() => visibleRange(view, anchor), [view, anchor])
  const data = snapshot.data

  const visibleAppointments = useMemo(() => {
    if (!data) return []
    const inRange = data.appointments.filter((a) => new Date(a.end) > range.from && new Date(a.start) < range.to)
    return filterAppointments(inRange, data.services, filters)
  }, [data, range, filters])

  const visibleProfessionals = useMemo(
    () => (data?.professionals ?? []).filter((p) => p.active && (filters.professionalIds.length === 0 || filters.professionalIds.includes(p.id))),
    [data, filters.professionalIds],
  )

  const columns: GridColumn[] = useMemo(() => {
    if (!data) return []
    if (view === "week") {
      return Array.from({ length: 7 }, (_, i) => {
        const d = addDays(range.from, i)
        return { key: d.toISOString(), label: format(d, "EEE d", { locale: es }), date: d, highlight: isToday(d) }
      })
    }
    if (view === "professional") {
      return visibleProfessionals.map((p) => ({ key: p.id, label: p.name, sublabel: p.specialties.slice(0, 2).join(" · "), date: range.from, professionalId: p.id }))
    }
    if (view === "resource") {
      const resources = data.resources.filter(
        (r) => r.active && r.type === "cabin" && (filters.resourceIds.length === 0 || filters.resourceIds.includes(r.id)),
      )
      const cols: GridColumn[] = resources.map((r) => ({ key: r.id, label: r.name, sublabel: "Cabina", date: range.from, resourceId: r.id }))
      if (filters.modality !== "studio") cols.push({ key: "home", label: "A domicilio", sublabel: "Sin cabina", date: range.from, resourceId: null })
      return cols
    }
    return [{ key: range.from.toISOString(), label: format(range.from, "EEEE d 'de' MMMM", { locale: es }), date: range.from, highlight: isToday(range.from) }]
  }, [data, view, range, visibleProfessionals, filters.resourceIds, filters.modality])

  const move = useDemoMutation(
    (req: MoveRequest) =>
      api.appointments.reschedule(req.appointmentId, {
        start: req.start.toISOString(),
        durationMin: req.durationMin,
        professionalId: req.professionalId,
        resourceId: req.resourceId,
      }),
    {
      success: (a) => `Cita ${a.folio} actualizada.`,
      onSettled: () => setPendingMove(null),
    },
  )

  const removeBlock = useDemoMutation((id: ID) => api.timeBlocks.remove(id), {
    success: "Bloqueo eliminado.",
    onSuccess: () => setBlockToRemove(null),
  })

  const onMove = (req: MoveRequest) => {
    setPendingMove(req)
    move.mutate(req)
  }

  const onSlotSelect = (col: GridColumn, start: Date) => {
    openCreate({
      start: start.toISOString(),
      professionalId: col.professionalId ?? (filters.professionalIds.length === 1 ? filters.professionalIds[0] : undefined),
      resourceId: col.resourceId,
    })
  }

  const filterCount = activeFilterCount(filters)

  if (!ready) {
    return (
      <div className="flex flex-1 flex-col gap-3 p-4" aria-busy>
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-[480px] w-full" />
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1">
      {/* Side panel (desktop) */}
      <aside className="hidden w-64 shrink-0 flex-col gap-4 border-r p-3 xl:flex">
        <Calendar
          mode="single"
          selected={anchor}
          onSelect={(d) => d && setDate(d)}
          weekStartsOn={WEEK_OPTIONS.weekStartsOn}
          locale={es}
          className="rounded-xl border bg-card p-2"
        />
        <section aria-label="Profesionales" className="flex flex-col gap-1.5 text-sm">
          <h2 className="font-sans text-xs font-semibold tracking-wide text-muted-foreground uppercase">Profesionales</h2>
          {(data?.professionals ?? []).map((p) => (
            <div key={p.id} className="flex items-center gap-2">
              <span className="size-3 rounded-full" style={{ backgroundColor: p.color }} aria-hidden />
              <span className="truncate">{p.name}</span>
            </div>
          ))}
        </section>
        <section aria-label="Estados" className="flex flex-col gap-1.5">
          <h2 className="font-sans text-xs font-semibold tracking-wide text-muted-foreground uppercase">Estados de cita</h2>
          <div className="flex flex-wrap gap-1">
            {(Object.keys(STATUS_SHORT) as (keyof typeof STATUS_SHORT)[]).map((s) => (
              <span key={s} className={`rounded-full border px-2 py-0.5 text-[11px] ${STATUS_CLASSES[s]}`}>
                {STATUS_SHORT[s]}
              </span>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">El borde izquierdo indica la profesional. Las zonas sombreadas son horario no laborable; las rayadas, descansos o bloqueos.</p>
        </section>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
          <Button variant="outline" size="sm" onClick={() => setDate(new Date())}>
            Hoy
          </Button>
          <div className="flex items-center">
            <Button variant="ghost" size="icon-sm" aria-label="Periodo anterior" onClick={() => setDate(stepAnchor(view, anchor, -1))}>
              <ChevronLeft />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Periodo siguiente" onClick={() => setDate(stepAnchor(view, anchor, 1))}>
              <ChevronRight />
            </Button>
          </div>
          <Popover>
            <PopoverTrigger render={<Button variant="ghost" size="sm" className="font-heading text-base font-semibold capitalize" />}>
              {rangeLabel(view, anchor)}
            </PopoverTrigger>
            <PopoverContent className="w-auto p-2" align="start">
              <Calendar mode="single" selected={anchor} onSelect={(d) => d && setDate(d)} weekStartsOn={1} locale={es} />
            </PopoverContent>
          </Popover>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ToggleGroup
              value={[view]}
              onValueChange={(v) => v[0] && setView(v[0] as View)}
              variant="outline"
              size="sm"
              className="hidden lg:flex"
              aria-label="Vista de la agenda"
            >
              {VIEWS.map((v) => (
                <ToggleGroupItem key={v.value} value={v.value}>
                  {v.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <SimpleSelect
              className="w-36 lg:hidden"
              size="sm"
              aria-label="Vista de la agenda"
              value={view}
              onValueChange={(v) => setView(v as View)}
              options={VIEWS.filter((v) => !isMobile || ["day", "list", "month"].includes(v.value)).map((v) => ({ value: v.value, label: v.label }))}
            />
            <Popover>
              <PopoverTrigger render={<Button variant="outline" size="sm" />}>
                <Filter /> Filtros{filterCount ? ` (${filterCount})` : ""}
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80">
                <AgendaFiltersPanel professionals={data?.professionals ?? []} resources={data?.resources ?? []} categories={categories.data ?? []} />
              </PopoverContent>
            </Popover>
            <Button variant="outline" size="sm" onClick={() => openBlockDialog({ start: anchor.toISOString() })}>
              <Lock /> <span className="hidden sm:inline">Bloquear</span>
            </Button>
            <Button size="sm" onClick={() => openCreate({})}>
              <CalendarPlus /> Nueva cita
            </Button>
          </div>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-auto" aria-busy={snapshot.isPending}>
          {snapshot.isError ? (
            <div className="p-4">
              <ErrorState message="No se pudo cargar la agenda." onRetry={() => snapshot.refetch()} />
            </div>
          ) : !data || !clients.data ? (
            <div className="flex flex-col gap-3 p-4">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-[480px] w-full" />
            </div>
          ) : view === "month" ? (
            <MonthView
              from={range.from}
              to={range.to}
              anchor={anchor}
              appointments={visibleAppointments}
              clients={clients.data}
              onOpen={openDetail}
              onPickDay={(d) => {
                setDate(d)
                setView("day")
              }}
            />
          ) : view === "list" ? (
            <ListView appointments={visibleAppointments} clients={clients.data} professionals={data.professionals} resources={data.resources} onOpen={openDetail} />
          ) : columns.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">No hay columnas para mostrar con los filtros actuales.</p>
          ) : (
            <div className={view === "week" ? "min-w-[760px]" : columns.length > 2 ? "min-w-[640px]" : undefined}>
              <TimeGrid
                columns={columns}
                appointments={visibleAppointments}
                blocks={data.timeBlocks}
                professionals={data.professionals}
                resources={data.resources}
                clients={clients.data}
                settings={data.settings}
                availability={data}
                scheduleProfessionals={visibleProfessionals}
                pendingMove={pendingMove}
                onSlotSelect={onSlotSelect}
                onOpen={openDetail}
                onMove={onMove}
                onBlockClick={setBlockToRemove}
              />
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={!!blockToRemove}
        onOpenChange={(o) => !o && setBlockToRemove(null)}
        title="¿Eliminar este bloqueo?"
        description={
          blockToRemove
            ? `${blockToRemove.reason || "Bloqueo"} · ${formatDateTime(blockToRemove.start)} – ${formatDateTime(blockToRemove.end)}. El horario volverá a estar disponible.`
            : ""
        }
        confirmLabel="Eliminar bloqueo"
        destructive
        pending={removeBlock.isPending}
        onConfirm={() => blockToRemove && removeBlock.mutate(blockToRemove.id)}
      />
    </div>
  )
}
