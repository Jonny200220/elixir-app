"use client"

import { useState } from "react"
import { CalendarOff, Pencil, Plus, Trash2, UserRound } from "lucide-react"
import { subDays } from "date-fns"
import type { Professional, TimeBlock } from "@/types/domain"
import { PageContainer, PageHeader } from "@/components/shared/page-header"
import { EmptyState, ErrorState } from "@/components/shared/empty-state"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { api } from "@/mocks/repositories"
import { useDemoMutation, useProfessionals, useServices, useTimeBlocks } from "@/lib/queries"
import { formatDate } from "@/lib/format"
import { MODALITY_LABEL } from "@/lib/domain/appointment-status"
import { WEEKDAY_SHORT, WEEKDAYS } from "../lib/schedule"
import { ProfessionalFormDialog } from "./professional-form-dialog"
import { TIME_OFF_LABEL, TimeOffDialog } from "./time-off-dialog"

const isTimeOff = (b: TimeBlock): b is TimeBlock & { kind: "vacation" | "day_off" } => b.kind === "vacation" || b.kind === "day_off"

function rangeLabel(b: TimeBlock) {
  // Whole-day blocks end at 00:00 of the following day.
  const start = new Date(b.start)
  const lastDay = subDays(new Date(b.end), 1)
  const same = lastDay <= start || formatDate(start, "yyyy-MM-dd") === formatDate(lastDay, "yyyy-MM-dd")
  return same ? formatDate(start, "EEE d MMM yyyy") : `${formatDate(start, "d MMM")} – ${formatDate(lastDay, "d MMM yyyy")}`
}

export function ProfessionalsPage() {
  const [now] = useState(() => new Date().toISOString())
  const professionals = useProfessionals()
  const services = useServices()
  const blocks = useTimeBlocks()
  const [editing, setEditing] = useState<Professional | "new" | null>(null)
  const [timeOffFor, setTimeOffFor] = useState<Professional | null>(null)
  const [removing, setRemoving] = useState<TimeBlock | null>(null)

  const remove = useDemoMutation((id: string) => api.timeBlocks.remove(id), {
    success: "Ausencia eliminada.",
    onSuccess: () => setRemoving(null),
  })

  const serviceName = new Map((services.data ?? []).map((s) => [s.id, s.name]))
  const list = [...(professionals.data ?? [])].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, "es"))

  return (
    <PageContainer>
      <PageHeader
        title="Profesionales"
        description="Equipo, horarios semanales, descansos, ausencias y tratamientos autorizados."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus data-icon="inline-start" /> Nueva profesional
          </Button>
        }
      />

      {professionals.error ? (
        <ErrorState message="No se pudo cargar el equipo." onRetry={() => void professionals.refetch()} />
      ) : professionals.isPending ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      ) : list.length === 0 ? (
        <EmptyState
          icon={UserRound}
          title="Sin profesionales"
          description="Registra a la primera profesional para poder agendar."
          action={
            <Button variant="outline" onClick={() => setEditing("new")}>
              <Plus data-icon="inline-start" /> Nueva profesional
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {list.map((p) => {
            const timeOff = (blocks.data ?? [])
              .filter(isTimeOff)
              .filter((b) => (b.professionalId === p.id || b.professionalId === null) && b.end > now)
              .sort((a, b) => a.start.localeCompare(b.start))
            return (
              <Card key={p.id} className={p.active ? undefined : "opacity-75"}>
                <CardHeader>
                  <div className="flex items-start gap-3">
                    <span
                      aria-hidden
                      className="flex size-12 shrink-0 items-center justify-center rounded-full text-base font-semibold text-white"
                      style={{ backgroundColor: p.color }}
                    >
                      {p.initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-heading text-lg font-semibold">{p.name}</h2>
                      <p className="text-sm text-muted-foreground">{p.specialties.join(" · ") || "Sin especialidades"}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        <Badge variant={p.active ? "secondary" : "outline"}>{p.active ? "Activa" : "Inactiva"}</Badge>
                        {p.modalities.map((m) => (
                          <Badge key={m} variant="outline">
                            {MODALITY_LABEL[m]}
                          </Badge>
                        ))}
                        <Badge variant="outline">Comisión {p.commissionPercent} %</Badge>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-col gap-4 text-sm">
                  <section aria-label={`Horario de ${p.name}`}>
                    <h3 className="mb-1.5 text-xs font-medium text-muted-foreground uppercase">Horario semanal</h3>
                    <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                      {WEEKDAYS.map((d) => {
                        const day = p.schedule[d]
                        return (
                          <li key={d} className="flex gap-2">
                            <span className="w-9 font-medium">{WEEKDAY_SHORT[d]}</span>
                            {day.enabled ? (
                              <span className="tabular-nums">
                                {day.start}–{day.end}
                                {day.breaks.length > 0 ? (
                                  <span className="text-muted-foreground">
                                    {" "}
                                    ({day.breaks.map((b) => `${b.label} ${b.start}–${b.end}`).join(", ")})
                                  </span>
                                ) : null}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">Libre</span>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                  <section>
                    <h3 className="mb-1.5 text-xs font-medium text-muted-foreground uppercase">Tratamientos autorizados ({p.serviceIds.length})</h3>
                    <p className="text-muted-foreground">
                      {p.serviceIds.length ? p.serviceIds.map((id) => serviceName.get(id) ?? "Tratamiento eliminado").join(", ") : "Ninguno"}
                    </p>
                  </section>
                  <section>
                    <h3 className="mb-1.5 text-xs font-medium text-muted-foreground uppercase">Vacaciones y días libres</h3>
                    {blocks.isPending ? (
                      <Skeleton className="h-8" />
                    ) : timeOff.length === 0 ? (
                      <p className="text-muted-foreground">Sin ausencias próximas.</p>
                    ) : (
                      <ul className="flex flex-col gap-1.5">
                        {timeOff.map((b) => (
                          <li key={b.id} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5">
                            <span>
                              <span className="font-medium">{TIME_OFF_LABEL[b.kind]}</span> · {rangeLabel(b)}
                              {b.professionalId === null ? <span className="text-muted-foreground"> · todo el equipo</span> : null}
                              {b.reason && b.reason !== TIME_OFF_LABEL[b.kind] ? <span className="block text-xs text-muted-foreground">{b.reason}</span> : null}
                            </span>
                            <Button variant="ghost" size="icon-sm" aria-label={`Eliminar ausencia del ${rangeLabel(b)}`} onClick={() => setRemoving(b)}>
                              <Trash2 />
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </CardContent>
                <CardFooter className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => setEditing(p)}>
                    <Pencil data-icon="inline-start" /> Editar
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setTimeOffFor(p)}>
                    <CalendarOff data-icon="inline-start" /> Registrar ausencia
                  </Button>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      )}

      <ProfessionalFormDialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        professional={editing === "new" ? null : editing}
        services={services.data ?? []}
      />
      <TimeOffDialog professional={timeOffFor} onOpenChange={(o) => !o && setTimeOffFor(null)} />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="¿Eliminar ausencia?"
        description="La profesional volverá a tener disponibilidad en esas fechas según su horario semanal."
        confirmLabel="Eliminar"
        destructive
        pending={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id)}
      />
    </PageContainer>
  )
}
