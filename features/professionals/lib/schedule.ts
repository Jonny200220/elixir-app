import type { ProfessionalSchedule, ScheduleDay, Weekday } from "@/types/domain"

/** Monday-first display order. */
export const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 0]

export const WEEKDAY_LABEL: Record<Weekday, string> = {
  0: "Domingo",
  1: "Lunes",
  2: "Martes",
  3: "Miércoles",
  4: "Jueves",
  5: "Viernes",
  6: "Sábado",
}

export const WEEKDAY_SHORT: Record<Weekday, string> = { 0: "Dom", 1: "Lun", 2: "Mar", 3: "Mié", 4: "Jue", 5: "Vie", 6: "Sáb" }

export const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number)
  return h * 60 + m
}

/** Working minutes of a day: span minus breaks (clipped to the span). */
export function workingMinutes(day: ScheduleDay): number {
  if (!day.enabled) return 0
  const start = toMinutes(day.start)
  const end = toMinutes(day.end)
  if (end <= start) return 0
  const breaks = day.breaks.reduce((sum, b) => sum + Math.max(0, Math.min(end, toMinutes(b.end)) - Math.max(start, toMinutes(b.start))), 0)
  return Math.max(0, end - start - breaks)
}

/** Returns a Spanish error per weekday, or an empty object when the schedule is valid. */
export function validateSchedule(schedule: ProfessionalSchedule): Partial<Record<Weekday, string>> {
  const errors: Partial<Record<Weekday, string>> = {}
  for (const d of WEEKDAYS) {
    const day = schedule[d]
    if (!day.enabled) continue
    if (!day.start || !day.end || toMinutes(day.end) <= toMinutes(day.start)) {
      errors[d] = "La hora de salida debe ser posterior a la de entrada."
      continue
    }
    const sorted = [...day.breaks].sort((a, b) => a.start.localeCompare(b.start))
    for (let i = 0; i < sorted.length; i++) {
      const b = sorted[i]
      if (!b.start || !b.end || toMinutes(b.end) <= toMinutes(b.start)) {
        errors[d] = "Cada descanso necesita un fin posterior a su inicio."
        break
      }
      if (toMinutes(b.start) < toMinutes(day.start) || toMinutes(b.end) > toMinutes(day.end)) {
        errors[d] = "Los descansos deben quedar dentro del horario."
        break
      }
      if (i > 0 && toMinutes(b.start) < toMinutes(sorted[i - 1].end)) {
        errors[d] = "Los descansos no pueden traslaparse."
        break
      }
    }
  }
  return errors
}

export function scheduleSummary(schedule: ProfessionalSchedule): string {
  const enabled = WEEKDAYS.filter((d) => schedule[d].enabled)
  if (enabled.length === 0) return "Sin días laborales"
  return enabled.map((d) => `${WEEKDAY_SHORT[d]} ${schedule[d].start}–${schedule[d].end}`).join(" · ")
}
