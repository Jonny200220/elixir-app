"use client"

import { useState } from "react"
import { addDays } from "date-fns"
import type { Professional } from "@/types/domain"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { api } from "@/mocks/repositories"
import { useDemoMutation } from "@/lib/queries"
import { fromDateTimeInputs, toDateInput } from "@/lib/format"
import { FormField, invalidProps } from "@/features/services/components/form-bits"

type Kind = "vacation" | "day_off"
export const TIME_OFF_LABEL: Record<Kind, string> = { vacation: "Vacaciones", day_off: "Día libre" }

/** Registers whole-day absences (vacation or day off) as time blocks for one professional. */
export function TimeOffDialog({ professional, onOpenChange }: { professional: Professional | null; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={professional !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {professional ? <TimeOffForm key={professional.id} professional={professional} onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function TimeOffForm({ professional, onDone }: { professional: Professional; onDone: () => void }) {
  const [today] = useState(() => toDateInput(new Date()))
  const [kind, setKind] = useState<Kind>("day_off")
  const [from, setFrom] = useState(today)
  const [to, setTo] = useState(today)
  const [reason, setReason] = useState("")
  const [errors, setErrors] = useState<{ from?: string; to?: string }>({})

  const save = useDemoMutation(
    () =>
      api.timeBlocks.create({
        kind,
        professionalId: professional.id,
        resourceId: null,
        start: fromDateTimeInputs(from, "00:00").toISOString(),
        end: addDays(fromDateTimeInputs(to, "00:00"), 1).toISOString(),
        reason: reason.trim() || TIME_OFF_LABEL[kind],
      }),
    { success: `${TIME_OFF_LABEL[kind]} registrado para ${professional.name}.`, onSuccess: onDone },
  )

  const onSubmit = (ev: React.FormEvent) => {
    ev.preventDefault()
    const e: typeof errors = {}
    if (!from) e.from = "Elige la fecha de inicio."
    if (!to) e.to = "Elige la fecha final."
    else if (from && to < from) e.to = "La fecha final no puede ser anterior al inicio."
    setErrors(e)
    if (Object.keys(e).length === 0) save.mutate()
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>Registrar ausencia</DialogTitle>
        <DialogDescription>
          {professional.name} no tendrá disponibilidad en los días seleccionados (días completos). Las citas existentes no se modifican.
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="off-kind" label="Tipo" className="sm:col-span-2">
          <Select items={TIME_OFF_LABEL} value={kind} onValueChange={(v) => setKind((v as Kind) ?? "day_off")}>
            <SelectTrigger id="off-kind" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(TIME_OFF_LABEL) as Kind[]).map((k) => (
                <SelectItem key={k} value={k}>
                  {TIME_OFF_LABEL[k]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField id="off-from" label="Desde" error={errors.from}>
          <Input {...invalidProps("off-from", errors.from)} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </FormField>
        <FormField id="off-to" label="Hasta (incluido)" error={errors.to}>
          <Input {...invalidProps("off-to", errors.to)} type="date" min={from} value={to} onChange={(e) => setTo(e.target.value)} />
        </FormField>
        <FormField id="off-reason" label="Motivo (opcional)" className="sm:col-span-2">
          <Input id="off-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
        </FormField>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Guardando…" : "Registrar"}
        </Button>
      </DialogFooter>
    </form>
  )
}
