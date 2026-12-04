import type { Metadata } from "next"
import { Suspense } from "react"
import { ProfessionalsPage } from "@/features/professionals/components/professionals-page"
import { PageSkeleton } from "@/features/services/components/page-skeleton"

export const metadata: Metadata = { title: "Profesionales" }

// Suspense: the client page reads the current time and URL data, which are request-time values.
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProfessionalsPage />
    </Suspense>
  )
}
