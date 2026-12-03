"use client"

import { useState } from "react"
import type { Resource, ResourceType } from "@/types/domain"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { api } from "@/mocks/repositories"
import { useDemoMutation } from "@/lib/queries"
import { fromDateTimeInputs, toDateInput } from "@/lib/format"
import { FormField, invalidProps, parseInteger } from "@/features/services/components/form-bits"

export const RESOURCE_TYPE_LABEL: Record<ResourceType, string> = {
  cabin: "Cabina",
  bed: "Camilla",
  equipment: "Equipo",
  shared: "Compartido",
}

type BlockKind = "maintenance" | "cleaning"
export const RESOURCE_BLOCK_LABEL: Record<BlockKind, string> = { maintenance: "Mantenimiento", cleaning: "Limpieza" }

export function ResourceFormDialog({
  open,
  onOpenChange,
  resource,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  resource: Resource | null
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        {open ? <ResourceForm key={resource?.id ?? "new"} resource={resource} onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function ResourceForm({ resource, onDone }: { resource: Resource | null; onDone: () => void }) {
  const [name, setName] = useState(resource?.name ?? "")
  const [type, setType] = useState<ResourceType>(resource?.type ?? "cabin")
  const [exclusive, setExclusive] = useState(resource?.exclusive ?? true)
  const [capacity, setCapacity] = useState(String(resource?.capacity ?? 1))
  const [active, setActive] = useState(resource?.active ?? true)
  const [notes, setNotes] = useState(resource?.notes ?? "")
  const [errors, setErrors] = useState<{ name?: string; capacity?: string }>({})

  const save = useDemoMutation(
    (value: Omit<Resource, "id">) => (resource ? api.resources.update(resource.id, value) : api.resources.create(value)),
    { success: resource ? "Recurso actualizado." : "Recurso registrado.", onSuccess: onDone },
  )

  const onSubmit = (ev: React.FormEvent) => {
    ev.preventDefault()
    const e: typeof errors = {}
    if (!name.trim()) e.name = "Escribe el nombre."
    const cap = parseInteger(capacity)
    if (Number.isNaN(cap) || cap < 1 || cap > 20) e.capacity = "La capacidad debe estar entre 1 y 20."
    else if (exclusive && cap !== 1) e.capacity = "Un recurso exclusivo tiene capacidad 1."
    setErrors(e)
    if (Object.keys(e).length === 0) save.mutate({ name: name.trim(), type, exclusive, capacity: cap, active, notes: notes.trim() })
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>{resource ? "Editar recurso" : "Nuevo recurso"}</DialogTitle>
        <DialogDescription>Cabinas, camillas y equipos que la agenda reserva por cita en estudio.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="res-name" label="Nombre" error={errors.name} className="sm:col-span-2">
          <Input {...invalidProps("res-name", errors.name)} value={name} onChange={(e) => setName(e.target.value)} />
        </FormField>
        <FormField id="res-type" label="Tipo">
          <Select items={RESOURCE_TYPE_LABEL} value={type} onValueChange={(v) => setType((v as ResourceType) ?? "cabin")}>
            <SelectTrigger id="res-type" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(RESOURCE_TYPE_LABEL) as ResourceType[]).map((t) => (
                <SelectItem key={t} value={t}>
                  {RESOURCE_TYPE_LABEL[t]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField id="res-capacity" label="Capacidad" error={errors.capacity}>
          <Input {...invalidProps("res-capacity", errors.capacity)} inputMode="numeric" value={capacity} onChange={(e) => setCapacity(e.target.value)} />
        </FormField>
        <label className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm">
          <span>
            Exclusivo
            <span className="block text-xs text-muted-foreground">Una cita a la vez.</span>
          </span>
          <Switch
            checked={exclusive}
            onCheckedChange={(c) => {
              setExclusive(c)
              if (c) setCapacity("1")
            }}
          />
        </label>
        <label className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm">
          <span>
            Activo
            <span className="block text-xs text-muted-foreground">Disponible para nuevas citas.</span>
          </span>
          <Switch checked={active} onCheckedChange={setActive} />
        </label>
        <FormField id="res-notes" label="Notas" className="sm:col-span-2">
          <Textarea id="res-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </FormField>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Guardando…" : resource ? "Guardar cambios" : "Registrar recurso"}
        </Button>
      </DialogFooter>
    </form>
  )
}

/** Maintenance or cleaning window for a single resource. */
export function ResourceBlockDialog({ resource, onOpenChange }: { resource: Resource | null; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={resource !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {resource ? <ResourceBlockForm key={resource.id} resource={resource} onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function ResourceBlockForm({ resource, onDone }: { resource: Resource; onDone: () => void }) {
  const [today] = useState(() => toDateInput(new Date()))
  const [kind, setKind] = useState<BlockKind>("maintenance")
  const [date, setDate] = useState(today)
  const [start, setStart] = useState("09:00")
  const [end, setEnd] = useState("10:00")
  const [reason, setReason] = useState("")
  const [errors, setErrors] = useState<{ date?: string; end?: string }>({})

  const save = useDemoMutation(
    () =>
      api.timeBlocks.create({
        kind,
        professionalId: null,
        resourceId: resource.id,
        start: fromDateTimeInputs(date, start).toISOString(),
        end: fromDateTimeInputs(date, end).toISOString(),
        reason: reason.trim() || RESOURCE_BLOCK_LABEL[kind],
      }),
    { success: `${RESOURCE_BLOCK_LABEL[kind]} programado en ${resource.name}.`, onSuccess: onDone },
  )

  const onSubmit = (ev: React.FormEvent) => {
    ev.preventDefault()
    const e: typeof errors = {}
    if (!date) e.date = "Elige la fecha."
    if (!start || !end || end <= start) e.end = "La hora de fin debe ser posterior al inicio."
    setErrors(e)
    if (Object.keys(e).length === 0) save.mutate()
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>Bloquear {resource.name}</DialogTitle>
        <DialogDescription>Durante el bloqueo la agenda no asignará este recurso. Las citas existentes no se modifican.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="blk-kind" label="Motivo del bloqueo">
          <Select items={RESOURCE_BLOCK_LABEL} value={kind} onValueChange={(v) => setKind((v as BlockKind) ?? "maintenance")}>
            <SelectTrigger id="blk-kind" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(RESOURCE_BLOCK_LABEL) as BlockKind[]).map((k) => (
                <SelectItem key={k} value={k}>
                  {RESOURCE_BLOCK_LABEL[k]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField id="blk-date" label="Fecha" error={errors.date}>
          <Input {...invalidProps("blk-date", errors.date)} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </FormField>
        <FormField id="blk-start" label="Inicio">
          <Input id="blk-start" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        </FormField>
        <FormField id="blk-end" label="Fin" error={errors.end}>
          <Input {...invalidProps("blk-end", errors.end)} type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
        </FormField>
        <FormField id="blk-reason" label="Nota (opcional)" className="sm:col-span-2">
          <Input id="blk-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
        </FormField>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Guardando…" : "Programar bloqueo"}
        </Button>
      </DialogFooter>
    </form>
  )
}
