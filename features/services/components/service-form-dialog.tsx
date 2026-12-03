"use client"

import { useState } from "react"
import { Plus, Trash2 } from "lucide-react"
import type { AppointmentModality, Professional, Resource, Service, ServiceCategory, ServiceVariant } from "@/types/domain"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { api } from "@/mocks/repositories"
import { useDemoMutation } from "@/lib/queries"
import { centsToPesos, pesosToCents } from "@/lib/format"
import { MODALITY_LABEL } from "@/lib/domain/appointment-status"
import { ChoiceList, FormField, invalidProps, parseInteger } from "./form-bits"
import { syncProfessionalsForService } from "../lib/relations"

interface VariantDraft {
  id: string
  name: string
  price: string
  duration: string
}

interface Draft {
  name: string
  categoryId: string
  description: string
  price: string
  duration: string
  prep: string
  cleanup: string
  modalities: string[]
  professionalIds: string[]
  resourceIds: string[]
  variants: VariantDraft[]
  active: boolean
  publicVisible: boolean
}

type Errors = Partial<Record<keyof Draft | `variant-${string}`, string>>

const newVariantId = () => `var-${Math.random().toString(36).slice(2, 10)}`

function toDraft(service: Service | null, categories: ServiceCategory[]): Draft {
  if (!service) {
    return {
      name: "",
      categoryId: categories[0]?.id ?? "",
      description: "",
      price: "",
      duration: "60",
      prep: "10",
      cleanup: "10",
      modalities: ["studio"],
      professionalIds: [],
      resourceIds: [],
      variants: [],
      active: true,
      publicVisible: false,
    }
  }
  return {
    name: service.name,
    categoryId: service.categoryId,
    description: service.description,
    price: String(centsToPesos(service.priceCents)),
    duration: String(service.durationMin),
    prep: String(service.prepMin),
    cleanup: String(service.cleanupMin),
    modalities: [...service.modalities],
    professionalIds: [...service.professionalIds],
    resourceIds: [...service.resourceIds],
    variants: service.variants.map((v) => ({
      id: v.id,
      name: v.name,
      price: String(centsToPesos(v.priceDeltaCents)),
      duration: String(v.durationDeltaMin),
    })),
    active: service.active,
    publicVisible: service.publicVisible,
  }
}

function validate(d: Draft): { errors: Errors; value?: Omit<Service, "id" | "verified" | "imageUrl"> } {
  const errors: Errors = {}
  if (!d.name.trim()) errors.name = "Escribe el nombre del tratamiento."
  if (!d.categoryId) errors.categoryId = "Selecciona una categoría."
  const priceCents = pesosToCents(d.price)
  if (!d.price.trim() || Number.isNaN(priceCents) || priceCents < 0) errors.price = "Escribe un precio válido en pesos."
  const duration = parseInteger(d.duration)
  if (Number.isNaN(duration) || duration < 5 || duration > 480) errors.duration = "La duración debe estar entre 5 y 480 minutos."
  const prep = parseInteger(d.prep)
  if (Number.isNaN(prep) || prep > 120) errors.prep = "Entre 0 y 120 minutos."
  const cleanup = parseInteger(d.cleanup)
  if (Number.isNaN(cleanup) || cleanup > 120) errors.cleanup = "Entre 0 y 120 minutos."
  if (d.modalities.length === 0) errors.modalities = "Selecciona al menos una modalidad."

  const variants: ServiceVariant[] = []
  for (const v of d.variants) {
    const delta = pesosToCents(v.price || "0")
    const minutes = Number(v.duration || "0")
    if (!v.name.trim()) errors[`variant-${v.id}`] = "La variante necesita un nombre."
    else if (Number.isNaN(delta) || !Number.isInteger(minutes) || Number.isNaN(minutes) || minutes < -240 || minutes > 240)
      errors[`variant-${v.id}`] = "Revisa el precio y los minutos de la variante."
    else if (Number.isFinite(duration) && duration + minutes < 5) errors[`variant-${v.id}`] = "La duración resultante es demasiado corta."
    variants.push({ id: v.id, name: v.name.trim(), priceDeltaCents: delta, durationDeltaMin: minutes })
  }

  if (Object.keys(errors).length > 0) return { errors }
  return {
    errors,
    value: {
      name: d.name.trim(),
      categoryId: d.categoryId,
      description: d.description.trim(),
      priceCents,
      durationMin: duration,
      prepMin: prep,
      cleanupMin: cleanup,
      modalities: d.modalities as AppointmentModality[],
      professionalIds: d.professionalIds,
      resourceIds: d.resourceIds,
      variants,
      active: d.active,
      publicVisible: d.publicVisible,
    },
  }
}

export function ServiceFormDialog({
  open,
  onOpenChange,
  service,
  categories,
  professionals,
  resources,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  service: Service | null
  categories: ServiceCategory[]
  professionals: Professional[]
  resources: Resource[]
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        {open ? (
          <ServiceForm
            key={service?.id ?? "new"}
            service={service}
            categories={categories}
            professionals={professionals}
            resources={resources}
            onDone={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function ServiceForm({
  service,
  categories,
  professionals,
  resources,
  onDone,
}: {
  service: Service | null
  categories: ServiceCategory[]
  professionals: Professional[]
  resources: Resource[]
  onDone: () => void
}) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(service, categories))
  const [errors, setErrors] = useState<Errors>({})
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))

  const save = useDemoMutation(
    async (value: Omit<Service, "id" | "verified" | "imageUrl">) => {
      let saved: Service
      if (service) {
        // The verified mark covers name and price only; editing either drops it.
        const stillVerified = service.verified && service.name === value.name && service.priceCents === value.priceCents
        saved = await api.services.update(service.id, { ...value, verified: stillVerified })
      } else {
        saved = await api.services.create({ ...value, verified: false })
      }
      await syncProfessionalsForService(saved.id, value.professionalIds, professionals)
      return saved
    },
    { success: service ? "Tratamiento actualizado." : "Tratamiento creado.", onSuccess: onDone },
  )

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const result = validate(draft)
    setErrors(result.errors)
    if (result.value) save.mutate(result.value)
  }

  const categoryItems = Object.fromEntries(categories.map((c) => [c.id, c.name]))
  const verifiedChanged =
    service?.verified && (draft.name.trim() !== service.name || pesosToCents(draft.price) !== service.priceCents)

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>{service ? "Editar tratamiento" : "Nuevo tratamiento"}</DialogTitle>
        <DialogDescription>
          Duraciones, preparación, limpieza y recursos son valores de demostración configurables.
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="svc-name" label="Nombre" error={errors.name} className="sm:col-span-2">
          <Input {...invalidProps("svc-name", errors.name)} value={draft.name} onChange={(e) => set("name", e.target.value)} />
        </FormField>
        <FormField id="svc-category" label="Categoría" error={errors.categoryId}>
          <Select items={categoryItems} value={draft.categoryId} onValueChange={(v) => set("categoryId", (v as string) ?? "")}>
            <SelectTrigger {...invalidProps("svc-category", errors.categoryId)} className="w-full">
              <SelectValue placeholder="Selecciona" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField
          id="svc-price"
          label="Precio (MXN)"
          error={errors.price}
          hint={verifiedChanged ? "Al cambiar nombre o precio se quitará la marca Verificado." : undefined}
        >
          <Input
            {...invalidProps("svc-price", errors.price)}
            inputMode="decimal"
            value={draft.price}
            onChange={(e) => set("price", e.target.value)}
            placeholder="0.00"
          />
        </FormField>
        <FormField id="svc-description" label="Descripción" className="sm:col-span-2">
          <Textarea id="svc-description" rows={2} value={draft.description} onChange={(e) => set("description", e.target.value)} />
        </FormField>
        <div className="grid gap-4 sm:col-span-2 sm:grid-cols-3">
          <FormField id="svc-duration" label="Duración (min)" error={errors.duration}>
            <Input {...invalidProps("svc-duration", errors.duration)} inputMode="numeric" value={draft.duration} onChange={(e) => set("duration", e.target.value)} />
          </FormField>
          <FormField id="svc-prep" label="Preparación (min)" error={errors.prep}>
            <Input {...invalidProps("svc-prep", errors.prep)} inputMode="numeric" value={draft.prep} onChange={(e) => set("prep", e.target.value)} />
          </FormField>
          <FormField id="svc-cleanup" label="Limpieza (min)" error={errors.cleanup}>
            <Input {...invalidProps("svc-cleanup", errors.cleanup)} inputMode="numeric" value={draft.cleanup} onChange={(e) => set("cleanup", e.target.value)} />
          </FormField>
        </div>
      </div>

      <ChoiceList
        legend="Modalidades"
        options={(Object.keys(MODALITY_LABEL) as AppointmentModality[]).map((m) => ({ value: m, label: MODALITY_LABEL[m] }))}
        value={draft.modalities}
        onChange={(v) => set("modalities", v)}
        error={errors.modalities}
      />
      <ChoiceList
        legend="Profesionales elegibles"
        options={professionals.map((p) => ({ value: p.id, label: p.name, hint: p.active ? undefined : "Inactiva" }))}
        value={draft.professionalIds}
        onChange={(v) => set("professionalIds", v)}
        emptyText="No hay profesionales registradas."
      />
      {draft.professionalIds.length === 0 ? (
        <p className="-mt-3 text-xs text-muted-foreground">Sin profesionales elegibles el tratamiento no podrá agendarse.</p>
      ) : null}
      <ChoiceList
        legend="Recursos (uno de ellos se requiere en estudio)"
        options={resources.map((r) => ({ value: r.id, label: r.name, hint: r.active ? undefined : "Inactivo" }))}
        value={draft.resourceIds}
        onChange={(v) => set("resourceIds", v)}
        emptyText="No hay recursos registrados."
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-medium">Variantes</legend>
        {draft.variants.length === 0 ? <p className="text-sm text-muted-foreground">Sin variantes.</p> : null}
        {draft.variants.map((v, i) => {
          const err = errors[`variant-${v.id}`]
          const update = (patch: Partial<VariantDraft>) =>
            set(
              "variants",
              draft.variants.map((x) => (x.id === v.id ? { ...x, ...patch } : x)),
            )
          return (
            <div key={v.id} className="flex flex-col gap-1 rounded-xl border p-3">
              <div className="grid items-end gap-2 sm:grid-cols-[1fr_8rem_7rem_auto]">
                <div className="flex flex-col gap-1">
                  <Label htmlFor={`var-name-${v.id}`} className="text-xs">
                    Nombre de la variante {i + 1}
                  </Label>
                  <Input id={`var-name-${v.id}`} aria-invalid={err ? true : undefined} value={v.name} onChange={(e) => update({ name: e.target.value })} />
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor={`var-price-${v.id}`} className="text-xs">
                    Precio extra (MXN)
                  </Label>
                  <Input id={`var-price-${v.id}`} inputMode="decimal" value={v.price} onChange={(e) => update({ price: e.target.value })} />
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor={`var-min-${v.id}`} className="text-xs">
                    Minutos extra
                  </Label>
                  <Input id={`var-min-${v.id}`} inputMode="numeric" value={v.duration} onChange={(e) => update({ duration: e.target.value })} />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Quitar variante ${v.name || i + 1}`}
                  onClick={() => set("variants", draft.variants.filter((x) => x.id !== v.id))}
                >
                  <Trash2 />
                </Button>
              </div>
              {err ? (
                <p role="alert" className="text-xs text-destructive">
                  {err}
                </p>
              ) : null}
            </div>
          )
        })}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={() => set("variants", [...draft.variants, { id: newVariantId(), name: "", price: "0", duration: "0" }])}
        >
          <Plus data-icon="inline-start" /> Agregar variante
        </Button>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm">
          <span>
            Activo
            <span className="block text-xs text-muted-foreground">Inactivo no se ofrece en nuevas citas; el historial se conserva.</span>
          </span>
          <Switch checked={draft.active} onCheckedChange={(c) => set("active", c)} />
        </label>
        <label className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm">
          <span>
            Visible en el portal público
            <span className="block text-xs text-muted-foreground">Disponible para reservaciones en línea.</span>
          </span>
          <Switch checked={draft.publicVisible} onCheckedChange={(c) => set("publicVisible", c)} />
        </label>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Guardando…" : service ? "Guardar cambios" : "Crear tratamiento"}
        </Button>
      </DialogFooter>
    </form>
  )
}
