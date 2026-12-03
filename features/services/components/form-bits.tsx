"use client"

import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

/** Label + control + inline error/hint. The control should set `aria-invalid` and `aria-describedby={errorId(id)}`. */
export function FormField({
  id,
  label,
  error,
  hint,
  children,
  className,
}: {
  id: string
  label: React.ReactNode
  error?: string
  hint?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p id={errorId(id)} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  )
}

export const errorId = (id: string) => `${id}-error`

/** Props for an input that may be invalid. */
export function invalidProps(id: string, error?: string) {
  return { id, "aria-invalid": error ? true : undefined, "aria-describedby": error ? errorId(id) : undefined }
}

export interface ChoiceOption {
  value: string
  label: string
  hint?: string
}

/** Multi-select rendered as a list of labelled checkboxes. */
export function ChoiceList({
  legend,
  options,
  value,
  onChange,
  emptyText = "No hay opciones disponibles.",
  error,
  columns = 2,
}: {
  legend: string
  options: ChoiceOption[]
  value: string[]
  onChange: (value: string[]) => void
  emptyText?: string
  error?: string
  columns?: 1 | 2 | 3
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2" aria-invalid={error ? true : undefined}>
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      {options.length === 0 ? (
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        <div className={cn("grid gap-2", columns === 2 && "sm:grid-cols-2", columns === 3 && "sm:grid-cols-3")}>
          {options.map((o) => {
            const checked = value.includes(o.value)
            return (
              <label
                key={o.value}
                className={cn(
                  "flex cursor-pointer items-start gap-2 rounded-xl border px-3 py-2 text-sm transition-colors hover:bg-muted/50",
                  checked && "border-primary/40 bg-primary/5",
                )}
              >
                <Checkbox
                  className="mt-0.5"
                  checked={checked}
                  onCheckedChange={(c) => onChange(c ? [...value, o.value] : value.filter((x) => x !== o.value))}
                />
                <span className="flex min-w-0 flex-col">
                  <span>{o.label}</span>
                  {o.hint ? <span className="text-xs text-muted-foreground">{o.hint}</span> : null}
                </span>
              </label>
            )
          })}
        </div>
      )}
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </fieldset>
  )
}

/** Parses a non-negative integer from a text input; returns NaN when invalid. */
export function parseInteger(value: string): number {
  if (!/^\s*\d+\s*$/.test(value)) return Number.NaN
  return Number(value)
}
