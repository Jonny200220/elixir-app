"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ChevronLeft, ChevronRight, Pencil, Plus, Search, Users } from "lucide-react"
import type { Client } from "@/types/domain"
import { PageContainer, PageHeader } from "@/components/shared/page-header"
import { EmptyState, ErrorState } from "@/components/shared/empty-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAppointments, useClients, usePayments } from "@/lib/queries"
import { formatDate, formatMoney, fullName } from "@/lib/format"
import { computeClientStats, emptyStats, type ClientStats } from "../lib/client-stats"
import { ClientFormDialog } from "./client-form-dialog"

const PAGE_SIZE = 10

type Sort = "name" | "lastVisit" | "nextAppointment" | "spent" | "visits" | "recent"
const SORT_ITEMS: Record<Sort, string> = {
  name: "Nombre (A–Z)",
  lastVisit: "Última visita",
  nextAppointment: "Próxima cita",
  spent: "Mayor gasto",
  visits: "Más visitas",
  recent: "Registro más reciente",
}
type StatusFilter = "all" | "active" | "inactive"
const STATUS_ITEMS: Record<StatusFilter, string> = { all: "Todos", active: "Activos", inactive: "Inactivos" }

const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()

type Row = { client: Client; stats: ClientStats }

function compare(sort: Sort) {
  const desc = (a: string | null, b: string | null) => (b ?? "").localeCompare(a ?? "")
  return (x: Row, y: Row): number => {
    switch (sort) {
      case "lastVisit":
        return desc(x.stats.lastVisit, y.stats.lastVisit)
      case "nextAppointment":
        // Soonest first; clients without an upcoming appointment go last.
        return (x.stats.nextAppointment ?? "~").localeCompare(y.stats.nextAppointment ?? "~")
      case "spent":
        return y.stats.totalSpentCents - x.stats.totalSpentCents
      case "visits":
        return y.stats.visits - x.stats.visits
      case "recent":
        return desc(x.client.createdAt, y.client.createdAt)
      default:
        return fullName(x.client).localeCompare(fullName(y.client), "es")
    }
  }
}

export function ClientsPage() {
  const router = useRouter()
  const [now] = useState(() => new Date())
  const [search, setSearch] = useState("")
  const [tag, setTag] = useState("all")
  const [status, setStatus] = useState<StatusFilter>("active")
  const [sort, setSort] = useState<Sort>("name")
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState<Client | "new" | null>(null)

  const clients = useClients()
  const appointments = useAppointments()
  const payments = usePayments()

  const stats = useMemo(
    () => computeClientStats(appointments.data ?? [], payments.data ?? [], now),
    [appointments.data, payments.data, now],
  )
  const tags = useMemo(() => [...new Set((clients.data ?? []).flatMap((c) => c.tags))].sort((a, b) => a.localeCompare(b, "es")), [clients.data])

  const rows = useMemo(() => {
    const q = normalize(search.trim())
    const qDigits = search.replace(/\D/g, "")
    return (clients.data ?? [])
      .filter((c) => status === "all" || (status === "active" ? c.active : !c.active))
      .filter((c) => tag === "all" || c.tags.includes(tag))
      .filter(
        (c) =>
          !q ||
          normalize(`${fullName(c)} ${c.email ?? ""}`).includes(q) ||
          (qDigits.length >= 3 && c.phone.replace(/\D/g, "").includes(qDigits)),
      )
      .map((client) => ({ client, stats: stats.get(client.id) ?? emptyStats() }))
      .sort(compare(sort))
  }, [clients.data, stats, search, tag, status, sort])

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount - 1)
  const visible = rows.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE)
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v)
    setPage(0)
  }

  const tagItems = { all: "Todas las etiquetas", ...Object.fromEntries(tags.map((t) => [t, t])) }
  const statsLoading = appointments.isPending || payments.isPending

  return (
    <PageContainer>
      <PageHeader
        title="Clientes"
        description="Directorio con estadísticas derivadas de citas y pagos. Todos los datos son ficticios."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus data-icon="inline-start" /> Nuevo cliente
          </Button>
        }
      />

      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
        <div className="relative md:max-w-xs md:flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            aria-label="Buscar clientes"
            placeholder="Nombre, teléfono o correo…"
            className="pl-9"
            value={search}
            onChange={(e) => resetPage(setSearch)(e.target.value)}
          />
        </div>
        <Select items={tagItems} value={tag} onValueChange={(v) => resetPage(setTag)((v as string) ?? "all")}>
          <SelectTrigger aria-label="Filtrar por etiqueta" className="w-full md:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(tagItems).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select items={STATUS_ITEMS} value={status} onValueChange={(v) => resetPage(setStatus)((v as StatusFilter) ?? "all")}>
          <SelectTrigger aria-label="Filtrar por estado" className="w-full md:w-36">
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
        <Select items={SORT_ITEMS} value={sort} onValueChange={(v) => resetPage(setSort)((v as Sort) ?? "name")}>
          <SelectTrigger aria-label="Ordenar por" className="w-full md:w-52">
            <span className="text-muted-foreground">Orden:</span>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(SORT_ITEMS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {clients.error ? (
        <ErrorState message="No se pudo cargar el directorio de clientes." onRetry={() => void clients.refetch()} />
      ) : clients.isPending ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-11 w-full" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Sin clientes"
          description={search || tag !== "all" ? "Ningún cliente coincide con la búsqueda o los filtros." : "Aún no hay clientes registrados."}
          action={
            <Button variant="outline" onClick={() => setEditing("new")}>
              <Plus data-icon="inline-start" /> Nuevo cliente
            </Button>
          }
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead className="hidden sm:table-cell">Teléfono</TableHead>
                  <TableHead className="hidden xl:table-cell">Correo</TableHead>
                  <TableHead className="hidden md:table-cell">Última visita</TableHead>
                  <TableHead className="hidden lg:table-cell">Próxima cita</TableHead>
                  <TableHead className="hidden md:table-cell text-right">Visitas</TableHead>
                  <TableHead className="text-right">Gasto total</TableHead>
                  <TableHead className="hidden sm:table-cell">Estado</TableHead>
                  <TableHead className="w-10">
                    <span className="sr-only">Acciones</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map(({ client: c, stats: s }) => (
                  <TableRow key={c.id} className="cursor-pointer" onClick={() => router.push(`/clientes/${c.id}`)}>
                    <TableCell>
                      <Link href={`/clientes/${c.id}`} className="font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
                        {fullName(c)}
                      </Link>
                      {c.tags.length > 0 ? (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {c.tags.map((t) => (
                            <Badge key={t} variant="secondary">
                              {t}
                            </Badge>
                          ))}
                        </div>
                      ) : null}
                    </TableCell>
                    <TableCell className="hidden tabular-nums sm:table-cell">{c.phone}</TableCell>
                    <TableCell className="hidden text-muted-foreground xl:table-cell">{c.email ?? "—"}</TableCell>
                    <TableCell className="hidden md:table-cell">{statsLoading ? "…" : s.lastVisit ? formatDate(s.lastVisit, "d MMM yyyy") : "—"}</TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {statsLoading ? "…" : s.nextAppointment ? formatDate(s.nextAppointment, "EEE d MMM, HH:mm") : "—"}
                    </TableCell>
                    <TableCell className="hidden text-right tabular-nums md:table-cell">{statsLoading ? "…" : s.visits}</TableCell>
                    <TableCell className="text-right tabular-nums">{statsLoading ? "…" : formatMoney(s.totalSpentCents)}</TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <Badge variant={c.active ? "secondary" : "outline"}>{c.active ? "Activo" : "Inactivo"}</Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Editar ${fullName(c)}`}
                        onClick={(e) => {
                          e.stopPropagation()
                          setEditing(c)
                        }}
                      >
                        <Pencil />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <nav aria-label="Paginación" className="flex flex-col items-center justify-between gap-2 text-sm text-muted-foreground sm:flex-row">
            <span>
              {currentPage * PAGE_SIZE + 1}–{Math.min(rows.length, (currentPage + 1) * PAGE_SIZE)} de {rows.length} clientes
            </span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>
                <ChevronLeft data-icon="inline-start" /> Anterior
              </Button>
              <span aria-live="polite">
                Página {currentPage + 1} de {pageCount}
              </span>
              <Button variant="outline" size="sm" disabled={currentPage >= pageCount - 1} onClick={() => setPage(currentPage + 1)}>
                Siguiente <ChevronRight data-icon="inline-end" />
              </Button>
            </div>
          </nav>
        </>
      )}

      <ClientFormDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        client={editing === "new" ? null : editing}
        allClients={clients.data ?? []}
        navigateOnCreate
      />
    </PageContainer>
  )
}
