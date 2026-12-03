"use client"

import { useState } from "react"
import { Plus, Trash2 } from "lucide-react"
import type { AppointmentModality, Professional, ProfessionalSchedule, ScheduleDay, Service, Weekday } from "@/types/domain"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { api } from "@/mocks/repositories"
import { useDemoMutation } from "@/lib/queries"
import { initials as toInitials } from "@/lib/format"
import { MODALITY_LABEL } from "@/lib/domain/appointment-status"
import { ChoiceList, FormField, invalidProps, parseInteger } from "@/features/services/components/form-bits"
import { syncServicesForProfessional } from "@/features/services/lib/relations"
import { validateSchedule, WEEKDAY_LABEL, WEEKDAYS } from "../lib/schedule"

const DEFAULT_DAY: ScheduleDay = { enabled: true, start: "10:00", end: "19:00", breaks: [] }

function defaultSchedule(): ProfessionalSchedule {
  return {
    0: { ...DEFAULT_DAY, enabled: false, breaks: [] },
    1: { ...DEFAULT_DAY, breaks: [{ start: "14:00", end: "15:00", label: "Comida" }] },
    2: { ...DEFAULT_DAY, breaks: [{ start: "14:00", end: "15:00", label: "Comida" }] },
    3: { ...DEFAULT_DAY, breaks: [{ start: "14:00", end: "15:00", label: "Comida" }] },
    4: { ...DEFAULT_DAY, breaks: [{ start: "14:00", end: "15:00", label: "Comida" }] },
    5: { ...DEFAULT_DAY, breaks: [{ start: "14:00", end: "15:00", label: "Comida" }] },
    6: { enabled: true, start: "10:00", end: "15:00", breaks: [] },
  }
}

interface Draft {
  name: string
  initials: string
  color: string
  specialties: string
  serviceIds: string[]
  modalities: string[]
  commission: string
  active: boolean
  schedule: ProfessionalSchedule
}
type Errors = Partial<Record<Exclude<keyof Draft, "schedule">, string>> & { schedule?: Partial<Record<Weekday, string>> }

export function ProfessionalFormDialog({
  open,
  onOpenChange,
  professional,
  services,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  professional: Professional | null
  services: Service[]
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        {open ? (
          <ProfessionalForm key={professional?.id ?? "new"} professional={professional} services={services} onDone={() => onOpenChange(false)} />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function ProfessionalForm({ professional, services, onDone }: { professional: Professional | null; services: Service[]; onDone: () => void }) {
  const [draft, setDraft] = useState<Draft>(() => ({
    name: professional?.name ?? "",
    initials: professional?.initials ?? "",
    color: professional?.color ?? "#591E3E",
    specialties: professional?.specialties.join(", ") ?? "",
    serviceIds: professional?.serviceIds ?? [],
    modalities: professional?.modalities ?? ["studio"],
    commission: String(professional?.commissionPercent ?? 30),
    active: professional?.active ?? true,
    schedule: structuredClone(professional?.schedule ?? defaultSchedule()),
  }))
  const [errors, setErrors] = useState<Errors>({})
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const setDay = (d: Weekday, patch: Partial<ScheduleDay>) =>
    setDraft((x) => ({ ...x, schedule: { ...x.schedule, [d]: { ...x.schedule[d], ...patch } } }))

  const save = useDemoMutation(
    async (value: Omit<Professional, "id">) => {
      const saved = professional ? await api.professionals.update(professional.id, value) : await api.professionals.create(value)
      await syncServicesForProfessional(saved.id, value.serviceIds, services)
      return saved
    },
    { success: professional ? "Profesional actualizada." : "Profesional registrada.", onSuccess: onDone },
  )

  const onSubmit = (ev: React.FormEvent) => {
    ev.preventDefault()
    const e: Errors = {}
    if (!draft.name.trim()) e.name = "Escribe el nombre."
    const ini = (draft.initials.trim() || toInitials(draft.name)).toUpperCase()
    if (draft.name.trim() && !/^[A-ZÁÉÍÓÚÑ]{1,3}$/.test(ini)) e.initials = "Usa de 1 a 3 letras."
    if (!/^#[0-9a-fA-F]{6}$/.test(draft.color)) e.color = "Elige un color válido."
    const commission = parseInteger(draft.commission)
    if (Number.isNaN(commission) || commission > 100) e.commission = "La comisión debe estar entre 0 y 100 %."
    if (draft.modalities.length === 0) e.modalities = "Selecciona al menos una modalidad."
    const scheduleErrors = validateSchedule(draft.schedule)
    if (Object.keys(scheduleErrors).length > 0) e.schedule = scheduleErrors
    setErrors(e)
    if (Object.keys(e).length > 0) return
    save.mutate({
      name: draft.name.trim(),
      initials: ini,
      color: draft.color,
      specialties: [...new Set(draft.specialties.split(",").map((s) => s.trim()).filter(Boolean))],
      serviceIds: draft.serviceIds,
      modalities: draft.modalities as AppointmentModality[],
      commissionPercent: commission,
      active: draft.active,
      schedule: draft.schedule,
    })
  }

  const previewInitials = (draft.initials.trim() || toInitials(draft.name) || "?").toUpperCase()

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>{professional ? "Editar profesional" : "Nueva profesional"}</DialogTitle>
        <DialogDescription>Horario semanal, descansos y tratamientos que puede realizar.</DialogDescription>
      </DialogHeader>

      <div className="grid gap-4 sm:grid-cols-[auto_1fr_6rem_6rem]">
        <span
          aria-hidden
          className="flex size-12 items-center justify-center self-end rounded-full text-base font-semibold text-white"
          style={{ backgroundColor: draft.color }}
        >
          {previewInitials}
        </span>
        <FormField id="pro-name" label="Nombre" error={errors.name}>
          <Input {...invalidProps("pro-name", errors.name)} value={draft.name} onChange={(e) => set("name", e.target.value)} />
        </FormField>
        <FormField id="pro-initials" label="Iniciales" error={errors.initials}>
          <Input
            {...invalidProps("pro-initials", errors.initials)}
            maxLength={3}
            placeholder={toInitials(draft.name)}
            value={draft.initials}
            onChange={(e) => set("initials", e.target.value)}
          />
        </FormField>
        <FormField id="pro-color" label="Color" error={errors.color}>
          <Input {...invalidProps("pro-color", errors.color)} type="color" className="p-1" value={draft.color} onChange={(e) => set("color", e.target.value)} />
        </FormField>
        <FormField id="pro-specialties" label="Especialidades" hint="Separadas por comas" className="sm:col-span-3">
          <Input id="pro-specialties" value={draft.specialties} onChange={(e) => set("specialties", e.target.value)} />
        </FormField>
        <FormField id="pro-commission" label="Comisión (%)" error={errors.commission}>
          <Input {...invalidProps("pro-commission", errors.commission)} inputMode="numeric" value={draft.commission} onChange={(e) => set("commission", e.target.value)} />
        </FormField>
      </div>

      <ChoiceList
        legend="Tratamientos autorizados"
        options={services.map((s) => ({ value: s.id, label: s.name, hint: s.active ? undefined : "Inactivo" }))}
        value={draft.serviceIds}
        onChange={(v) => set("serviceIds", v)}
        emptyText="No hay tratamientos en el catálogo."
        columns={3}
      />
      <ChoiceList
        legend="Modalidades"
        options={(Object.keys(MODALITY_LABEL) as AppointmentModality[]).map((m) => ({ value: m, label: MODALITY_LABEL[m] }))}
        value={draft.modalities}
        onChange={(v) => set("modalities", v)}
        error={errors.modalities}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-medium">Horario semanal</legend>
        {WEEKDAYS.map((d) => {
          const day = draft.schedule[d]
          const err = errors.schedule?.[d]
          return (
            <div key={d} className="flex flex-col gap-2 rounded-xl border p-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex w-32 items-center gap-2 text-sm font-medium">
                  <Switch checked={day.enabled} onCheckedChange={(c) => setDay(d, { enabled: c })} />
                  {WEEKDAY_LABEL[d]}
                </label>
                {day.enabled ? (
                  <>
                    <div className="flex items-center gap-2">
                      <Label htmlFor={`day-${d}-start`} className="sr-only">
                        Entrada {WEEKDAY_LABEL[d]}
                      </Label>
                      <Input id={`day-${d}-start`} type="time" className="w-28" aria-invalid={err ? true : undefined} value={day.start} onChange={(e) => setDay(d, { start: e.target.value })} />
                      <span className="text-muted-foreground">a</span>
                      <Label htmlFor={`day-${d}-end`} className="sr-only">
                        Salida {WEEKDAY_LABEL[d]}
                      </Label>
                      <Input id={`day-${d}-end`} type="time" className="w-28" aria-invalid={err ? true : undefined} value={day.end} onChange={(e) => setDay(d, { end: e.target.value })} />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="sm:ml-auto"
                      onClick={() => setDay(d, { breaks: [...day.breaks, { start: "14:00", end: "15:00", label: "Comida" }] })}
                    >
                      <Plus data-icon="inline-start" /> Descanso
                    </Button>
                  </>
                ) : (
                  <span className="text-sm text-muted-foreground">Día libre</span>
                )}
              </div>
              {day.enabled && day.breaks.length > 0 ? (
                <ul className="flex flex-col gap-2 pl-0 sm:pl-35">
                  {day.breaks.map((b, i) => {
                    const updateBreak = (patch: Partial<typeof b>) =>
                      setDay(d, { breaks: day.breaks.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
                    return (
                      <li key={i} className="flex flex-wrap items-center gap-2">
                        <Input
                          aria-label={`Nombre del descanso ${i + 1} del ${WEEKDAY_LABEL[d]}`}
                          className="w-32"
                          value={b.label}
                          onChange={(e) => updateBreak({ label: e.target.value })}
                        />
                        <Input
                          aria-label={`Inicio del descanso ${i + 1} del ${WEEKDAY_LABEL[d]}`}
                          type="time"
                          className="w-28"
                          value={b.start}
                          onChange={(e) => updateBreak({ start: e.target.value })}
                        />
                        <span className="text-muted-foreground">a</span>
                        <Input
                          aria-label={`Fin del descanso ${i + 1} del ${WEEKDAY_LABEL[d]}`}
                          type="time"
                          className="w-28"
                          value={b.end}
                          onChange={(e) => updateBreak({ end: e.target.value })}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Quitar descanso ${i + 1} del ${WEEKDAY_LABEL[d]}`}
                          onClick={() => setDay(d, { breaks: day.breaks.filter((_, j) => j !== i) })}
                        >
                          <Trash2 />
                        </Button>
                      </li>
                    )
                  })}
                </ul>
              ) : null}
              {err ? (
                <p role="alert" className="text-xs text-destructive">
                  {err}
                </p>
              ) : null}
            </div>
          )
        })}
      </fieldset>

      <label className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm">
        <span>
          Activa
          <span className="block text-xs text-muted-foreground">Una profesional inactiva no recibe nuevas citas.</span>
        </span>
        <Switch checked={draft.active} onCheckedChange={(c) => set("active", c)} />
      </label>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Guardando…" : professional ? "Guardar cambios" : "Registrar profesional"}
        </Button>
      </DialogFooter>
    </form>
  )
}
