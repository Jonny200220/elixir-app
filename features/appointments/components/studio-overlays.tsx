"use client"

import { AppointmentDetailSheet } from "./appointment-detail-sheet"
import { AppointmentEditor } from "./appointment-editor"
import { TimeBlockDialog } from "./time-block-dialog"

/** Global appointment overlays, available from every studio page through the UI store. */
export function StudioOverlays() {
  return (
    <>
      <AppointmentDetailSheet />
      <AppointmentEditor />
      <TimeBlockDialog />
    </>
  )
}
