"use client"

import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"
import type { AppointmentModality, AppointmentStatus, ID } from "@/types/domain"

export type AgendaView = "week" | "day" | "month" | "list" | "professional" | "resource"

export interface AgendaFilters {
  professionalIds: ID[]
  categoryIds: ID[]
  statuses: AppointmentStatus[]
  modality: AppointmentModality | "all"
  resourceIds: ID[]
}

export const EMPTY_FILTERS: AgendaFilters = { professionalIds: [], categoryIds: [], statuses: [], modality: "all", resourceIds: [] }

interface AgendaState {
  view: AgendaView
  /** Anchor date as ISO string; empty until mounted (avoids SSR/client mismatch); not persisted. */
  date: string
  filters: AgendaFilters
  setView: (view: AgendaView) => void
  setDate: (date: Date) => void
  setFilters: (patch: Partial<AgendaFilters>) => void
  resetFilters: () => void
}

/** Per-viewer agenda preferences (view and filters). Entities never live here. */
export const useAgendaStore = create<AgendaState>()(
  persist(
    (set) => ({
      view: "week",
      date: "",
      filters: EMPTY_FILTERS,
      setView: (view) => set({ view }),
      setDate: (date) => set({ date: date.toISOString() }),
      setFilters: (patch) => set((s) => ({ filters: { ...s.filters, ...patch } })),
      resetFilters: () => set({ filters: EMPTY_FILTERS }),
    }),
    {
      name: "elixir-studio:agenda-ui",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ view: s.view, filters: s.filters }),
      skipHydration: true,
    },
  ),
)

export const activeFilterCount = (f: AgendaFilters) =>
  f.professionalIds.length + f.categoryIds.length + f.statuses.length + f.resourceIds.length + (f.modality === "all" ? 0 : 1)
