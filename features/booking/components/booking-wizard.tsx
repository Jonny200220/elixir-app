"use client"

import { useEffect, useMemo, useReducer, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon } from "lucide-react"
import { DomainError } from "@/lib/data/api"
import { errorMessage } from "@/lib/queries"
import { createPublicBookingAction } from "../public-actions"
import type { PublicBookingRequest } from "../public-booking"
import { publicKeys, unwrapPublic, usePublicCatalog } from "../public-queries"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { ErrorState } from "@/components/shared/empty-state"
import {
  availableModalities,
  bookingPricingForServices,
  combinedServiceTiming,
  draftReducer,
  eligibleProfessionals,
  initialDraft,
  isBookableService,
  selectedServices,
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
  const catalog = usePublicCatalog()
  const { key: bookingKey, release } = useBookingKey()

  const [draft, dispatch] = useReducer(draftReducer, initialDraft)
  const [step, setStep] = useState<StepId>("service")
  const [errors, setErrors] = useState<FieldErrors>({})
  const [stepError, setStepError] = useState<string>()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const submittingRef = useRef(false)
  const firstRender = useRef(true)

  const bookable = useMemo(() => (catalog.data?.services ?? []).filter(isBookableService), [catalog.data])
  const selections = selectedServices(draft)
  const chosenServices = selections.map((selection) => bookable.find((s) => s.id === selection.serviceId)).filter((s): s is (typeof bookable)[number] => Boolean(s))
  const service = bookable.find((s) => s.id === draft.serviceId) ?? null
  const modalities = service && catalog.data ? availableModalities(service, catalog.data.settings).filter((modality) => chosenServices.every((s) => availableModalities(s, catalog.data!.settings).includes(modality))) : []
  const eligible =
    service && draft.modality && catalog.data ? catalog.data.professionals.filter((p) => chosenServices.every((s) => eligibleProfessionals([p], s, draft.modality!).length > 0)) : null
  const steps = visibleSteps()
  const index = Math.max(0, steps.indexOf(step))

  // Public professional selection is temporarily disabled; Samantha takes every booking.
  const professionalId = eligible?.find((p) => p.name.trim().toLowerCase() === "samantha")?.id ?? "any"

  // Move focus to the step title for keyboard and screen reader users.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    headingRef.current?.focus()
  }, [step])

  const create = useMutation({
    mutationFn: (request: PublicBookingRequest) => unwrapPublic(createPublicBookingAction(request)),
    onSuccess: ({ folio, bookingKey: key }) => {
      release()
      router.replace(`/reservar/confirmacion?folio=${encodeURIComponent(folio)}&clave=${encodeURIComponent(key)}`)
    },
    onError: (error) => {
      submittingRef.current = false
      void queryClient.invalidateQueries({ queryKey: publicKeys.all })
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
      else if (selections.some((selection) => {
        const selected = bookable.find((s) => s.id === selection.serviceId)
        return selected?.variants.length && !selected.variants.some((v) => v.id === selection.variantId)
      })) {
        message = "Elige una variante del ritual."
      }
    } else if (current === "modality") {
      if (!draft.modality || !modalities.includes(draft.modality)) message = "Elige una modalidad."
      else if (professionalId === "any") message = "Samantha no está disponible para esta modalidad. Elige otra."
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

  if (catalog.error) {
    return <ErrorState message={`No pudimos cargar el catálogo. ${errorMessage(catalog.error)}`} onRetry={() => void catalog.refetch()} />
  }
  if (catalog.isPending) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Cargando reservación">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    )
  }

  const cfg = catalog.data.settings
  const pros = catalog.data.professionals
  const summary: SummaryModel | null = (() => {
    if (!service || !draft.modality || !draft.slot) return null
    const timing = combinedServiceTiming(chosenServices, selections)
    const start = new Date(draft.slot.start)
    return {
      serviceName: chosenServices.map((s) => s.name).join(" + "),
      variantName: selections.length === 1 ? service.variants.find((v) => v.id === draft.variantId)?.name ?? null : null,
      services: selections.map((selection) => {
        const item = chosenServices.find((s) => s.id === selection.serviceId)!
        return { name: item.name, variantName: item.variants.find((v) => v.id === selection.variantId)?.name ?? null }
      }),
      start,
      end: new Date(start.getTime() + timing.durationMin * 60_000),
      professionalName: pros.find((p) => p.id === draft.slot!.professionalId)?.name ?? "",
      professionalAssigned: professionalId === "any",
      modality: draft.modality,
      address: draft.modality === "home" ? toAddressSnapshot(draft.address) : null,
      pricing: bookingPricingForServices(chosenServices, selections, draft.modality, cfg),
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
    // Only choices and contact data are sent; the server prices and validates everything.
    create.mutate({
      serviceId: service.id,
      variantId: draft.variantId,
      additionalServices: draft.additionalServices,
      modality: draft.modality,
      professionalId: draft.slot.professionalId,
      start: draft.slot.start,
      address: draft.modality === "home" ? draft.address : null,
      contact: draft.contact,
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
            categories={catalog.data.categories}
            serviceId={draft.serviceId}
            variantId={draft.variantId}
            additionalServices={draft.additionalServices}
            onService={(serviceId) => dispatch({ type: "service", serviceId })}
            onVariant={(serviceId, variantId) => dispatch({ type: "variant", serviceId, variantId })}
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
            settings={cfg}
            serviceId={service.id}
            variantId={draft.variantId}
            additionalServices={draft.additionalServices}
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
              Al confirmar, tu cita queda registrada como pendiente y el estudio la confirmará contigo. No se realiza ningún cobro en línea.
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
