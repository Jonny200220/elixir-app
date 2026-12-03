"use client"

import { useEffect, useMemo, useReducer, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon } from "lucide-react"
import { api, DomainError, type AppointmentInput } from "@/mocks/repositories"
import { serviceTiming } from "@/lib/domain/availability"
import {
  errorMessage,
  queryKeys,
  useAvailabilitySnapshot,
  useCategories,
  useDemoMutation,
  useProfessionals,
  useServices,
  useSettings,
} from "@/lib/queries"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { ErrorState } from "@/components/shared/empty-state"
import {
  availableModalities,
  bookingPricing,
  draftReducer,
  eligibleProfessionals,
  initialDraft,
  isBookableService,
  STEP_LABEL,
  toAddressSnapshot,
  visibleSteps,
  type StepId,
} from "../booking-state"
import { addressSchema, contactSchema, fieldErrors, type FieldErrors } from "../booking-schemas"
import { useBookingKey } from "../use-booking-key"
import { ContactStep, DateTimeStep, ModalityStep, ProfessionalStep, ServiceStep, StepError } from "./booking-steps"
import { BookingSummary, type SummaryModel } from "./booking-summary"

const STEP_HINT: Record<StepId, string> = {
  service: "Elige el ritual que deseas reservar.",
  modality: "¿Dónde quieres recibir tu ritual?",
  professional: "Elige a tu profesional o deja que asignemos a quien esté disponible.",
  datetime: "Solo mostramos horarios realmente disponibles.",
  contact: "Así podremos identificar tu reserva.",
  summary: "Revisa los detalles antes de confirmar.",
}

export function BookingWizard() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const services = useServices()
  const categories = useCategories()
  const professionals = useProfessionals()
  const settings = useSettings()
  const snapshot = useAvailabilitySnapshot()
  const { key: bookingKey, release } = useBookingKey()

  const [draft, dispatch] = useReducer(draftReducer, initialDraft)
  const [step, setStep] = useState<StepId>("service")
  const [errors, setErrors] = useState<FieldErrors>({})
  const [stepError, setStepError] = useState<string>()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const submittingRef = useRef(false)
  const firstRender = useRef(true)

  const bookable = useMemo(() => (services.data ?? []).filter(isBookableService), [services.data])
  const service = bookable.find((s) => s.id === draft.serviceId) ?? null
  const modalities = service && settings.data ? availableModalities(service, settings.data) : []
  const eligible =
    service && draft.modality && professionals.data ? eligibleProfessionals(professionals.data, service, draft.modality) : null
  const steps = visibleSteps(eligible ? eligible.length : null)
  const index = Math.max(0, steps.indexOf(step))

  // Single eligible professional: the step is skipped and that professional is used.
  const professionalId = eligible?.length === 1 ? eligible[0].id : draft.professionalId

  // Move focus to the step title for keyboard and screen reader users.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    headingRef.current?.focus()
  }, [step])

  const create = useDemoMutation((input: AppointmentInput) => api.appointments.create(input), {
    silentError: true,
    onSuccess: (appointment) => {
      release()
      router.replace(`/reservar/confirmacion?folio=${encodeURIComponent(appointment.folio)}`)
    },
    onError: (error) => {
      submittingRef.current = false
      void queryClient.invalidateQueries({ queryKey: queryKeys.availability() })
      if (error instanceof DomainError && error.conflicts.length > 0) {
        dispatch({ type: "slot", slot: null })
        setStepError(`${error.message} Elige otro horario.`)
        setStep("datetime")
        return
      }
      setStepError(errorMessage(error))
    },
  })

  const goTo = (next: StepId) => {
    setErrors({})
    setStepError(undefined)
    setStep(next)
  }

  function validate(current: StepId): boolean {
    let fieldErrs: FieldErrors = {}
    let message: string | undefined
    if (current === "service") {
      if (!service) message = "Elige un ritual para continuar."
      else if (service.variants.length > 0 && !service.variants.some((v) => v.id === draft.variantId)) {
        message = "Elige una variante del ritual."
      }
    } else if (current === "modality") {
      if (!draft.modality || !modalities.includes(draft.modality)) message = "Elige una modalidad."
      else if (eligible && eligible.length === 0) message = "No hay profesionales disponibles para esta modalidad. Elige otra."
      else if (draft.modality === "home") {
        fieldErrs = fieldErrors(addressSchema, draft.address)
        if (Object.keys(fieldErrs).length) message = "Revisa los datos de la dirección."
      }
    } else if (current === "datetime") {
      if (!draft.slot) message = "Elige un horario disponible."
    } else if (current === "contact") {
      fieldErrs = fieldErrors(contactSchema, draft.contact)
    }
    setErrors(fieldErrs)
    setStepError(message)
    return !message && Object.keys(fieldErrs).length === 0
  }

  const next = () => {
    if (!validate(step)) return
    const target = steps[index + 1]
    if (target) goTo(target)
  }
  const back = () => {
    const target = steps[index - 1]
    if (target) goTo(target)
  }

  const loading = services.isPending || categories.isPending || professionals.isPending || settings.isPending || snapshot.isPending
  const failed = services.error ?? categories.error ?? professionals.error ?? settings.error ?? snapshot.error

  if (failed) {
    return (
      <ErrorState
        message={`No pudimos cargar el catálogo. ${errorMessage(failed)}`}
        onRetry={() => void queryClient.invalidateQueries({ queryKey: queryKeys.all })}
      />
    )
  }
  if (loading || !settings.data || !snapshot.data) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Cargando reservación">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    )
  }

  const cfg = settings.data
  const pros = professionals.data ?? []
  const summary: SummaryModel | null = (() => {
    if (!service || !draft.modality || !draft.slot) return null
    const timing = serviceTiming(service, draft.variantId)
    const start = new Date(draft.slot.start)
    return {
      serviceName: service.name,
      variantName: service.variants.find((v) => v.id === draft.variantId)?.name ?? null,
      start,
      end: new Date(start.getTime() + timing.durationMin * 60_000),
      professionalName: pros.find((p) => p.id === draft.slot!.professionalId)?.name ?? "",
      professionalAssigned: professionalId === "any",
      modality: draft.modality,
      address: draft.modality === "home" ? toAddressSnapshot(draft.address) : null,
      pricing: bookingPricing(service, draft.variantId, draft.modality, cfg),
      depositPercent: cfg.depositPercent,
    }
  })()

  const submit = () => {
    if (submittingRef.current || create.isPending || !bookingKey) return
    if (!service || !draft.modality || !draft.slot || !summary) {
      setStepError("Faltan datos de la reserva. Revisa los pasos anteriores.")
      return
    }
    submittingRef.current = true
    const timing = serviceTiming(service, draft.variantId)
    const comments = draft.contact.comments.trim()
    create.mutate({
      client: {
        mode: "new",
        firstName: draft.contact.firstName.trim(),
        lastName: draft.contact.lastName.trim(),
        phone: draft.contact.phone.trim(),
        email: draft.contact.email.trim() || undefined,
      },
      serviceId: service.id,
      variantId: draft.variantId,
      professionalId: draft.slot.professionalId,
      resourceId: "auto",
      modality: draft.modality,
      address: summary.address,
      travelMin: draft.modality === "home" ? cfg.defaultTravelMinutes : 0,
      start: draft.slot.start,
      durationMin: timing.durationMin,
      status: "pending",
      source: "web",
      discountCents: 0,
      travelFeeCents: summary.pricing.travelFeeCents,
      depositCents: summary.pricing.depositCents,
      notes: comments ? `Comentarios del portal: ${comments}` : "",
      reminders: { whatsapp: true, email: !!draft.contact.email.trim(), hoursBefore: 24 },
      bookingKey,
    })
  }

  const busy = create.isPending || create.isSuccess

  return (
    <div className="flex flex-col gap-8">
      <nav aria-label="Pasos de la reservación">
        <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Paso {index + 1} de {steps.length}
        </p>
        <ol className="flex gap-1.5">
          {steps.map((s, i) => (
            <li key={s} className="flex-1" aria-current={s === step ? "step" : undefined}>
              <span className={cn("block h-1 rounded-full", i <= index ? "bg-primary" : "bg-border")} aria-hidden />
              <span className="sr-only">
                {STEP_LABEL[s]}
                {i < index ? " (completado)" : ""}
              </span>
            </li>
          ))}
        </ol>
      </nav>

      <header className="flex flex-col gap-1">
        <h2 ref={headingRef} tabIndex={-1} className="font-heading text-2xl text-foreground outline-none sm:text-3xl">
          {STEP_LABEL[step]}
        </h2>
        <p className="text-sm text-muted-foreground">{STEP_HINT[step]}</p>
      </header>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          if (step === "summary") submit()
          else next()
        }}
        className="flex flex-col gap-8"
      >
        {step === "service" ? (
          <ServiceStep
            services={bookable}
            categories={categories.data ?? []}
            serviceId={draft.serviceId}
            variantId={draft.variantId}
            onService={(serviceId) => {
              dispatch({ type: "service", serviceId })
              // Preselect the modality when the service offers only one.
              const picked = bookable.find((s) => s.id === serviceId)
              const options = picked ? availableModalities(picked, cfg) : []
              if (options.length === 1) dispatch({ type: "modality", modality: options[0] })
            }}
            onVariant={(variantId) => dispatch({ type: "variant", variantId })}
            error={stepError}
          />
        ) : null}

        {step === "modality" ? (
          <ModalityStep
            modalities={modalities}
            modality={draft.modality}
            onModality={(modality) => dispatch({ type: "modality", modality })}
            address={draft.address}
            onAddress={(patch) => dispatch({ type: "address", patch })}
            settings={cfg}
            errors={errors}
            error={stepError}
          />
        ) : null}

        {step === "professional" && eligible ? (
          <ProfessionalStep
            professionals={eligible}
            professionalId={professionalId}
            onProfessional={(professionalId) => dispatch({ type: "professional", professionalId })}
          />
        ) : null}

        {step === "datetime" && service && draft.modality ? (
          <DateTimeStep
            data={snapshot.data}
            settings={cfg}
            serviceId={service.id}
            variantId={draft.variantId}
            modality={draft.modality}
            professionalId={professionalId}
            date={draft.date}
            slot={draft.slot}
            onDate={(date) => dispatch({ type: "date", date })}
            onSlot={(slot) => {
              setStepError(undefined)
              dispatch({ type: "slot", slot })
            }}
            professionals={pros}
            error={stepError}
          />
        ) : null}

        {step === "contact" ? (
          <ContactStep contact={draft.contact} onContact={(patch) => dispatch({ type: "contact", patch })} errors={errors} />
        ) : null}

        {step === "summary" ? (
          <div className="flex flex-col gap-4">
            {summary ? (
              <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
                <BookingSummary model={summary} />
              </div>
            ) : null}
            <p className="text-sm text-muted-foreground">
              Al confirmar se registra una cita pendiente en la agenda de este navegador. No se envían mensajes ni se realizan cobros.
            </p>
            <StepError message={stepError} />
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:justify-between">
          {index > 0 ? (
            <Button type="button" variant="ghost" size="lg" onClick={back} disabled={busy}>
              <ArrowLeftIcon data-icon="inline-start" aria-hidden />
              Atrás
            </Button>
          ) : (
            <span aria-hidden />
          )}
          {step === "summary" ? (
            <Button type="submit" size="lg" disabled={busy || !bookingKey} aria-busy={busy || undefined}>
              <CheckIcon data-icon="inline-start" aria-hidden />
              {busy ? "Confirmando…" : "Confirmar reserva"}
            </Button>
          ) : (
            <Button type="submit" size="lg">
              Continuar
              <ArrowRightIcon data-icon="inline-end" aria-hidden />
            </Button>
          )}
        </div>
      </form>
    </div>
  )
}
