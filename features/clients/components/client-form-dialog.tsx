"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import type { Client } from "@/types/domain"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { api } from "@/mocks/repositories"
import { useDemoMutation } from "@/lib/queries"
import { FormField, invalidProps } from "@/features/services/components/form-bits"

interface Draft {
  firstName: string
  lastName: string
  phone: string
  email: string
  birthDate: string
  tags: string
  preferences: string
  notes: string
  active: boolean
}
type Errors = Partial<Record<keyof Draft, string>>

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const digits = (s: string) => s.replace(/\D/g, "")

export function parseTags(value: string): string[] {
  return [...new Set(value.split(",").map((t) => t.trim()).filter(Boolean))]
}

function validate(d: Draft, others: Client[]): Errors {
  const e: Errors = {}
  if (!d.firstName.trim()) e.firstName = "Escribe el nombre."
  if (!d.lastName.trim()) e.lastName = "Escribe los apellidos."
  if (digits(d.phone).length < 10) e.phone = "El teléfono debe tener al menos 10 dígitos."
  else if (others.some((c) => digits(c.phone) === digits(d.phone))) e.phone = "Ya existe un cliente con ese teléfono."
  if (d.email.trim() && !EMAIL.test(d.email.trim())) e.email = "Escribe un correo válido."
  if (d.birthDate && d.birthDate > new Date().toISOString().slice(0, 10)) e.birthDate = "La fecha no puede ser futura."
  return e
}

export function ClientFormDialog({
  open,
  onOpenChange,
  client,
  allClients,
  navigateOnCreate,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  client: Client | null
  allClients: Client[]
  navigateOnCreate?: boolean
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        {open ? (
          <ClientForm
            key={client?.id ?? "new"}
            client={client}
            others={allClients.filter((c) => c.id !== client?.id)}
            navigateOnCreate={navigateOnCreate}
            onDone={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function ClientForm({
  client,
  others,
  navigateOnCreate,
  onDone,
}: {
  client: Client | null
  others: Client[]
  navigateOnCreate?: boolean
  onDone: () => void
}) {
  const router = useRouter()
  const [draft, setDraft] = useState<Draft>(() => ({
    firstName: client?.firstName ?? "",
    lastName: client?.lastName ?? "",
    phone: client?.phone ?? "",
    email: client?.email ?? "",
    birthDate: client?.birthDate ?? "",
    tags: client?.tags.join(", ") ?? "",
    preferences: client?.preferences ?? "",
    notes: client?.notes ?? "",
    active: client?.active ?? true,
  }))
  const [errors, setErrors] = useState<Errors>({})
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))

  const save = useDemoMutation(
    () => {
      const patch = {
        firstName: draft.firstName.trim(),
        lastName: draft.lastName.trim(),
        phone: draft.phone.trim(),
        email: draft.email.trim() || undefined,
        birthDate: draft.birthDate || undefined,
        tags: parseTags(draft.tags),
        preferences: draft.preferences.trim(),
        notes: draft.notes.trim(),
        active: draft.active,
      }
      return client ? api.clients.update(client.id, patch) : api.clients.create(patch)
    },
    {
      success: client ? "Cliente actualizado." : "Cliente registrado.",
      onSuccess: (saved) => {
        onDone()
        if (!client && navigateOnCreate) router.push(`/clientes/${saved.id}`)
      },
    },
  )

  const onSubmit = (ev: React.FormEvent) => {
    ev.preventDefault()
    const e = validate(draft, others)
    setErrors(e)
    if (Object.keys(e).length === 0) save.mutate()
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>{client ? "Editar cliente" : "Nuevo cliente"}</DialogTitle>
        <DialogDescription>Usa solo datos ficticios: esta demo guarda la información en el navegador.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="cli-first" label="Nombre" error={errors.firstName}>
          <Input {...invalidProps("cli-first", errors.firstName)} autoComplete="off" value={draft.firstName} onChange={(e) => set("firstName", e.target.value)} />
        </FormField>
        <FormField id="cli-last" label="Apellidos" error={errors.lastName}>
          <Input {...invalidProps("cli-last", errors.lastName)} autoComplete="off" value={draft.lastName} onChange={(e) => set("lastName", e.target.value)} />
        </FormField>
        <FormField id="cli-phone" label="Teléfono" error={errors.phone}>
          <Input {...invalidProps("cli-phone", errors.phone)} type="tel" autoComplete="off" value={draft.phone} onChange={(e) => set("phone", e.target.value)} />
        </FormField>
        <FormField id="cli-email" label="Correo (opcional)" error={errors.email}>
          <Input {...invalidProps("cli-email", errors.email)} type="email" autoComplete="off" value={draft.email} onChange={(e) => set("email", e.target.value)} />
        </FormField>
        <FormField id="cli-birth" label="Fecha de nacimiento (opcional)" error={errors.birthDate}>
          <Input {...invalidProps("cli-birth", errors.birthDate)} type="date" value={draft.birthDate} onChange={(e) => set("birthDate", e.target.value)} />
        </FormField>
        <FormField id="cli-tags" label="Etiquetas" hint="Separadas por comas, p. ej. VIP, Frecuente">
          <Input id="cli-tags" value={draft.tags} onChange={(e) => set("tags", e.target.value)} />
        </FormField>
        <FormField id="cli-prefs" label="Preferencias" className="sm:col-span-2">
          <Textarea id="cli-prefs" rows={2} value={draft.preferences} onChange={(e) => set("preferences", e.target.value)} />
        </FormField>
        <FormField id="cli-notes" label="Notas internas" className="sm:col-span-2">
          <Textarea id="cli-notes" rows={2} value={draft.notes} onChange={(e) => set("notes", e.target.value)} />
        </FormField>
        <label className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm sm:col-span-2">
          <span>Cliente activo</span>
          <Switch checked={draft.active} onCheckedChange={(c) => set("active", c)} />
        </label>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Guardando…" : client ? "Guardar cambios" : "Registrar cliente"}
        </Button>
      </DialogFooter>
    </form>
  )
}
