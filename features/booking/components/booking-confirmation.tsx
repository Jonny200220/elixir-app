"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { CalendarCheck2Icon, SearchXIcon } from "lucide-react"
import { STATUS_LABEL } from "@/lib/domain/appointment-status"
import { errorMessage, useAppointmentByFolio, useProfessionals, useSettings } from "@/lib/queries"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState, ErrorState } from "@/components/shared/empty-state"
import { BookingSummary } from "./booking-summary"

/**
 * Read-only confirmation: it only looks the appointment up by folio, so reloading
 * the page can never create a second booking.
 */
export function BookingConfirmation() {
  const folio = useSearchParams().get("folio")?.trim() || null
  const appointment = useAppointmentByFolio(folio)
  const professionals = useProfessionals()
  const settings = useSettings()

  if (!folio) {
    return (
      <EmptyState
        icon={SearchXIcon}
        title="Falta el folio de la reserva"
        description="Esta página muestra una reserva confirmada. Inicia una nueva reservación para obtener tu folio."
        action={<Button nativeButton={false} render={<Link href="/reservar" />}>Reservar un ritual</Button>}
      />
    )
  }
  if (appointment.error) {
    return <ErrorState message={errorMessage(appointment.error)} onRetry={() => void appointment.refetch()} />
  }
  if (appointment.isPending || professionals.isPending || settings.isPending) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Cargando reserva">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }
  const apt = appointment.data
  if (!apt) {
    return (
      <EmptyState
        icon={SearchXIcon}
        title={`No encontramos la reserva ${folio}`}
        description="Las reservas de esta demo se guardan solo en el navegador donde se hicieron. Revisa el folio o inicia una nueva reservación."
        action={<Button nativeButton={false} render={<Link href="/reservar" />}>Reservar un ritual</Button>}
      />
    )
  }

  const { pricing } = apt
  const professional = professionals.data?.find((p) => p.id === apt.professionalId)

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col items-start gap-3">
        <CalendarCheck2Icon className="size-8 text-primary" aria-hidden />
        <h1 className="font-heading text-3xl text-foreground sm:text-4xl">Tu reserva quedó registrada</h1>
        <p className="text-muted-foreground">
          Folio <span className="font-medium text-foreground tabular-nums">{apt.folio}</span> · Estado:{" "}
          <span className="font-medium text-foreground">{STATUS_LABEL[apt.status]}</span>
        </p>
      </header>

      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <BookingSummary
          model={{
            serviceName: pricing.serviceName,
            variantName: pricing.variantName,
            start: new Date(apt.start),
            end: new Date(apt.end),
            professionalName: professional?.name ?? "Por asignar",
            professionalAssigned: false,
            modality: apt.modality,
            address: apt.address,
            depositPercent: settings.data?.depositPercent ?? 0,
            pricing: {
              subtotalCents: pricing.totalCents - pricing.travelFeeCents + pricing.discountCents,
              discountCents: pricing.discountCents,
              travelFeeCents: pricing.travelFeeCents,
              totalCents: pricing.totalCents,
              depositCents: pricing.depositCents,
              balanceCents: pricing.totalCents - pricing.depositCents,
            },
          }}
        />
      </div>

      <p role="note" className="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
        Portal de demostración: no se envió ningún mensaje ni se realizó ningún cobro. La cita se guardó solo en este
        navegador y aparece en la agenda del estudio en este mismo navegador.
      </p>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button size="lg" nativeButton={false} render={<Link href="/agenda" />}>
          Ver en la agenda (studio)
        </Button>
        <Button size="lg" variant="outline" nativeButton={false} render={<Link href="/reservar" />}>
          Hacer otra reserva
        </Button>
      </div>
    </div>
  )
}
