"use client"

import type { AddressSnapshot, AppointmentModality, BusinessSettings } from "@/types/domain"
import type { PricingResult } from "@/lib/domain/pricing"
import { MODALITY_LABEL } from "@/lib/domain/appointment-status"
import { formatDate, formatMoney, formatTime } from "@/lib/format"
import { Separator } from "@/components/ui/separator"
import { formatAddress } from "../booking-state"

export interface SummaryModel {
  serviceName: string
  variantName: string | null
  services?: { name: string; variantName: string | null }[]
  start: Date
  end: Date
  professionalName: string
  professionalAssigned: boolean
  modality: AppointmentModality
  address: AddressSnapshot | null
  pricing: PricingResult
  depositPercent: BusinessSettings["depositPercent"]
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-6">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground sm:text-right">{children}</dd>
    </div>
  )
}

function MoneyRow({ label, cents, strong }: { label: string; cents: number; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-6">
      <dt className={strong ? "font-medium text-foreground" : "text-sm text-muted-foreground"}>{label}</dt>
      <dd className={strong ? "font-heading text-lg text-foreground tabular-nums" : "text-sm text-foreground tabular-nums"}>{formatMoney(cents)}</dd>
    </div>
  )
}

/** Booking details shared by the summary step and the confirmation page. */
export function BookingSummary({ model }: { model: SummaryModel }) {
  const { pricing } = model
  return (
    <div className="flex flex-col gap-5">
      <dl className="flex flex-col gap-3">
        {model.services?.length ? model.services.map((service, index) => (
          <Row key={`${service.name}-${index}`} label={model.services!.length > 1 ? `Ritual ${index + 1}` : "Ritual"}>
            {service.name}{service.variantName ? ` · ${service.variantName}` : ""}
          </Row>
        )) : (
          <>
            <Row label="Ritual">{model.serviceName}</Row>
            {model.variantName ? <Row label="Variante">{model.variantName}</Row> : null}
          </>
        )}
        <Row label="Fecha">
          <span className="first-letter:uppercase">{formatDate(model.start, "EEEE d 'de' MMMM yyyy")}</span>
        </Row>
        <Row label="Horario">
          {formatTime(model.start)} – {formatTime(model.end)}
        </Row>
        <Row label="Profesional">
          {model.professionalAssigned ? `Cualquiera disponible (asignada: ${model.professionalName})` : model.professionalName}
        </Row>
        <Row label="Modalidad">{MODALITY_LABEL[model.modality]}</Row>
        {model.address ? <Row label="Dirección">{formatAddress(model.address)}</Row> : null}
      </dl>
      <Separator />
      <dl className="flex flex-col gap-2">
        <MoneyRow label="Precio del ritual" cents={pricing.subtotalCents} />
        {pricing.travelFeeCents > 0 ? <MoneyRow label="Cargo de traslado" cents={pricing.travelFeeCents} /> : null}
        <MoneyRow label="Total" cents={pricing.totalCents} strong />
        {pricing.depositCents > 0 ? (
          <MoneyRow label={`Anticipo solicitado (${model.depositPercent}%)`} cents={pricing.depositCents} />
        ) : null}
      </dl>
      {pricing.depositCents > 0 ? (
        <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
          El anticipo no se cobra en línea: el estudio lo solicitará al confirmar tu cita.
        </p>
      ) : null}
    </div>
  )
}
