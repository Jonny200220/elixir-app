"use client"

import { useState } from "react"
import { DoorOpen, Pencil, Plus, Trash2, Wrench } from "lucide-react"
import type { Resource, TimeBlock } from "@/types/domain"
import { PageContainer, PageHeader } from "@/components/shared/page-header"
import { EmptyState, ErrorState } from "@/components/shared/empty-state"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { api } from "@/mocks/repositories"
import { useDemoMutation, useResources, useServices, useTimeBlocks } from "@/lib/queries"
import { formatDate, formatTime } from "@/lib/format"
import { RESOURCE_BLOCK_LABEL, RESOURCE_TYPE_LABEL, ResourceBlockDialog, ResourceFormDialog } from "./resource-dialogs"

const isResourceBlock = (b: TimeBlock): b is TimeBlock & { kind: "maintenance" | "cleaning" } =>
  b.resourceId !== null && (b.kind === "maintenance" || b.kind === "cleaning")

export function ResourcesPage() {
  const [now] = useState(() => new Date().toISOString())
  const resources = useResources()
  const services = useServices()
  const blocks = useTimeBlocks()
  const [editing, setEditing] = useState<Resource | "new" | null>(null)
  const [blockFor, setBlockFor] = useState<Resource | null>(null)
  const [removing, setRemoving] = useState<TimeBlock | null>(null)

  const remove = useDemoMutation((id: string) => api.timeBlocks.remove(id), {
    success: "Bloqueo eliminado.",
    onSuccess: () => setRemoving(null),
  })

  const list = [...(resources.data ?? [])].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, "es"))

  return (
    <PageContainer>
      <PageHeader
        title="Cabinas y recursos"
        description="Cabinas, camillas y equipos. Un servicio a domicilio no consume cabina."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus data-icon="inline-start" /> Nuevo recurso
          </Button>
        }
      />

      {resources.error ? (
        <ErrorState message="No se pudieron cargar los recursos." onRetry={() => void resources.refetch()} />
      ) : resources.isPending ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-60" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <EmptyState
          icon={DoorOpen}
          title="Sin recursos"
          description="Registra cabinas o equipos para que la agenda los reserve."
          action={
            <Button variant="outline" onClick={() => setEditing("new")}>
              <Plus data-icon="inline-start" /> Nuevo recurso
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((r) => {
            const usedBy = (services.data ?? []).filter((s) => s.resourceIds.includes(r.id))
            const rBlocks = (blocks.data ?? [])
              .filter(isResourceBlock)
              .filter((b) => b.resourceId === r.id && b.end > now)
              .sort((a, b) => a.start.localeCompare(b.start))
            return (
              <Card key={r.id} className={r.active ? undefined : "opacity-75"}>
                <CardHeader>
                  <h2 className="font-heading text-lg font-semibold">{r.name}</h2>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="secondary">{RESOURCE_TYPE_LABEL[r.type]}</Badge>
                    <Badge variant="outline">{r.exclusive ? "Exclusivo" : `Compartido · capacidad ${r.capacity}`}</Badge>
                    <Badge variant={r.active ? "outline" : "destructive"}>{r.active ? "Activo" : "Inactivo"}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-4 text-sm">
                  {r.notes ? <p className="text-muted-foreground">{r.notes}</p> : null}
                  <section>
                    <h3 className="mb-1.5 text-xs font-medium text-muted-foreground uppercase">Tratamientos que lo usan ({usedBy.length})</h3>
                    {services.isPending ? (
                      <Skeleton className="h-5" />
                    ) : usedBy.length ? (
                      <ul className="flex flex-wrap gap-1.5">
                        {usedBy.map((s) => (
                          <li key={s.id}>
                            <Badge variant="outline">{s.name}</Badge>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-muted-foreground">Ningún tratamiento lo requiere.</p>
                    )}
                  </section>
                  <section>
                    <h3 className="mb-1.5 text-xs font-medium text-muted-foreground uppercase">Limpieza y mantenimiento</h3>
                    {blocks.isPending ? (
                      <Skeleton className="h-8" />
                    ) : rBlocks.length === 0 ? (
                      <p className="text-muted-foreground">Sin bloqueos programados.</p>
                    ) : (
                      <ul className="flex flex-col gap-1.5">
                        {rBlocks.map((b) => (
                          <li key={b.id} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5">
                            <span>
                              <span className="font-medium">{RESOURCE_BLOCK_LABEL[b.kind]}</span> · {formatDate(b.start, "EEE d MMM")}, {formatTime(b.start)}–
                              {formatTime(b.end)}
                              {b.reason && b.reason !== RESOURCE_BLOCK_LABEL[b.kind] ? <span className="block text-xs text-muted-foreground">{b.reason}</span> : null}
                            </span>
                            <Button variant="ghost" size="icon-sm" aria-label={`Eliminar bloqueo de ${r.name}`} onClick={() => setRemoving(b)}>
                              <Trash2 />
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </CardContent>
                <CardFooter className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => setEditing(r)}>
                    <Pencil data-icon="inline-start" /> Editar
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setBlockFor(r)}>
                    <Wrench data-icon="inline-start" /> Programar bloqueo
                  </Button>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      )}

      <ResourceFormDialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} resource={editing === "new" ? null : editing} />
      <ResourceBlockDialog resource={blockFor} onOpenChange={(o) => !o && setBlockFor(null)} />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="¿Eliminar bloqueo?"
        description="El recurso volverá a estar disponible en ese horario."
        confirmLabel="Eliminar"
        destructive
        pending={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id)}
      />
    </PageContainer>
  )
}
