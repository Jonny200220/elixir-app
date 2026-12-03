"use client"

import { memo, useEffect, useMemo, useRef, useState } from "react"
import { isSameDay, isToday } from "date-fns"
import { Home, Lock } from "lucide-react"
import type { Appointment, BusinessSettings, Client, ID, Professional, Resource, TimeBlock, Weekday } from "@/types/domain"
import { checkAvailability, timeOnDate, type AvailabilityData } from "@/lib/domain/availability"
import { isEditable, STATUS_SHORT } from "@/lib/domain/appointment-status"
import { STATUS_CLASSES } from "@/components/shared/status-badge"
import { formatTime, fullName } from "@/lib/format"
import { cn } from "@/lib/utils"
import { layoutLanes } from "../utils"

export interface GridColumn {
  key: string
  label: string
  sublabel?: string
  date: Date
  /** Professional column (by-professional view). */
  professionalId?: ID
  /** Resource column (by-resource view); `null` = home visits column. */
  resourceId?: ID | null
  highlight?: boolean
}

export interface MoveRequest {
  appointmentId: ID
  start: Date
  durationMin: number
  professionalId?: ID
  resourceId?: ID | null
}

interface TimeGridProps {
  columns: GridColumn[]
  appointments: Appointment[]
  blocks: TimeBlock[]
  professionals: Professional[]
  resources: Resource[]
  clients: Client[]
  settings: BusinessSettings
  availability: AvailabilityData
  /** Professionals whose schedules shade day columns (respecting filters). */
  scheduleProfessionals: Professional[]
  pendingMove: MoveRequest | null
  onSlotSelect: (column: GridColumn, start: Date) => void
  onOpen: (appointmentId: ID) => void
  onMove: (request: MoveRequest) => void
  onBlockClick: (block: TimeBlock) => void
}

const PX_PER_MIN = 1.2
const MINUTE = 60_000
const DRAG_THRESHOLD = 4

const minutesOf = (time: string) => {
  const [h, m] = time.split(":").map(Number)
  return h * 60 + m
}

interface DragState {
  id: ID
  mode: "move" | "resize"
  originX: number
  originY: number
  originColumn: number
  baseStart: number
  baseDuration: number
  moved: boolean
  start: number
  duration: number
  column: number
}

function belongsToColumn(a: { professionalId: ID; resourceId: ID | null; start: string; modality: string }, col: GridColumn) {
  if (!isSameDay(new Date(a.start), col.date)) return false
  if (col.professionalId) return a.professionalId === col.professionalId
  if (col.resourceId !== undefined) return col.resourceId === null ? a.modality === "home" : a.resourceId === col.resourceId
  return true
}

function blockAppliesToColumn(b: TimeBlock, col: GridColumn, filteredProfessionalIds: Set<ID> | null) {
  const s = new Date(b.start)
  const e = new Date(b.end)
  const dayStart = new Date(col.date)
  dayStart.setHours(0, 0, 0, 0)
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * MINUTE)
  if (!(s < dayEnd && dayStart < e)) return false
  const global = !b.professionalId && !b.resourceId
  if (global) return true
  if (col.professionalId) return b.professionalId === col.professionalId
  if (col.resourceId !== undefined) return !!col.resourceId && b.resourceId === col.resourceId
  // Day/week columns: professional blocks only when that professional is the visible one.
  return !!b.professionalId && !!filteredProfessionalIds?.has(b.professionalId)
}

export const TimeGrid = memo(function TimeGrid({
  columns,
  appointments,
  blocks,
  professionals,
  resources,
  clients,
  settings,
  availability,
  scheduleProfessionals,
  pendingMove,
  onSlotSelect,
  onOpen,
  onMove,
  onBlockClick,
}: TimeGridProps) {
  const gridStartMin = minutesOf(settings.agendaStart)
  const gridEndMin = minutesOf(settings.agendaEnd)
  const totalMin = gridEndMin - gridStartMin
  const height = totalMin * PX_PER_MIN
  const snap = settings.slotMinutes
  const columnsRef = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<DragState | null>(null)
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    setNow(new Date())
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])

  const proById = useMemo(() => new Map(professionals.map((p) => [p.id, p])), [professionals])
  const resById = useMemo(() => new Map(resources.map((r) => [r.id, r])), [resources])
  const clientById = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients])
  const filteredPros = useMemo(
    () => (scheduleProfessionals.length === 1 ? new Set(scheduleProfessionals.map((p) => p.id)) : null),
    [scheduleProfessionals],
  )

  const hours = useMemo(() => {
    const list: number[] = []
    for (let m = Math.ceil(gridStartMin / 60) * 60; m < gridEndMin; m += 60) list.push(m)
    return list
  }, [gridStartMin, gridEndMin])

  const topFor = (date: Date) => (date.getHours() * 60 + date.getMinutes() - gridStartMin) * PX_PER_MIN

  /** Unavailable ranges (minutes from midnight) for the column background. */
  function offRanges(col: GridColumn): { start: number; end: number; kind: "off" | "break"; label?: string }[] {
    const weekday = col.date.getDay() as Weekday
    const pros = col.professionalId ? scheduleProfessionals.filter((p) => p.id === col.professionalId) : scheduleProfessionals
    if (pros.length === 0) return []
    const days = pros.map((p) => p.schedule[weekday]).filter((d) => d?.enabled)
    if (days.length === 0) return [{ start: gridStartMin, end: gridEndMin, kind: "off", label: "No laborable" }]
    const open = Math.min(...days.map((d) => minutesOf(d.start)))
    const close = Math.max(...days.map((d) => minutesOf(d.end)))
    const ranges: { start: number; end: number; kind: "off" | "break"; label?: string }[] = []
    if (open > gridStartMin) ranges.push({ start: gridStartMin, end: open, kind: "off" })
    if (close < gridEndMin) ranges.push({ start: close, end: gridEndMin, kind: "off" })
    // Breaks shown only when one professional defines the column.
    if (pros.length === 1) {
      for (const br of days[0].breaks) ranges.push({ start: minutesOf(br.start), end: minutesOf(br.end), kind: "break", label: br.label })
    }
    return ranges
  }

  function columnIndexAt(clientX: number): number {
    const el = columnsRef.current
    if (!el) return 0
    const rect = el.getBoundingClientRect()
    const w = rect.width / columns.length
    return Math.min(columns.length - 1, Math.max(0, Math.floor((clientX - rect.left) / w)))
  }

  function startDrag(e: React.PointerEvent, a: Appointment, mode: DragState["mode"], columnIndex: number) {
    if (!isEditable(a.status) || e.button !== 0) return
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    const start = new Date(a.start).getTime()
    const duration = Math.round((new Date(a.end).getTime() - start) / MINUTE)
    setDrag({
      id: a.id,
      mode,
      originX: e.clientX,
      originY: e.clientY,
      originColumn: columnIndex,
      baseStart: start,
      baseDuration: duration,
      moved: false,
      start,
      duration,
      column: columnIndex,
    })
  }

  function onDragMove(e: React.PointerEvent) {
    if (!drag) return
    const dx = e.clientX - drag.originX
    const dy = e.clientY - drag.originY
    const moved = drag.moved || Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD
    const deltaMin = Math.round(dy / PX_PER_MIN / snap) * snap
    if (drag.mode === "resize") {
      setDrag({ ...drag, moved, duration: Math.max(snap, drag.baseDuration + deltaMin) })
      return
    }
    const column = columnIndexAt(e.clientX)
    const dayShift = columns[column].date.getTime() - columns[drag.originColumn].date.getTime()
    const origin = new Date(drag.baseStart)
    const shiftedDay = new Date(origin.getTime() + dayShift)
    // Keep wall-clock time when moving across days (DST-safe).
    shiftedDay.setHours(origin.getHours(), origin.getMinutes(), 0, 0)
    setDrag({ ...drag, moved, column, start: shiftedDay.getTime() + deltaMin * MINUTE })
  }

  function endDrag(a: Appointment) {
    if (!drag) return
    const state = drag
    setDrag(null)
    if (!state.moved) {
      onOpen(a.id)
      return
    }
    const col = columns[state.column]
    const request: MoveRequest = { appointmentId: a.id, start: new Date(state.start), durationMin: state.duration }
    if (col.professionalId && col.professionalId !== a.professionalId) request.professionalId = col.professionalId
    if (col.resourceId !== undefined && col.resourceId !== a.resourceId) {
      request.resourceId = col.resourceId
    }
    if (request.start.getTime() === new Date(a.start).getTime() && state.duration === state.baseDuration && !request.professionalId && request.resourceId === undefined) {
      return
    }
    onMove(request)
  }

  function previewConflicts(a: Appointment, state: DragState): string | null {
    const col = columns[state.column]
    if (col.resourceId === null && a.modality !== "home") return "Las citas en estudio no pueden moverse a la columna de domicilio."
    if (col.resourceId && a.modality === "home") return "Las citas a domicilio no usan cabina."
    const conflicts = checkAvailability(availability, {
      appointmentId: a.id,
      professionalId: col.professionalId ?? a.professionalId,
      resourceId: a.modality === "home" ? null : col.resourceId !== undefined ? col.resourceId : a.resourceId,
      serviceId: a.serviceId,
      modality: a.modality,
      start: new Date(state.start),
      durationMin: state.duration,
      prepMin: a.prepMin,
      cleanupMin: a.cleanupMin,
      travelMin: a.travelMin,
    })
    return conflicts[0]?.message ?? null
  }

  function handleBackgroundClick(e: React.MouseEvent<HTMLDivElement>, col: GridColumn) {
    if (e.target !== e.currentTarget) return
    const rect = e.currentTarget.getBoundingClientRect()
    const minutes = gridStartMin + Math.floor((e.clientY - rect.top) / PX_PER_MIN / snap) * snap
    const start = new Date(col.date)
    start.setHours(0, minutes, 0, 0)
    onSlotSelect(col, start)
  }

  const nowTop = now ? topFor(now) : null

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      {/* Column headers */}
      <div className="sticky top-0 z-10 flex border-b bg-background">
        <div className="w-14 shrink-0" aria-hidden />
        <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}>
          {columns.map((col) => (
            <div key={col.key} className={cn("border-l px-2 py-2 text-center", col.highlight && "bg-secondary/60")}>
              <div className={cn("truncate text-sm font-medium", col.highlight && "text-primary")}>{col.label}</div>
              {col.sublabel ? <div className="truncate text-xs text-muted-foreground">{col.sublabel}</div> : null}
            </div>
          ))}
        </div>
      </div>

      <div className="flex">
        {/* Hour gutter */}
        <div className="relative w-14 shrink-0" style={{ height }} aria-hidden>
          {hours.map((m) => (
            <div key={m} className="absolute right-2 -translate-y-1/2 text-[11px] text-muted-foreground tabular-nums" style={{ top: (m - gridStartMin) * PX_PER_MIN }}>
              {String(Math.floor(m / 60)).padStart(2, "0")}:00
            </div>
          ))}
        </div>

        <div ref={columnsRef} className="grid flex-1" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}>
          {columns.map((col, colIndex) => {
            const colAppointments = appointments.filter((a) => belongsToColumn(a, col))
            const positioned = layoutLanes(colAppointments, (a) => ({
              start: new Date(a.start).getTime(),
              end: new Date(a.end).getTime(),
            }))
            const colBlocks = blocks.filter((b) => blockAppliesToColumn(b, col, filteredPros))
            return (
              <div
                key={col.key}
                role="presentation"
                className={cn("relative border-l", col.highlight && "bg-secondary/20")}
                style={{ height }}
                onClick={(e) => handleBackgroundClick(e, col)}
                title="Haz clic en un espacio libre para crear una cita"
              >
                {/* Hour lines */}
                {hours.map((m) => (
                  <div key={m} className="pointer-events-none absolute inset-x-0 border-t border-border/60" style={{ top: (m - gridStartMin) * PX_PER_MIN }} />
                ))}
                {/* Non-working time and breaks */}
                {offRanges(col).map((r, i) => (
                  <div
                    key={i}
                    className={cn(
                      "pointer-events-none absolute inset-x-0",
                      r.kind === "off" ? "bg-calendar-offhours" : "bg-hatch",
                    )}
                    style={{ top: (Math.max(r.start, gridStartMin) - gridStartMin) * PX_PER_MIN, height: (Math.min(r.end, gridEndMin) - Math.max(r.start, gridStartMin)) * PX_PER_MIN }}
                  >
                    {r.label ? <span className="absolute top-1 left-1 text-[10px] text-muted-foreground">{r.label}</span> : null}
                  </div>
                ))}
                {/* Time blocks */}
                {colBlocks.map((b) => {
                  const dayStart = new Date(col.date)
                  dayStart.setHours(0, 0, 0, 0)
                  const s = Math.max(new Date(b.start).getTime(), timeOnDate(col.date, settings.agendaStart).getTime())
                  const e = Math.min(new Date(b.end).getTime(), timeOnDate(col.date, settings.agendaEnd).getTime())
                  if (e <= s) return null
                  const pro = b.professionalId ? proById.get(b.professionalId) : null
                  const res = b.resourceId ? resById.get(b.resourceId) : null
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation()
                        onBlockClick(b)
                      }}
                      className="bg-hatch absolute inset-x-0.5 z-[1] overflow-hidden rounded-md border border-dashed border-muted-foreground/40 px-1.5 py-1 text-left text-[11px] text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      style={{ top: topFor(new Date(s)), height: Math.max(16, ((e - s) / MINUTE) * PX_PER_MIN) }}
                    >
                      <span className="flex items-center gap-1 font-medium">
                        <Lock className="size-3" aria-hidden /> {b.reason || "Bloqueado"}
                      </span>
                      <span className="block truncate">{pro ? pro.name : res ? res.name : "Todo el equipo"}</span>
                    </button>
                  )
                })}
                {/* Now indicator */}
                {now && isToday(col.date) && nowTop !== null && nowTop >= 0 && nowTop <= height ? (
                  <div className="pointer-events-none absolute inset-x-0 z-[3] flex items-center" style={{ top: nowTop }} aria-label="Hora actual">
                    <span className="-ml-1 size-2 rounded-full bg-calendar-now" />
                    <span className="h-px flex-1 bg-calendar-now" />
                  </div>
                ) : null}
                {/* Appointments */}
                {positioned.map(({ item: a, lane, lanes }) => {
                  const isDragging = drag?.id === a.id && drag.moved
                  const pending = pendingMove?.appointmentId === a.id
                  const start = new Date(a.start)
                  const duration = (new Date(a.end).getTime() - start.getTime()) / MINUTE
                  const client = clientById.get(a.clientId)
                  const pro = proById.get(a.professionalId)
                  const res = a.resourceId ? resById.get(a.resourceId) : null
                  const h = Math.max(20, duration * PX_PER_MIN)
                  const editable = isEditable(a.status)
                  return (
                    <div
                      key={a.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`${formatTime(start)} ${client ? fullName(client) : "Cliente"}, ${a.pricing.serviceName}, ${STATUS_SHORT[a.status]}`}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault()
                          onOpen(a.id)
                        }
                      }}
                      onPointerDown={(e) => startDrag(e, a, "move", colIndex)}
                      onPointerMove={onDragMove}
                      onPointerUp={() => (drag ? endDrag(a) : undefined)}
                      onPointerCancel={() => setDrag(null)}
                      onClick={(e) => {
                        e.stopPropagation()
                        if (!editable) onOpen(a.id)
                      }}
                      className={cn(
                        "group absolute z-[2] touch-none overflow-hidden rounded-md border border-l-4 px-1.5 py-0.5 text-left text-xs shadow-xs outline-none select-none focus-visible:ring-2 focus-visible:ring-ring",
                        STATUS_CLASSES[a.status],
                        editable ? "cursor-grab active:cursor-grabbing" : "cursor-pointer opacity-75",
                        (isDragging || pending) && "opacity-40",
                      )}
                      style={{
                        top: topFor(start),
                        height: h,
                        left: `calc(${(lane / lanes) * 100}% + 2px)`,
                        width: `calc(${100 / lanes}% - 4px)`,
                        borderLeftColor: pro?.color,
                      }}
                    >
                      <div className="flex items-center gap-1 font-semibold">
                        <span className="tabular-nums">{formatTime(start)}</span>
                        {a.modality === "home" ? <Home className="size-3 shrink-0" aria-label="A domicilio" /> : null}
                        <span className="truncate">{client ? fullName(client) : "Cliente"}</span>
                      </div>
                      {h >= 36 ? <div className="truncate">{a.pricing.serviceName}{a.pricing.variantName ? ` · ${a.pricing.variantName}` : ""}</div> : null}
                      {h >= 56 ? (
                        <div className="truncate opacity-80">
                          {pro?.name}
                          {res ? ` · ${res.name}` : a.modality === "home" ? " · Domicilio" : ""}
                        </div>
                      ) : null}
                      {h >= 72 ? <div className="truncate font-medium">{STATUS_SHORT[a.status]}</div> : null}
                      {editable ? (
                        <div
                          role="separator"
                          aria-label="Cambiar duración"
                          onPointerDown={(e) => startDrag(e, a, "resize", colIndex)}
                          className="absolute inset-x-0 bottom-0 h-2 cursor-ns-resize opacity-0 group-hover:opacity-100"
                        >
                          <div className="mx-auto mt-0.5 h-1 w-6 rounded-full bg-current/40" />
                        </div>
                      ) : null}
                    </div>
                  )
                })}
                {/* Drag ghost */}
                {drag && drag.moved && drag.column === colIndex
                  ? (() => {
                      const a = appointments.find((x) => x.id === drag.id)
                      if (!a) return null
                      const conflict = previewConflicts(a, drag)
                      const s = new Date(drag.start)
                      return (
                        <div
                          className={cn(
                            "pointer-events-none absolute inset-x-1 z-[4] rounded-md border-2 px-1.5 py-0.5 text-xs font-medium shadow-md",
                            conflict ? "border-destructive bg-destructive/10 text-destructive" : "border-primary bg-primary/10 text-primary",
                          )}
                          style={{ top: topFor(s), height: Math.max(20, drag.duration * PX_PER_MIN) }}
                        >
                          {formatTime(s)}–{formatTime(new Date(drag.start + drag.duration * MINUTE))}
                          <div className="line-clamp-3 font-normal">{conflict ?? "Suelta para guardar"}</div>
                        </div>
                      )
                    })()
                  : null}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
})
