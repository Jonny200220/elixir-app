"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Database, RotateCcw, ShieldAlert } from "lucide-react"
import type { BusinessSettings } from "@/types/domain"
import { PageContainer, PageHeader } from "@/components/shared/page-header"
import { ErrorState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { api } from "@/mocks/repositories"
import { queryKeys, useDemoMutation, useSettings } from "@/lib/queries"
import { centsToPesos, formatDateTime, pesosToCents } from "@/lib/format"
import { useResetDemo } from "@/components/layout/reset-demo-dialog"
import { FormField, invalidProps, parseInteger } from "@/features/services/components/form-bits"

const TIME_ZONES: Record<string, string> = {
  "America/Mexico_City": "Ciudad de México (Centro)",
  "America/Monterrey": "Monterrey",
  "America/Merida": "Mérida",
  "America/Cancun": "Cancún (Sureste)",
  "America/Chihuahua": "Chihuahua",
  "America/Mazatlan": "Mazatlán (Pacífico)",
  "America/Hermosillo": "Hermosillo (Sonora)",
  "America/Tijuana": "Tijuana (Noroeste)",
}
const TIME_FORMATS: Record<BusinessSettings["timeFormat"], string> = { "24h": "24 horas (14:30)", "12h": "12 horas (2:30 p. m.)" }
const SLOTS: Record<string, string> = { "15": "15 minutos", "30": "30 minutos" }

interface Draft {
  name: string
  tagline: string
  timeZone: string
  timeFormat: BusinessSettings["timeFormat"]
  agendaStart: string
  agendaEnd: string
  slotMinutes: string
  studio: boolean
  home: boolean
  depositPercent: string
  travelMinutes: string
  travelFee: string
  leadMinutes: string
  horizonDays: string
}
type Errors = Partial<Record<keyof Draft | "modalities", string>>

function toDraft(s: BusinessSettings): Draft {
  return {
    name: s.name,
    tagline: s.tagline,
    timeZone: s.timeZone,
    timeFormat: s.timeFormat,
    agendaStart: s.agendaStart,
    agendaEnd: s.agendaEnd,
    slotMinutes: String(s.slotMinutes),
    studio: s.modalities.studio,
    home: s.modalities.home,
    depositPercent: String(s.depositPercent),
    travelMinutes: String(s.defaultTravelMinutes),
    travelFee: String(centsToPesos(s.defaultTravelFeeCents)),
    leadMinutes: String(s.bookingLeadMinutes),
    horizonDays: String(s.bookingHorizonDays),
  }
}

function validate(d: Draft): { errors: Errors; patch?: Partial<BusinessSettings> } {
  const e: Errors = {}
  const intIn = (key: keyof Draft, value: string, min: number, max: number, msg: string) => {
    const n = parseInteger(value)
    if (Number.isNaN(n) || n < min || n > max) e[key] = msg
    return n
  }
  if (!d.name.trim()) e.name = "Escribe el nombre del negocio."
  if (!d.agendaStart) e.agendaStart = "Elige la hora de inicio."
  if (!d.agendaEnd || d.agendaEnd <= d.agendaStart) e.agendaEnd = "El fin de la agenda debe ser posterior al inicio."
  if (!d.studio && !d.home) e.modalities = "Habilita al menos una modalidad."
  const deposit = intIn("depositPercent", d.depositPercent, 0, 100, "Entre 0 y 100 %.")
  const travel = intIn("travelMinutes", d.travelMinutes, 0, 240, "Entre 0 y 240 minutos.")
  const fee = pesosToCents(d.travelFee)
  if (!d.travelFee.trim() || Number.isNaN(fee) || fee < 0) e.travelFee = "Escribe un importe válido en pesos."
  const lead = intIn("leadMinutes", d.leadMinutes, 0, 10080, "Entre 0 y 10080 minutos (7 días).")
  const horizon = intIn("horizonDays", d.horizonDays, 1, 365, "Entre 1 y 365 días.")
  if (Object.keys(e).length > 0) return { errors: e }
  return {
    errors: e,
    patch: {
      name: d.name.trim(),
      tagline: d.tagline.trim(),
      timeZone: d.timeZone,
      timeFormat: d.timeFormat,
      agendaStart: d.agendaStart,
      agendaEnd: d.agendaEnd,
      slotMinutes: d.slotMinutes === "15" ? 15 : 30,
      modalities: { studio: d.studio, home: d.home },
      depositPercent: deposit,
      defaultTravelMinutes: travel,
      defaultTravelFeeCents: fee,
      bookingLeadMinutes: lead,
      bookingHorizonDays: horizon,
    },
  }
}

export function SettingsPage() {
  const settings = useSettings()
  const meta = useQuery({ queryKey: [...queryKeys.all, "meta"], queryFn: api.settings.meta })
  const { openReset, dialog } = useResetDemo()

  return (
    <PageContainer>
      <PageHeader title="Configuración" description="Datos del negocio, agenda, modalidades y políticas de reservación de la demostración." />

      {settings.error ? (
        <ErrorState message="No se pudo cargar la configuración." onRetry={() => void settings.refetch()} />
      ) : settings.isPending ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      ) : (
        <SettingsForm key={meta.data?.seededAt ?? "loading"} settings={settings.data} />
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="size-4" aria-hidden /> Datos de demostración
            </CardTitle>
            <CardDescription>Todo se guarda en este navegador; no hay servidor ni base de datos real.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 text-sm">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
              <dt className="text-muted-foreground">Versión del esquema</dt>
              <dd className="tabular-nums">{meta.data ? meta.data.schemaVersion : "…"}</dd>
              <dt className="text-muted-foreground">Semilla cargada</dt>
              <dd>{meta.data ? formatDateTime(meta.data.seededAt) : "…"}</dd>
            </dl>
            <Button variant="destructive" className="w-fit" onClick={openReset}>
              <RotateCcw data-icon="inline-start" /> Restaurar datos de demostración
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className="size-4" aria-hidden /> Usuarios y permisos
            </CardTitle>
            <CardDescription>Simulados.</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Esta demo no tiene inicio de sesión. Los roles y permisos son simulados y no constituyen seguridad real: cualquier persona con acceso a este
            navegador puede ver y modificar los datos. Métodos de pago, notificaciones y zonas de atención se configurarán en fases posteriores.
          </CardContent>
        </Card>
      </div>
      {dialog}
    </PageContainer>
  )
}

function SettingsForm({ settings }: { settings: BusinessSettings }) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(settings))
  const [errors, setErrors] = useState<Errors>({})
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(settings))

  const save = useDemoMutation((patch: Partial<BusinessSettings>) => api.settings.update(patch), { success: "Configuración guardada." })

  const onSubmit = (ev: React.FormEvent) => {
    ev.preventDefault()
    const result = validate(draft)
    setErrors(result.errors)
    if (result.patch) save.mutate(result.patch)
  }

  const zones = TIME_ZONES[draft.timeZone] ? TIME_ZONES : { ...TIME_ZONES, [draft.timeZone]: draft.timeZone }

  const text = (key: keyof Draft, label: string, props: React.ComponentProps<typeof Input> = {}, hint?: string) => (
    <FormField id={`set-${key}`} label={label} error={errors[key]} hint={hint}>
      <Input {...invalidProps(`set-${key}`, errors[key])} {...props} value={String(draft[key])} onChange={(e) => set(key, e.target.value as never)} />
    </FormField>
  )

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Negocio y formato</CardTitle>
            <CardDescription>Español de México, moneda MXN.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">{text("name", "Nombre del negocio")}</div>
            <div className="sm:col-span-2">{text("tagline", "Lema")}</div>
            <FormField id="set-timeZone" label="Zona horaria" hint="Se guarda para uso futuro; la demo usa la hora local del navegador.">
              <Select items={zones} value={draft.timeZone} onValueChange={(v) => set("timeZone", (v as string) ?? draft.timeZone)}>
                <SelectTrigger id="set-timeZone" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(zones).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField id="set-timeFormat" label="Formato de hora">
              <Select items={TIME_FORMATS} value={draft.timeFormat} onValueChange={(v) => set("timeFormat", (v as Draft["timeFormat"]) ?? "24h")}>
                <SelectTrigger id="set-timeFormat" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(TIME_FORMATS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Agenda y modalidades</CardTitle>
            <CardDescription>Rango visible de la agenda e intervalos.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            {text("agendaStart", "Inicio", { type: "time" })}
            {text("agendaEnd", "Fin", { type: "time" })}
            <FormField id="set-slot" label="Intervalo">
              <Select items={SLOTS} value={draft.slotMinutes} onValueChange={(v) => set("slotMinutes", (v as string) ?? "30")}>
                <SelectTrigger id="set-slot" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SLOTS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <fieldset className="flex flex-col gap-2 sm:col-span-3">
              <legend className="mb-1.5 text-sm font-medium">Modalidades habilitadas</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm">
                  En estudio
                  <Switch checked={draft.studio} onCheckedChange={(c) => set("studio", c)} />
                </label>
                <label className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm">
                  A domicilio
                  <Switch checked={draft.home} onCheckedChange={(c) => set("home", c)} />
                </label>
              </div>
              {errors.modalities ? (
                <p role="alert" className="text-xs text-destructive">
                  {errors.modalities}
                </p>
              ) : null}
            </fieldset>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Reservaciones y anticipos</CardTitle>
            <CardDescription>Políticas de demostración: no representan políticas comerciales confirmadas del estudio.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {text("depositPercent", "Anticipo (%)", { inputMode: "numeric" })}
            {text("travelMinutes", "Traslado a domicilio (min)", { inputMode: "numeric" })}
            {text("travelFee", "Cargo por traslado (MXN)", { inputMode: "decimal" })}
            {text("leadMinutes", "Anticipación mínima (min)", { inputMode: "numeric" })}
            {text("horizonDays", "Horizonte de reserva (días)", { inputMode: "numeric" })}
          </CardContent>
        </Card>
      </div>
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          disabled={!dirty || save.isPending}
          onClick={() => {
            setDraft(toDraft(settings))
            setErrors({})
          }}
        >
          Descartar cambios
        </Button>
        <Button type="submit" disabled={!dirty || save.isPending}>
          {save.isPending ? "Guardando…" : "Guardar configuración"}
        </Button>
      </div>
    </form>
  )
}
