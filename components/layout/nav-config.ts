import {
  BarChart3,
  Boxes,
  CalendarCheck2,
  CalendarDays,
  DoorOpen,
  Gift,
  HandCoins,
  LayoutDashboard,
  Megaphone,
  Package,
  Settings,
  Sparkles,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react"

export interface NavItem {
  title: string
  href: string
  icon: LucideIcon
  /** Modules scheduled for a later phase render an explicit "pending" page. */
  pending?: boolean
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "General",
    items: [
      { title: "Inicio", href: "/dashboard", icon: LayoutDashboard },
      { title: "Agenda", href: "/agenda", icon: CalendarDays },
      { title: "Reservaciones", href: "/reservaciones", icon: CalendarCheck2 },
    ],
  },
  {
    label: "Gestión",
    items: [
      { title: "Clientes", href: "/clientes", icon: Users },
      { title: "Tratamientos", href: "/tratamientos", icon: Sparkles },
      { title: "Profesionales", href: "/profesionales", icon: UserRound },
      { title: "Cabinas y recursos", href: "/recursos", icon: DoorOpen },
    ],
  },
  {
    label: "Administración",
    items: [
      { title: "Ventas", href: "/ventas", icon: HandCoins, pending: true },
      { title: "Caja", href: "/caja", icon: Wallet, pending: true },
      { title: "Inventario", href: "/inventario", icon: Package, pending: true },
      { title: "Reportes", href: "/reportes", icon: BarChart3, pending: true },
    ],
  },
  {
    label: "Crecimiento",
    items: [
      { title: "Promociones", href: "/promociones", icon: Megaphone, pending: true },
      { title: "Fidelización", href: "/fidelizacion", icon: Gift, pending: true },
    ],
  },
  {
    label: "Sistema",
    items: [{ title: "Configuración", href: "/configuracion", icon: Settings }],
  },
]

export const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items)

export const ROUTE_TITLES: Record<string, string> = Object.fromEntries(NAV_ITEMS.map((i) => [i.href, i.title]))

export const BrandIcon = Boxes
