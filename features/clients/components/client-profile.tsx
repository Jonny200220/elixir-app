"use client"

import { useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { ArrowLeft, CalendarPlus, ImageOff, Pencil, ShieldAlert, UserX } from "lucide-react"
import { PageContainer } from "@/components/shared/page-header"
import { EmptyState, ErrorState } from "@/components/shared/empty-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAppointments, useClient, useClients, usePayments, useProfessionals, useServices } from "@/lib/queries"
import { fullName, initials } from "@/lib/format"
import { useUIStore } from "@/stores/ui-store"
import { ClientFormDialog } from "./client-form-dialog"
import { ClientGeneralTab } from "./client-general-tab"
import { ClientAestheticTab } from "./client-aesthetic-tab"
import { ClientHistoryTab, ClientPaymentsTab, ClientTreatmentsTab } from "./client-activity-tabs"

export function ClientProfile() {
  const params = useParams<{ clientId: string }>()
  const clientId = params?.clientId ?? ""
  const client = useClient(clientId)
  const clients = useClients()
  const appointments = useAppointments()
  const payments = usePayments({ clientId })
  const services = useServices()
  const professionals = useProfessionals()
  const openCreate = useUIStore((s) => s.openCreate)
  const [editOpen, setEditOpen] = useState(false)
  const [now] = useState(() => new Date())

  if (client.error) {
    return (
      <PageContainer>
        <ErrorState message="No se pudo cargar la ficha del cliente." onRetry={() => void client.refetch()} />
      </PageContainer>
    )
  }
  if (client.isPending) {
    return (
      <PageContainer>
        <Skeleton className="h-16 w-full max-w-lg" />
        <Skeleton className="h-9 w-full max-w-2xl" />
        <Skeleton className="h-64 w-full" />
      </PageContainer>
    )
  }
  const c = client.data
  if (!c) {
    return (
      <PageContainer>
        <EmptyState
          icon={UserX}
          title="Cliente no encontrado"
          description="El cliente no existe o se restauraron los datos de demostración."
          action={<Button render={<Link href="/clientes" />}>Volver a clientes</Button>}
        />
      </PageContainer>
    )
  }

  const clientAppointments = (appointments.data ?? []).filter((a) => a.clientId === c.id).sort((a, b) => b.start.localeCompare(a.start))
  const activityLoading = appointments.isPending || payments.isPending || services.isPending
  const ctx = {
    client: c,
    appointments: clientAppointments,
    payments: payments.data ?? [],
    services: services.data ?? [],
    professionals: professionals.data ?? [],
    now,
    loading: activityLoading,
  }

  return (
    <PageContainer>
      <div className="flex flex-col gap-4">
        <Link href="/clientes" className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Clientes
        </Link>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full bg-secondary text-base font-semibold text-secondary-foreground">
              {initials(fullName(c))}
            </span>
            <div className="min-w-0">
              <h1 className="truncate font-heading text-2xl font-semibold tracking-tight sm:text-3xl">{fullName(c)}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                <span className="tabular-nums">{c.phone}</span>
                {c.email ? <span>· {c.email}</span> : null}
                <Badge variant={c.active ? "secondary" : "outline"}>{c.active ? "Activo" : "Inactivo"}</Badge>
                {c.tags.map((t) => (
                  <Badge key={t} variant="outline">
                    {t}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil data-icon="inline-start" /> Editar
            </Button>
            <Button onClick={() => openCreate({ clientId: c.id })}>
              <CalendarPlus data-icon="inline-start" /> Nueva cita
            </Button>
          </div>
        </div>
        <p className="flex items-start gap-2 rounded-xl border border-dashed px-3 py-2 text-xs text-muted-foreground">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          Datos ficticios de demostración guardados en este navegador. No captures información personal o de salud real.
        </p>
      </div>

      <Tabs defaultValue="general">
        <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <TabsList>
            <TabsTrigger value="general">General</TabsTrigger>
            <TabsTrigger value="history">Historial</TabsTrigger>
            <TabsTrigger value="aesthetic">Ficha estética</TabsTrigger>
            <TabsTrigger value="treatments">Tratamientos y sesiones</TabsTrigger>
            <TabsTrigger value="payments">Pagos</TabsTrigger>
            <TabsTrigger value="photos">Fotografías</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="general" className="pt-2">
          <ClientGeneralTab client={c} onEdit={() => setEditOpen(true)} />
        </TabsContent>
        <TabsContent value="history" className="pt-2">
          <ClientHistoryTab {...ctx} />
        </TabsContent>
        <TabsContent value="aesthetic" className="pt-2">
          <ClientAestheticTab key={c.id} client={c} />
        </TabsContent>
        <TabsContent value="treatments" className="pt-2">
          <ClientTreatmentsTab {...ctx} />
        </TabsContent>
        <TabsContent value="payments" className="pt-2">
          <ClientPaymentsTab {...ctx} />
        </TabsContent>
        <TabsContent value="photos" className="pt-2">
          <EmptyState
            icon={ImageOff}
            title="Sin fotografías"
            description="Esta demo no almacena fotografías de antes y después. En producción se usarían archivos autorizados por la clienta, con fecha y tratamiento asociado."
          />
        </TabsContent>
      </Tabs>

      <ClientFormDialog open={editOpen} onOpenChange={setEditOpen} client={c} allClients={clients.data ?? []} />
    </PageContainer>
  )
}
