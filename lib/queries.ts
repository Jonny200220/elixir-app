"use client"

/**
 * TanStack Query bindings for the demo repositories. Query data is a cache of the
 * local database; every successful mutation invalidates all demo queries because
 * entities are related (appointments ↔ clients ↔ payments).
 */
import { useMutation, useQuery, useQueryClient, type UseMutationOptions } from "@tanstack/react-query"
import { toast } from "sonner"
import type { ID } from "@/types/domain"
import { api, DomainError, type AppointmentRange } from "@/mocks/repositories"

export const queryKeys = {
  all: ["demo"] as const,
  settings: () => ["demo", "settings"] as const,
  categories: () => ["demo", "categories"] as const,
  services: () => ["demo", "services"] as const,
  professionals: () => ["demo", "professionals"] as const,
  resources: () => ["demo", "resources"] as const,
  clients: () => ["demo", "clients"] as const,
  client: (id: ID) => ["demo", "clients", id] as const,
  timeBlocks: () => ["demo", "timeBlocks"] as const,
  appointments: (range: AppointmentRange = {}) => ["demo", "appointments", range] as const,
  appointment: (id: ID) => ["demo", "appointment", id] as const,
  appointmentByFolio: (folio: string) => ["demo", "appointment-folio", folio] as const,
  payments: (filter: { appointmentId?: ID; clientId?: ID } = {}) => ["demo", "payments", filter] as const,
  availability: () => ["demo", "availability"] as const,
}

export const useSettings = () => useQuery({ queryKey: queryKeys.settings(), queryFn: api.settings.get })
export const useCategories = () => useQuery({ queryKey: queryKeys.categories(), queryFn: api.categories.list })
export const useServices = () => useQuery({ queryKey: queryKeys.services(), queryFn: api.services.list })
export const useProfessionals = () => useQuery({ queryKey: queryKeys.professionals(), queryFn: api.professionals.list })
export const useResources = () => useQuery({ queryKey: queryKeys.resources(), queryFn: api.resources.list })
export const useClients = () => useQuery({ queryKey: queryKeys.clients(), queryFn: api.clients.list })
export const useClient = (id: ID) => useQuery({ queryKey: queryKeys.client(id), queryFn: () => api.clients.getById(id) })
export const useTimeBlocks = () => useQuery({ queryKey: queryKeys.timeBlocks(), queryFn: api.timeBlocks.list })
export const useAppointments = (range: AppointmentRange = {}) =>
  useQuery({ queryKey: queryKeys.appointments(range), queryFn: () => api.appointments.list(range), placeholderData: (prev) => prev })
export const useAppointment = (id: ID | null) =>
  useQuery({ queryKey: queryKeys.appointment(id ?? ""), queryFn: () => api.appointments.getById(id!), enabled: !!id })
export const useAppointmentByFolio = (folio: string | null) =>
  useQuery({ queryKey: queryKeys.appointmentByFolio(folio ?? ""), queryFn: () => api.appointments.getByFolio(folio!), enabled: !!folio })
export const usePayments = (filter: { appointmentId?: ID; clientId?: ID } = {}) =>
  useQuery({ queryKey: queryKeys.payments(filter), queryFn: () => api.payments.list(filter) })
export const useAvailabilitySnapshot = () =>
  useQuery({ queryKey: queryKeys.availability(), queryFn: api.availabilitySnapshot })

export function errorMessage(error: unknown): string {
  if (error instanceof DomainError) return error.message
  if (error instanceof Error) return error.message
  return "Ocurrió un error inesperado."
}

interface DemoMutationOptions<TData, TVars> extends Omit<UseMutationOptions<TData, Error, TVars>, "mutationFn"> {
  /** Toast shown on success; a function receives the result. */
  success?: string | ((data: TData) => string)
  /** Suppress the automatic error toast (the caller renders the error inline). */
  silentError?: boolean
}

export function useDemoMutation<TData, TVars = void>(
  mutationFn: (vars: TVars) => Promise<TData>,
  { success, silentError, onSuccess, onError, ...options }: DemoMutationOptions<TData, TVars> = {},
) {
  const queryClient = useQueryClient()
  return useMutation<TData, Error, TVars>({
    mutationFn,
    ...options,
    onSuccess: async (data, vars, ctx, mctx) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.all })
      if (success) toast.success(typeof success === "function" ? success(data) : success)
      await onSuccess?.(data, vars, ctx, mctx)
    },
    onError: (error, vars, ctx, mctx) => {
      if (!silentError) toast.error(errorMessage(error))
      onError?.(error, vars, ctx, mctx)
    },
  })
}
