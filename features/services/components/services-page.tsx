"use client"

import { useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { BadgeCheck, Copy, LayoutGrid, MoreHorizontal, Pencil, Plus, Power, Rows3, Search, Sparkles } from "lucide-react"
import type { Service } from "@/types/domain"
import { PageContainer, PageHeader } from "@/components/shared/page-header"
import { DemoBadge, EmptyState, ErrorState } from "@/components/shared/empty-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { api } from "@/mocks/repositories"
import { useCategories, useDemoMutation, useProfessionals, useResources, useServices } from "@/lib/queries"
import { formatMoney } from "@/lib/format"
import { MODALITY_LABEL } from "@/lib/domain/appointment-status"
import { ServiceFormDialog } from "./service-form-dialog"

type View = "table" | "cards"
type StatusFilter = "all" | "active" | "inactive"

const STATUS_ITEMS: Record<StatusFilter, string> = { all: "Todos los estados", active: "Activos", inactive: "Inactivos" }

const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()

export function ServicesPage() {
  const searchParams = useSearchParams()
  const urlQuery = searchParams.get("q") ?? ""
  const [search, setSearch] = useState(urlQuery)
  const [syncedQuery, setSyncedQuery] = useState(urlQuery)
  if (urlQuery !== syncedQuery) {
    // The command palette can navigate here with a new ?q= while the page is mounted.
    setSyncedQuery(urlQuery)
    setSearch(urlQuery)
  }
  const [category, setCategory] = useState("all")
  const [status, setStatus] = useState<StatusFilter>("all")
  const [view, setView] = useState<View>("table")
  const [editing, setEditing] = useState<Service | "new" | null>(null)

  const services = useServices()
  const categories = useCategories()
  const professionals = useProfessionals()
  const resources = useResources()

  const categoryName = useMemo(() => new Map((categories.data ?? []).map((c) => [c.id, c.name])), [categories.data])

  const filtered = useMemo(() => {
    const q = normalize(search.trim())
    return (services.data ?? [])
      .filter((s) => category === "all" || s.categoryId === category)
      .filter((s) => status === "all" || (status === "active" ? s.active : !s.active))
      .filter((s) => !q || normalize(`${s.name} ${s.description} ${s.variants.map((v) => v.name).join(" ")}`).includes(q))
      .sort((a, b) => a.categoryId.localeCompare(b.categoryId) || a.name.localeCompare(b.name, "es"))
  }, [services.data, search, category, status])

  const duplicate = useDemoMutation((id: string) => api.services.duplicate(id), {
    success: (s) => `Se creó “${s.name}” como inactivo.`,
  })
  const toggleActive = useDemoMutation((s: Service) => api.services.update(s.id, { active: !s.active }), {
    success: (s) => (s.active ? `“${s.name}” activado.` : `“${s.name}” desactivado. Su historial se conserva.`),
  })

  const categoryItems = { all: "Todas las categorías", ...Object.fromEntries((categories.data ?? []).map((c) => [c.id, c.name])) }
  const loading = services.isPending || categories.isPending
  const error = services.error ?? categories.error

  const actions = (s: Service) => (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Acciones para ${s.name}`} />}>
        <MoreHorizontal />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => setEditing(s)}>
          <Pencil /> Editar
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => duplicate.mutate(s.id)}>
          <Copy /> Duplicar
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => toggleActive.mutate(s)}>
          <Power /> {s.active ? "Desactivar" : "Activar"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  return (
    <PageContainer>
      <PageHeader
        title="Tratamientos"
        description="Catálogo de servicios. Nombres y precios marcados como Verificado se cotejaron con elixirdemiin.com el 3 de diciembre de 2026; duraciones y tiempos de preparación son de demostración."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus data-icon="inline-start" /> Nuevo tratamiento
          </Button>
        }
      />

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative md:max-w-xs md:flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            aria-label="Buscar tratamientos"
            placeholder="Buscar por nombre o variante…"
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select items={categoryItems} value={category} onValueChange={(v) => setCategory((v as string) ?? "all")}>
          <SelectTrigger aria-label="Filtrar por categoría" className="w-full md:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(categoryItems).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select items={STATUS_ITEMS} value={status} onValueChange={(v) => setStatus((v as StatusFilter) ?? "all")}>
          <SelectTrigger aria-label="Filtrar por estado" className="w-full md:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(STATUS_ITEMS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <ToggleGroup
          variant="outline"
          spacing={0}
          className="md:ml-auto"
          value={[view]}
          onValueChange={(v) => v[0] && setView(v[0] as View)}
          aria-label="Vista"
        >
          <ToggleGroupItem value="table" aria-label="Vista de tabla">
            <Rows3 />
          </ToggleGroupItem>
          <ToggleGroupItem value="cards" aria-label="Vista de tarjetas">
            <LayoutGrid />
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      {error ? (
        <ErrorState message="No se pudo cargar el catálogo." onRetry={() => void services.refetch()} />
      ) : loading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Sin tratamientos"
          description={search || category !== "all" || status !== "all" ? "Ningún tratamiento coincide con los filtros." : "Aún no hay tratamientos en el catálogo."}
          action={
            <Button variant="outline" onClick={() => setEditing("new")}>
              <Plus data-icon="inline-start" /> Nuevo tratamiento
            </Button>
          }
        />
      ) : view === "table" ? (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tratamiento</TableHead>
                <TableHead className="hidden md:table-cell">Categoría</TableHead>
                <TableHead className="text-right">Precio</TableHead>
                <TableHead className="hidden sm:table-cell">Duración</TableHead>
                <TableHead className="hidden lg:table-cell">Modalidades</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="w-10">
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((s) => (
                <TableRow key={s.id} className={s.active ? undefined : "text-muted-foreground"}>
                  <TableCell className="max-w-72 whitespace-normal">
                    <button type="button" className="text-left font-medium hover:underline focus-visible:underline" onClick={() => setEditing(s)}>
                      {s.name}
                    </button>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {s.verified ? <VerifiedBadge /> : <DemoBadge>No verificado</DemoBadge>}
                      {s.variants.length > 0 ? (
                        <span className="text-xs text-muted-foreground">
                          {s.variants.length} {s.variants.length === 1 ? "variante" : "variantes"}
                        </span>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{categoryName.get(s.categoryId) ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(s.priceCents)}</TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <DurationText service={s} />
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">{s.modalities.map((m) => MODALITY_LABEL[m]).join(" · ")}</TableCell>
                  <TableCell>
                    <ActiveBadges service={s} />
                  </TableCell>
                  <TableCell>{actions(s)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((s) => (
            <Card key={s.id} className={s.active ? undefined : "opacity-75"}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">{categoryName.get(s.categoryId)}</p>
                    <CardTitle className="font-heading text-lg">{s.name}</CardTitle>
                  </div>
                  {actions(s)}
                </div>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-3 text-sm">
                {s.description ? <p className="text-muted-foreground">{s.description}</p> : null}
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-lg font-semibold tabular-nums">{formatMoney(s.priceCents)}</span>
                  <DurationText service={s} />
                </div>
                {s.variants.length > 0 ? (
                  <ul className="flex flex-wrap gap-1.5">
                    {s.variants.map((v) => (
                      <li key={v.id}>
                        <Badge variant="secondary">{v.name}</Badge>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </CardContent>
              <CardFooter className="flex flex-wrap gap-1.5">
                {s.verified ? <VerifiedBadge /> : <DemoBadge>No verificado</DemoBadge>}
                <ActiveBadges service={s} />
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      <ServiceFormDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        service={editing === "new" ? null : editing}
        categories={categories.data ?? []}
        professionals={professionals.data ?? []}
        resources={resources.data ?? []}
      />
    </PageContainer>
  )
}

function VerifiedBadge() {
  return (
    <Badge variant="outline" title="Nombre y precio verificados en elixirdemiin.com el 3 de diciembre de 2026">
      <BadgeCheck data-icon="inline-start" /> Verificado
    </Badge>
  )
}

function ActiveBadges({ service }: { service: Service }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      <Badge variant={service.active ? "secondary" : "outline"}>{service.active ? "Activo" : "Inactivo"}</Badge>
      {service.publicVisible ? <Badge variant="outline">Público</Badge> : null}
    </div>
  )
}

function DurationText({ service }: { service: Service }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-sm">
      <span className="tabular-nums">{service.durationMin} min</span>
      <span className="text-xs text-muted-foreground">
        +{service.prepMin}/{service.cleanupMin} prep./limp.
      </span>
      <DemoBadge>Demo</DemoBadge>
    </span>
  )
}
