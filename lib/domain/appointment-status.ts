import type { AppointmentSource, AppointmentStatus, PaymentMethod, PaymentStatus } from "@/types/domain"

const TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["arrived", "cancelled", "no_show", "pending"],
  arrived: ["in_progress", "cancelled"],
  in_progress: ["completed"],
  completed: [],
  cancelled: [],
  no_show: [],
}

export const nextStatuses = (from: AppointmentStatus): AppointmentStatus[] => TRANSITIONS[from]
export const canTransition = (from: AppointmentStatus, to: AppointmentStatus): boolean => TRANSITIONS[from].includes(to)

/** Appointments whose time, professional and resource can still be changed. */
export const isEditable = (status: AppointmentStatus): boolean => !["completed", "cancelled", "no_show"].includes(status)

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  pending: "Pendiente de confirmación",
  confirmed: "Confirmada",
  arrived: "Cliente presente",
  in_progress: "En tratamiento",
  completed: "Completada",
  cancelled: "Cancelada",
  no_show: "No asistió",
}

export const STATUS_SHORT: Record<AppointmentStatus, string> = {
  pending: "Pendiente",
  confirmed: "Confirmada",
  arrived: "Presente",
  in_progress: "En curso",
  completed: "Completada",
  cancelled: "Cancelada",
  no_show: "No asistió",
}

/** Action label shown on the button that moves an appointment to this status. */
export const STATUS_ACTION: Record<AppointmentStatus, string> = {
  pending: "Marcar pendiente",
  confirmed: "Confirmar",
  arrived: "Registrar llegada",
  in_progress: "Iniciar tratamiento",
  completed: "Completar",
  cancelled: "Cancelar cita",
  no_show: "No asistió",
}

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: "Pago pendiente",
  deposit: "Anticipo recibido",
  partial: "Pago parcial",
  paid: "Pagado",
  refunded: "Reembolsado",
}

export const SOURCE_LABEL: Record<AppointmentSource, string> = {
  web: "Web",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  manual: "Manual",
  other: "Otro",
}

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: "Efectivo",
  transfer: "Transferencia",
  card: "Tarjeta",
  other: "Otro",
}

export const MODALITY_LABEL = { studio: "En estudio", home: "A domicilio" } as const
