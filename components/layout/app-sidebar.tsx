"use client"

import { Suspense } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronsUpDown, ExternalLink, LogOut, Settings } from "lucide-react"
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
import { canAccessPath, isAdmin, WORKER_PATHS, type Staff } from "@/lib/auth/permissions"
import { useStaff } from "@/features/auth/staff-context"
import { signOut } from "@/features/auth/actions"
import { NAV_GROUPS } from "./nav-config"

/** Until the session resolves, show only the sections every staff member can open. */
const visibleFor = (staff: Staff | null, href: string) =>
  staff ? canAccessPath(staff, href) : WORKER_PATHS.some((p) => href === p)

function NavGroups({ pathname, staff }: { pathname: string; staff: Staff | null }) {
  const { setOpenMobile } = useSidebar()
  const groups = NAV_GROUPS.map((group) => ({ ...group, items: group.items.filter((item) => visibleFor(staff, item.href)) })).filter(
    (group) => group.items.length > 0,
  )
  return (
    <>
      {groups.map((group) => (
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

/** Reads the URL and the session; streamed behind Suspense so routes can prerender. */
function ActiveNavGroups() {
  return <NavGroups pathname={usePathname()} staff={useStaff()} />
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?"

function UserMenu() {
  const staff = useStaff()
  const name = staff?.name ?? "Sesión"
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<SidebarMenuButton size="lg" />}>
        <Avatar className="size-8">
          <AvatarFallback className="bg-secondary text-secondary-foreground">{initialsOf(name)}</AvatarFallback>
        </Avatar>
        <span className="grid flex-1 text-left text-sm leading-tight">
          <span className="truncate font-medium">{name}</span>
          <span className="truncate text-xs text-muted-foreground">{staff ? (isAdmin(staff) ? "Administración" : "Profesional") : ""}</span>
        </span>
        <ChevronsUpDown className="ml-auto size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="min-w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="truncate">{staff?.email}</DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {staff && isAdmin(staff) ? (
          <DropdownMenuItem render={<Link href="/configuracion" />}>
            <Settings /> Configuración
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem render={<Link href="/reservar" target="_blank" />}>
          <ExternalLink /> Abrir portal de reservas
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => void signOut()}>
          <LogOut /> Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function AppSidebar() {
  const { setOpenMobile } = useSidebar()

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
                <span className="truncate text-xs text-muted-foreground">Studio</span>
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <Suspense fallback={<NavGroups pathname="" staff={null} />}>
          <ActiveNavGroups />
        </Suspense>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <Suspense fallback={<SidebarMenuButton size="lg" disabled />}>
              <UserMenu />
            </Suspense>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
