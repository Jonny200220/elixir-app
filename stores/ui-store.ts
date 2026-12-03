"use client"

import { create } from "zustand"
import type { ID } from "@/types/domain"

/** Values used to pre-fill the appointment editor (from a free slot, a client profile or a duplicate). */
export interface AppointmentDefaults {
  start?: string
  professionalId?: ID
  resourceId?: ID | null
  clientId?: ID
  /** Copy service, client, modality and pricing from this appointment. */
  duplicateOf?: ID
}

export type EditorState = { mode: "create"; defaults: AppointmentDefaults } | { mode: "edit"; appointmentId: ID } | null

interface UIState {
  editor: EditorState
  detailId: ID | null
  blockDialog: { start?: string; professionalId?: ID | null; resourceId?: ID | null } | null
  paletteOpen: boolean
  openCreate: (defaults?: AppointmentDefaults) => void
  openEdit: (appointmentId: ID) => void
  closeEditor: () => void
  openDetail: (id: ID) => void
  closeDetail: () => void
  openBlockDialog: (defaults?: UIState["blockDialog"]) => void
  closeBlockDialog: () => void
  setPaletteOpen: (open: boolean) => void
}

/** UI-only state. Entities never live here: they come from the repositories via TanStack Query. */
export const useUIStore = create<UIState>((set) => ({
  editor: null,
  detailId: null,
  blockDialog: null,
  paletteOpen: false,
  openCreate: (defaults = {}) => set({ editor: { mode: "create", defaults }, detailId: null }),
  openEdit: (appointmentId) => set({ editor: { mode: "edit", appointmentId }, detailId: null }),
  closeEditor: () => set({ editor: null }),
  openDetail: (id) => set({ detailId: id }),
  closeDetail: () => set({ detailId: null }),
  openBlockDialog: (defaults = {}) => set({ blockDialog: defaults ?? {} }),
  closeBlockDialog: () => set({ blockDialog: null }),
  setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
}))
