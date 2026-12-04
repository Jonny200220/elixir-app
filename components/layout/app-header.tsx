"use client"

import { Suspense } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTheme } from "next-themes"
import { isToday } from "date-fns"
import { Bell, CalendarPlus, Lock, Moon, Plus, Search, Sun } from "lucide-react"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { Separator } from "@/components/ui/separator"
import { Button } from "@/components/ui/button"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAppointments, useClients } from "@/lib/queries"
import { useUIStore } from "@/stores/ui-store"
import { formatTime, fullName } from "@/lib/format"
import { ROUTE_TITLES } from "./nav-config"

function Breadcrumbs() {
  const pathname = usePathname()
  const segments = pathname.split("/").filter(Boolean)
  const root = `/${segments[0] ?? ""}`
  const title = ROUTE_TITLES[root] ?? "Inicio"
  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList>
        <BreadcrumbItem className="hidden sm:inline-flex">
          <BreadcrumbLink render={<Link href="/dashboard" />}>Studio</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator className="hidden sm:inline-flex" />
        {segments.length > 1 ? (
          <>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href={root} />}>{title}</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Detalle</BreadcrumbPage>
            </BreadcrumbItem>
          </>
        ) : (
          <BreadcrumbItem>
            <BreadcrumbPage>{title}</BreadcrumbPage>
          </BreadcrumbItem>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  )
}

/** Notifications derived from real demo data: today's appointments waiting for confirmation. */
function Notifications() {
  // No `new Date()` during render: data only exists on the client, after mount.
  const appointments = useAppointments()
  const clients = useClients()
  const openDetail = useUIStore((s) => s.openDetail)
  const pending = (appointments.data ?? []).filter((a) => a.status === "pending" && isToday(new Date(a.start)))
  const clientName = (id: string) => {
    const c = clients.data?.find((x) => x.id === id)
    return c ? fullName(c) : "Cliente"
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" aria-label={`Notificaciones (${pending.length} pendientes)`} className="relative" />}
      >
        <Bell />
        {pending.length > 0 ? (
          <span className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
            {pending.length}
          </span>
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Citas de hoy por confirmar (simulado)</DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {pending.length === 0 ? (
          <p className="px-2 py-3 text-sm text-muted-foreground">No hay citas pendientes de confirmar hoy.</p>
        ) : (
          pending.map((a) => (
            <DropdownMenuItem key={a.id} onClick={() => openDetail(a.id)} className="flex-col items-start gap-0.5">
              <span className="font-medium">
                {formatTime(a.start)} · {clientName(a.clientId)}
              </span>
              <span className="text-xs text-muted-foreground">{a.pricing.serviceName}</span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Cambiar tema"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <Sun className="hidden dark:block" />
      <Moon className="dark:hidden" />
    </Button>
  )
}

export function AppHeader() {
  const setPaletteOpen = useUIStore((s) => s.setPaletteOpen)
  const openCreate = useUIStore((s) => s.openCreate)
  const openBlockDialog = useUIStore((s) => s.openBlockDialog)

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur-none md:px-4">
      <SidebarTrigger aria-label="Mostrar u ocultar navegación" />
      <Separator orientation="vertical" className="mx-1 h-5" />
      <Suspense fallback={<span className="text-sm text-muted-foreground">Studio</span>}>
        <Breadcrumbs />
      </Suspense>
      <div className="ml-auto flex items-center gap-1">
        <Button variant="outline" size="sm" className="hidden w-56 justify-start text-muted-foreground md:inline-flex" onClick={() => setPaletteOpen(true)}>
          <Search /> Buscar…
          <kbd className="ml-auto rounded border bg-muted px-1.5 font-mono text-[10px]">Ctrl K</kbd>
        </Button>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label="Buscar" onClick={() => setPaletteOpen(true)}>
          <Search />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button size="sm" aria-label="Acciones rápidas" />}>
            <Plus /> <span className="hidden sm:inline">Crear</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-48">
            <DropdownMenuItem onClick={() => openCreate()}>
              <CalendarPlus /> Nueva cita
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => openBlockDialog()}>
              <Lock /> Bloquear horario
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Notifications />
        <ThemeToggle />
      </div>
    </header>
  )
}
