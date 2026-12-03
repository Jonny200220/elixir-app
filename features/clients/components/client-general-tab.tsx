"use client"

import { useState } from "react"
import { MapPin, Pencil, Plus, Trash2 } from "lucide-react"
import type { Client, ClientAddress } from "@/types/domain"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { api } from "@/mocks/repositories"
import { useDemoMutation } from "@/lib/queries"
import { formatDate } from "@/lib/format"
import { FormField, invalidProps } from "@/features/services/components/form-bits"

export function ClientGeneralTab({ client, onEdit }: { client: Client; onEdit: () => void }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Contacto</CardTitle>
          <CardAction>
            <Button variant="ghost" size="sm" onClick={onEdit}>
              <Pencil data-icon="inline-start" /> Editar
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Teléfono</dt>
            <dd className="tabular-nums">{client.phone}</dd>
            <dt className="text-muted-foreground">Correo</dt>
            <dd className="break-all">{client.email ?? "—"}</dd>
            <dt className="text-muted-foreground">Nacimiento</dt>
            <dd>{client.birthDate ? formatDate(`${client.birthDate}T12:00:00`) : "—"}</dd>
            <dt className="text-muted-foreground">Cliente desde</dt>
            <dd>{formatDate(client.createdAt)}</dd>
            <dt className="text-muted-foreground">Etiquetas</dt>
            <dd className="flex flex-wrap gap-1">
              {client.tags.length ? client.tags.map((t) => <Badge key={t} variant="secondary">{t}</Badge>) : "—"}
            </dd>
          </dl>
        </CardContent>
      </Card>
      <NotesCard key={`${client.id}-${client.preferences}-${client.notes}`} client={client} />
      <AddressesCard client={client} />
    </div>
  )
}

function NotesCard({ client }: { client: Client }) {
  const [preferences, setPreferences] = useState(client.preferences)
  const [notes, setNotes] = useState(client.notes)
  const dirty = preferences !== client.preferences || notes !== client.notes
  const save = useDemoMutation(() => api.clients.update(client.id, { preferences: preferences.trim(), notes: notes.trim() }), {
    success: "Preferencias y notas guardadas.",
  })
  return (
    <Card>
      <CardHeader>
        <CardTitle>Preferencias y notas</CardTitle>
        <CardDescription>Visibles solo para el equipo del estudio.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate()
          }}
        >
          <FormField id="gen-prefs" label="Preferencias">
            <Textarea id="gen-prefs" rows={2} value={preferences} onChange={(e) => setPreferences(e.target.value)} />
          </FormField>
          <FormField id="gen-notes" label="Notas internas">
            <Textarea id="gen-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={!dirty || save.isPending}
              onClick={() => {
                setPreferences(client.preferences)
                setNotes(client.notes)
              }}
            >
              Descartar
            </Button>
            <Button type="submit" disabled={!dirty || save.isPending}>
              {save.isPending ? "Guardando…" : "Guardar"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

const EMPTY_ADDRESS: Omit<ClientAddress, "id"> = {
  label: "Casa",
  street: "",
  exteriorNumber: "",
  interiorNumber: "",
  neighborhood: "",
  municipality: "",
  postalCode: "",
  references: "",
  mapUrl: "",
}

function AddressesCard({ client }: { client: Client }) {
  const [editing, setEditing] = useState<ClientAddress | "new" | null>(null)
  const [removing, setRemoving] = useState<ClientAddress | null>(null)
  const remove = useDemoMutation(
    (id: string) => api.clients.update(client.id, { addresses: client.addresses.filter((a) => a.id !== id) }),
    { success: "Dirección eliminada.", onSuccess: () => setRemoving(null) },
  )

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>Direcciones</CardTitle>
        <CardDescription>Se usan para servicios a domicilio.</CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" onClick={() => setEditing("new")}>
            <Plus data-icon="inline-start" /> Agregar
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {client.addresses.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin direcciones registradas.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {client.addresses.map((a) => (
              <li key={a.id} className="flex items-start gap-3 rounded-xl border p-3 text-sm">
                <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{a.label}</p>
                  <p>
                    {a.street} {a.exteriorNumber}
                    {a.interiorNumber ? ` int. ${a.interiorNumber}` : ""}, {a.neighborhood}
                  </p>
                  <p className="text-muted-foreground">
                    {a.municipality}, C.P. {a.postalCode}
                  </p>
                  {a.references ? <p className="text-xs text-muted-foreground">Ref.: {a.references}</p> : null}
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon-sm" aria-label={`Editar dirección ${a.label}`} onClick={() => setEditing(a)}>
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`Eliminar dirección ${a.label}`} onClick={() => setRemoving(a)}>
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          {editing !== null ? (
            <AddressForm
              key={editing === "new" ? "new" : editing.id}
              client={client}
              address={editing === "new" ? null : editing}
              onDone={() => setEditing(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="¿Eliminar dirección?"
        description={removing ? `Se quitará “${removing.label}” de la ficha. Las citas ya agendadas conservan su propia copia de la dirección.` : ""}
        confirmLabel="Eliminar"
        destructive
        pending={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id)}
      />
    </Card>
  )
}

type AddressErrors = Partial<Record<keyof ClientAddress, string>>

function AddressForm({ client, address, onDone }: { client: Client; address: ClientAddress | null; onDone: () => void }) {
  const [draft, setDraft] = useState<Omit<ClientAddress, "id">>(() => ({ ...EMPTY_ADDRESS, ...(address ?? {}) }))
  const [errors, setErrors] = useState<AddressErrors>({})
  const set = (key: keyof Omit<ClientAddress, "id">, value: string) => setDraft((d) => ({ ...d, [key]: value }))

  const save = useDemoMutation(
    () => {
      const clean: ClientAddress = {
        id: address?.id ?? `adr-${Math.random().toString(36).slice(2, 10)}`,
        label: draft.label.trim(),
        street: draft.street.trim(),
        exteriorNumber: draft.exteriorNumber.trim(),
        interiorNumber: draft.interiorNumber?.trim() || undefined,
        neighborhood: draft.neighborhood.trim(),
        municipality: draft.municipality.trim(),
        postalCode: draft.postalCode.trim(),
        references: draft.references?.trim() || undefined,
        mapUrl: draft.mapUrl?.trim() || undefined,
      }
      const addresses = address ? client.addresses.map((a) => (a.id === address.id ? clean : a)) : [...client.addresses, clean]
      return api.clients.update(client.id, { addresses })
    },
    { success: address ? "Dirección actualizada." : "Dirección agregada.", onSuccess: onDone },
  )

  const onSubmit = (ev: React.FormEvent) => {
    ev.preventDefault()
    const e: AddressErrors = {}
    if (!draft.label.trim()) e.label = "Escribe una etiqueta."
    if (!draft.street.trim()) e.street = "Escribe la calle."
    if (!draft.exteriorNumber.trim()) e.exteriorNumber = "Escribe el número."
    if (!draft.neighborhood.trim()) e.neighborhood = "Escribe la colonia."
    if (!draft.municipality.trim()) e.municipality = "Escribe el municipio."
    if (!/^\d{5}$/.test(draft.postalCode.trim())) e.postalCode = "El código postal tiene 5 dígitos."
    if (draft.mapUrl?.trim() && !/^https?:\/\//.test(draft.mapUrl.trim())) e.mapUrl = "Escribe un enlace que inicie con https://"
    setErrors(e)
    if (Object.keys(e).length === 0) save.mutate()
  }

  const field = (key: keyof Omit<ClientAddress, "id">, label: string, className?: string) => (
    <FormField id={`adr-${key}`} label={label} error={errors[key]} className={className}>
      <Input {...invalidProps(`adr-${key}`, errors[key])} value={draft[key] ?? ""} onChange={(e) => set(key, e.target.value)} />
    </FormField>
  )

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>{address ? "Editar dirección" : "Nueva dirección"}</DialogTitle>
        <DialogDescription>Usa una dirección ficticia para la demostración.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        {field("label", "Etiqueta")}
        {field("postalCode", "Código postal")}
        {field("street", "Calle", "sm:col-span-2")}
        {field("exteriorNumber", "Número exterior")}
        {field("interiorNumber", "Número interior (opcional)")}
        {field("neighborhood", "Colonia")}
        {field("municipality", "Municipio")}
        {field("references", "Referencias (opcional)", "sm:col-span-2")}
        {field("mapUrl", "Enlace de mapa (opcional)", "sm:col-span-2")}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Guardando…" : "Guardar dirección"}
        </Button>
      </DialogFooter>
    </form>
  )
}
