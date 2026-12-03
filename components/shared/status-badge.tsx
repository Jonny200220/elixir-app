import { cn } from "@/lib/utils"
import type { AppointmentStatus, PaymentStatus } from "@/types/domain"
import { PAYMENT_STATUS_LABEL, STATUS_LABEL, STATUS_SHORT } from "@/lib/domain/appointment-status"

export const STATUS_CLASSES: Record<AppointmentStatus, string> = {
  pending: "bg-status-pending text-status-pending-foreground border-status-pending-foreground/25",
  confirmed: "bg-status-confirmed text-status-confirmed-foreground border-status-confirmed-foreground/25",
  arrived: "bg-status-arrived text-status-arrived-foreground border-status-arrived-foreground/25",
  in_progress: "bg-status-in-progress text-status-in-progress-foreground border-status-in-progress-foreground/25",
  completed: "bg-status-completed text-status-completed-foreground border-status-completed-foreground/25",
  cancelled: "bg-status-cancelled text-status-cancelled-foreground border-status-cancelled-foreground/25 line-through",
  no_show: "bg-status-no-show text-status-no-show-foreground border-status-no-show-foreground/25",
}

export function StatusBadge({ status, short, className }: { status: AppointmentStatus; short?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap no-underline",
        STATUS_CLASSES[status],
        status === "cancelled" && "line-through",
        className,
      )}
    >
      {short ? STATUS_SHORT[status] : STATUS_LABEL[status]}
    </span>
  )
}

const PAYMENT_CLASSES: Record<PaymentStatus, string> = {
  pending: "border-border text-muted-foreground",
  deposit: "border-status-pending-foreground/30 text-status-pending-foreground",
  partial: "border-status-pending-foreground/30 text-status-pending-foreground",
  paid: "border-status-completed-foreground/30 text-status-completed-foreground",
  refunded: "border-status-cancelled-foreground/30 text-status-cancelled-foreground",
}

export function PaymentBadge({ status, className }: { status: PaymentStatus; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap", PAYMENT_CLASSES[status], className)}>
      {PAYMENT_STATUS_LABEL[status]}
    </span>
  )
}
