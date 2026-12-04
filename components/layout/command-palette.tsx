"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { CalendarPlus, Sparkles, UserRound } from "lucide-react"
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command"
import { useClients, useServices } from "@/lib/queries"
import { useUIStore } from "@/stores/ui-store"
import { formatMoney, fullName } from "@/lib/format"
import { NAV_ITEMS } from "./nav-config"

export function CommandPalette() {
  const router = useRouter()
  const open = useUIStore((s) => s.paletteOpen)
  const setOpen = useUIStore((s) => s.setPaletteOpen)
  const openCreate = useUIStore((s) => s.openCreate)
  const clients = useClients()
  const services = useServices()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen(!useUIStore.getState().paletteOpen)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [setOpen])

  const go = (href: string) => {
    setOpen(false)
    router.push(href)
  }

  return (
    <CommandDialog open={open} onOpenChange={setOpen} title="Buscar" description="Busca clientes, tratamientos y secciones">
      <CommandInput placeholder="Buscar clientes, tratamientos o secciones…" />
      <CommandList>
        <CommandEmpty>Sin resultados.</CommandEmpty>
        <CommandGroup heading="Acciones">
          <CommandItem
            onSelect={() => {
              setOpen(false)
              openCreate()
            }}
          >
            <CalendarPlus /> Nueva cita
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Secciones">
          {NAV_ITEMS.map((item) => (
            <CommandItem key={item.href} value={`ir ${item.title}`} onSelect={() => go(item.href)}>
              <item.icon /> {item.title}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Clientes">
          {(clients.data ?? []).map((c) => (
            <CommandItem key={c.id} value={`cliente ${fullName(c)} ${c.phone}`} onSelect={() => go(`/clientes/${c.id}`)}>
              <UserRound /> {fullName(c)}
              <CommandShortcut>{c.phone}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Tratamientos">
          {(services.data ?? []).map((s) => (
            <CommandItem key={s.id} value={`tratamiento ${s.name} ${s.description}`} onSelect={() => go(`/tratamientos?q=${encodeURIComponent(s.name)}`)}>
              <Sparkles /> {s.name}
              <CommandShortcut>{formatMoney(s.priceCents)}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  )
}
