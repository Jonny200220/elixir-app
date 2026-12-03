"use client"

import { useState } from "react"
import type { TimeBlockKind } from "@/types/domain"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { SimpleSelect } from "@/components/shared/simple-select"
import { overlaps } from "@/lib/domain/availability"
import { formatTime, fromDateTimeInputs, toDateInput } from "@/lib/format"
import { errorMessage, useAvailabilitySnapshot, useDemoMutation } from "@/lib/queries"
import { api } from "@/mocks/repositories"
import { useUIStore } from "@/stores/ui-store"

const KINDS: { value: TimeBlockKind; label: string }[] = [
  { value: "block", label: "Bloqueo de horario" },
  { value: "break", label: "Descanso" },
  { value: "day_off", label: "Día no laborable" },
  { value: "vacation", label: "Vacaciones" },
  { value: "maintenance", label: "Mantenimiento de recurso" },
  { value: "cleaning", label: "Limpieza de recurso" },
]

function BlockForm({ defaults, onDone }: { defaults: NonNullable<ReturnType<typeof useUIStore.getState>["blockDialog"]>; onDone: () => void }) {
  const snapshot = useAvailabilitySnapshot()
  const start = defaults.start ? new Date(defaults.start) : new Date()
  const [kind, setKind] = useState<TimeBlockKind>(defaults.resourceId ? "maintenance" : "block")
  const [professionalId, setProfessionalId] = useState(defaults.professionalId ?? "all")
  const [resourceId, setResourceId] = useState(defaults.resourceId ?? "none")
  const [date, setDate] = useState(toDateInput(start))
  const [endDate, setEndDate] = useState(toDateInput(start))
  const [allDay, setAllDay] = useState(false)
  const [from, setFrom] = useState("14:00")
  const [to, setTo] = useState("15:00")
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)

  const resourceKind = kind === "maintenance" || kind === "cleaning"
  const wholeDays = allDay || kind === "day_off" || kind === "vacation"
  const startAt = fromDateTimeInputs(date, wholeDays ? "00:00" : from)
  const endAt = wholeDays ? new Date(fromDateTimeInputs(endDate, "00:00").getTime() + 24 * 3_600_000) : fromDateTimeInputs(date, to)
  const validRange = !Number.isNaN(startAt.getTime()) && !Number.isNaN(endAt.getTime()) && endAt > startAt
  const needsResource = resourceKind && resourceId === "none"

  const affected = validRange
    ? (snapshot.data?.appointments ?? []).filter(
        (a) =>
          a.status !== "cancelled" &&
          overlaps({ start: new Date(a.start).getTime(), end: new Date(a.end).getTime() }, { start: startAt.getTime(), end: endAt.getTime() }) &&
          (resourceKind ? a.resourceId === resourceId : professionalId === "all" || a.professionalId === professionalId),
      )
    : []

  const create = useDemoMutation(
    () =>
      api.timeBlocks.create({
        kind,
        professionalId: resourceKind || professionalId === "all" ? null : professionalId,
        resourceId: resourceKind ? resourceId : null,
        start: startAt.toISOString(),
        end: endAt.toISOString(),
        reason: reason.trim() || KINDS.find((k) => k.value === kind)!.label,
      }),
    { success: "Horario bloqueado.", silentError: true, onSuccess: onDone, onError: (e) => setError(errorMessage(e)) },
  )

  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        if (validRange && !needsResource) create.mutate()
      }}
    >
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label htmlFor="blk-kind">Tipo</Label>
        <SimpleSelect id="blk-kind" value={kind} onValueChange={(v) => setKind(v as TimeBlockKind)} options={KINDS} />
      </div>
      {resourceKind ? (
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="blk-res">Recurso</Label>
          <SimpleSelect
            id="blk-res"
            value={resourceId}
            onValueChange={setResourceId}
            invalid={needsResource}
            options={[{ value: "none", label: "Selecciona un recurso" }, ...(snapshot.data?.resources ?? []).map((r) => ({ value: r.id, label: r.name }))]}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="blk-pro">Profesional</Label>
          <SimpleSelect
            id="blk-pro"
            value={professionalId}
            onValueChange={setProfessionalId}
            options={[{ value: "all", label: "Todo el equipo" }, ...(snapshot.data?.professionals ?? []).map((p) => ({ value: p.id, label: p.name }))]}
          />
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="blk-date">{wholeDays ? "Desde" : "Fecha"}</Label>
        <Input id="blk-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      {wholeDays ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="blk-end-date">Hasta (inclusive)</Label>
          <Input id="blk-end-date" type="date" value={endDate} min={date} onChange={(e) => setEndDate(e.target.value)} />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="blk-from">De</Label>
            <Input id="blk-from" type="time" step={300} value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="blk-to">A</Label>
            <Input id="blk-to" type="time" step={300} value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
      )}
      {kind === "block" || kind === "break" || resourceKind ? (
        <div className="flex items-center gap-2 sm:col-span-2">
          <Checkbox id="blk-allday" checked={allDay} onCheckedChange={(c) => setAllDay(c)} />
          <Label htmlFor="blk-allday" className="font-normal">
            Día(s) completo(s)
          </Label>
        </div>
      ) : null}
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label htmlFor="blk-reason">Motivo</Label>
        <Input id="blk-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ej. Capacitación, comida, mantenimiento" />
      </div>
      {!validRange ? <p className="text-xs text-destructive sm:col-span-2">La hora de fin debe ser posterior al inicio.</p> : null}
      {affected.length > 0 ? (
        <div role="alert" className="rounded-xl border border-status-pending-foreground/30 bg-status-pending p-3 text-xs text-status-pending-foreground sm:col-span-2">
          Hay {affected.length} cita(s) activa(s) en este horario. El bloqueo no las cancela; reprográmalas si es necesario:
          <ul className="mt-1 list-disc pl-4">
            {affected.slice(0, 5).map((a) => (
              <li key={a.id}>
                {a.folio} · {formatTime(a.start)} · {a.pricing.serviceName}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="text-xs text-destructive sm:col-span-2">
          {error}
        </p>
      ) : null}
      <DialogFooter className="sm:col-span-2">
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!validRange || needsResource || create.isPending}>
          {create.isPending ? "Guardando…" : "Bloquear"}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function TimeBlockDialog() {
  const blockDialog = useUIStore((s) => s.blockDialog)
  const close = useUIStore((s) => s.closeBlockDialog)
  return (
    <Dialog open={!!blockDialog} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl">Bloquear horario</DialogTitle>
          <DialogDescription>Registra bloqueos, descansos, días no laborables, vacaciones o mantenimiento. Se respetan en la agenda y en el portal de reservas.</DialogDescription>
        </DialogHeader>
        {blockDialog ? <BlockForm key={JSON.stringify(blockDialog)} defaults={blockDialog} onDone={close} /> : null}
      </DialogContent>
    </Dialog>
  )
}
