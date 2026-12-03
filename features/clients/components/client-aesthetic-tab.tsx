"use client"

import { useState } from "react"
import { FileWarning } from "lucide-react"
import type { AestheticProfile, Client } from "@/types/domain"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { api } from "@/mocks/repositories"
import { useDemoMutation } from "@/lib/queries"
import { formatDateTime } from "@/lib/format"
import { FormField } from "@/features/services/components/form-bits"

type TextKey = Exclude<keyof AestheticProfile, "consents">

const FIELDS: { key: TextKey; label: string; multiline: boolean }[] = [
  { key: "skinType", label: "Tipo de piel", multiline: false },
  { key: "declaredAllergies", label: "Alergias declaradas", multiline: true },
  { key: "sensitivities", label: "Sensibilidades", multiline: true },
  { key: "history", label: "Antecedentes", multiline: true },
  { key: "declaredContraindications", label: "Contraindicaciones declaradas", multiline: true },
  { key: "observations", label: "Observaciones", multiline: true },
  { key: "aftercare", label: "Cuidados posteriores", multiline: true },
]

export function ClientAestheticTab({ client }: { client: Client }) {
  const [draft, setDraft] = useState<AestheticProfile>(() => structuredClone(client.aesthetic))
  const dirty = JSON.stringify(draft) !== JSON.stringify(client.aesthetic)
  const save = useDemoMutation(() => api.clients.update(client.id, { aesthetic: draft }), { success: "Ficha estética guardada." })

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate()
      }}
    >
      <p role="note" className="flex items-start gap-2 rounded-xl border border-dashed px-3 py-2 text-sm text-muted-foreground">
        <FileWarning className="mt-0.5 size-4 shrink-0" aria-hidden />
        Prototipo, no es documento legal ni expediente clínico. Registra solo información ficticia; no almacenes datos de salud reales en este navegador.
      </p>
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Ficha estética</CardTitle>
            <CardDescription>Información declarada por la clienta.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {FIELDS.map((f) => (
              <FormField key={f.key} id={`aes-${f.key}`} label={f.label} className={f.multiline ? "sm:col-span-2" : undefined}>
                {f.multiline ? (
                  <Textarea
                    id={`aes-${f.key}`}
                    rows={2}
                    value={draft[f.key]}
                    onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))}
                  />
                ) : (
                  <Input id={`aes-${f.key}`} value={draft[f.key]} onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))} />
                )}
              </FormField>
            ))}
          </CardContent>
        </Card>
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Consentimientos de demostración</CardTitle>
            <CardDescription>Prototipo, no es documento legal.</CardDescription>
          </CardHeader>
          <CardContent>
            {draft.consents.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sin consentimientos configurados.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {draft.consents.map((c) => (
                  <li key={c.id}>
                    <label className="flex items-start justify-between gap-3 rounded-xl border px-3 py-2 text-sm">
                      <span>
                        {c.title}
                        <span className="block text-xs text-muted-foreground">
                          {c.acceptedAt ? `Aceptado (demo) el ${formatDateTime(c.acceptedAt)}` : "Sin aceptar"}
                        </span>
                      </span>
                      <Switch
                        checked={c.acceptedAt !== null}
                        onCheckedChange={(checked) =>
                          setDraft((d) => ({
                            ...d,
                            consents: d.consents.map((x) => (x.id === c.id ? { ...x, acceptedAt: checked ? new Date().toISOString() : null } : x)),
                          }))
                        }
                      />
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={!dirty || save.isPending} onClick={() => setDraft(structuredClone(client.aesthetic))}>
          Descartar cambios
        </Button>
        <Button type="submit" disabled={!dirty || save.isPending}>
          {save.isPending ? "Guardando…" : "Guardar ficha"}
        </Button>
      </div>
    </form>
  )
}
