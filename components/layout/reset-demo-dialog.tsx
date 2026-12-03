"use client"

import { useState } from "react"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { api } from "@/mocks/repositories"
import { useDemoMutation } from "@/lib/queries"

/** Restore the demo seed after explicit confirmation. Returns a trigger and the dialog element. */
export function useResetDemo() {
  const [open, setOpen] = useState(false)
  const reset = useDemoMutation(() => api.settings.resetDemo(), {
    success: "Datos de demostración restaurados.",
    onSuccess: () => setOpen(false),
  })
  const dialog = (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      title="¿Restaurar datos de demostración?"
      description="Se borrarán las citas, clientes, pagos y cambios guardados en este navegador y se cargará de nuevo la semilla de demostración. Esta acción no se puede deshacer."
      confirmLabel="Restaurar"
      destructive
      pending={reset.isPending}
      onConfirm={() => reset.mutate()}
    />
  )
  return { openReset: () => setOpen(true), dialog }
}
