"use client"

import { Suspense } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronsUpDown, ExternalLink, RotateCcw, Settings } from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { NAV_GROUPS } from "./nav-config"
import { useResetDemo } from "./reset-demo-dialog"

function NavGroups({ pathname }: { pathname: string }) {
  const { setOpenMobile } = useSidebar()
  return (
    <>
      {NAV_GROUPS.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        isActive={active}
                        tooltip={item.title}
                        render={<Link href={item.href} aria-current={active ? "page" : undefined} onClick={() => setOpenMobile(false)} />}
                      >
                        <item.icon />
                        <span>{item.title}</span>
                      </SidebarMenuButton>
                      {item.pending ? <SidebarMenuBadge className="text-[10px] text-muted-foreground">Fase 3</SidebarMenuBadge> : null}
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
    </>
  )
}

/** Reads the URL; streamed behind Suspense so dynamic routes can prerender. */
function ActiveNavGroups() {
  return <NavGroups pathname={usePathname()} />
}

export function AppSidebar() {
  const { setOpenMobile } = useSidebar()
  const { openReset, dialog } = useResetDemo()

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/agenda" onClick={() => setOpenMobile(false)} />}>
              <span className="flex aspect-square size-8 items-center justify-center rounded-full bg-primary font-heading text-base text-primary-foreground">
                É
              </span>
              <span className="grid flex-1 text-left leading-tight">
                <span className="truncate font-heading text-base font-semibold">L&apos;Élixir de Miin</span>
                <span className="truncate text-xs text-muted-foreground">Studio · demo</span>
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <Suspense fallback={<NavGroups pathname="" />}>
          <ActiveNavGroups />
        </Suspense>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger render={<SidebarMenuButton size="lg" />}>
                <Avatar className="size-8">
                  <AvatarFallback className="bg-secondary text-secondary-foreground">AD</AvatarFallback>
                </Avatar>
                <span className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">Administración</span>
                  <span className="truncate text-xs text-muted-foreground">Usuario demo</span>
                </span>
                <ChevronsUpDown className="ml-auto size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="min-w-56">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Sesión simulada (sin autenticación real)</DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem render={<Link href="/configuracion" />}>
                  <Settings /> Configuración
                </DropdownMenuItem>
                <DropdownMenuItem render={<Link href="/reservar" target="_blank" />}>
                  <ExternalLink /> Abrir portal de reservas
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={openReset}>
                  <RotateCcw /> Restaurar datos demo
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
      {dialog}
    </Sidebar>
  )
}
