"use client"

import type { AppointmentStatus, ID, Professional, Resource, ServiceCategory } from "@/types/domain"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { SimpleSelect } from "@/components/shared/simple-select"
import { STATUS_LABEL } from "@/lib/domain/appointment-status"
import { useAgendaStore } from "../store"

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}

function CheckList<T extends string>({ title, items, selected, onToggle }: { title: string; items: { id: T; label: string }[]; selected: T[]; onToggle: (id: T) => void }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</legend>
      {items.map((item) => {
        const id = `f-${title}-${item.id}`
        return (
          <div key={item.id} className="flex items-center gap-2">
            <Checkbox id={id} checked={selected.includes(item.id)} onCheckedChange={() => onToggle(item.id)} />
            <Label htmlFor={id} className="font-normal">
              {item.label}
            </Label>
          </div>
        )
      })}
    </fieldset>
  )
}

export function AgendaFiltersPanel({
  professionals,
  resources,
  categories,
}: {
  professionals: Professional[]
  resources: Resource[]
  categories: ServiceCategory[]
}) {
  const { filters, setFilters, resetFilters } = useAgendaStore()
  return (
    <div className="flex max-h-[70vh] flex-col gap-4 overflow-y-auto">
      <CheckList<ID>
        title="Profesional"
        items={professionals.map((p) => ({ id: p.id, label: p.name }))}
        selected={filters.professionalIds}
        onToggle={(id) => setFilters({ professionalIds: toggle(filters.professionalIds, id) })}
      />
      <CheckList<ID>
        title="Categoría"
        items={categories.map((c) => ({ id: c.id, label: c.name }))}
        selected={filters.categoryIds}
        onToggle={(id) => setFilters({ categoryIds: toggle(filters.categoryIds, id) })}
      />
      <CheckList<AppointmentStatus>
        title="Estado"
        items={(Object.keys(STATUS_LABEL) as AppointmentStatus[]).map((s) => ({ id: s, label: STATUS_LABEL[s] }))}
        selected={filters.statuses}
        onToggle={(id) => setFilters({ statuses: toggle(filters.statuses, id) })}
      />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="f-modality" className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Modalidad
        </Label>
        <SimpleSelect
          id="f-modality"
          value={filters.modality}
          onValueChange={(v) => setFilters({ modality: v as typeof filters.modality })}
          options={[
            { value: "all", label: "Todas" },
            { value: "studio", label: "En estudio" },
            { value: "home", label: "A domicilio" },
          ]}
        />
      </div>
      <CheckList<ID>
        title="Recurso"
        items={resources.filter((r) => r.type === "cabin").map((r) => ({ id: r.id, label: r.name }))}
        selected={filters.resourceIds}
        onToggle={(id) => setFilters({ resourceIds: toggle(filters.resourceIds, id) })}
      />
      <Button variant="ghost" size="sm" onClick={resetFilters}>
        Limpiar filtros
      </Button>
    </div>
  )
}
