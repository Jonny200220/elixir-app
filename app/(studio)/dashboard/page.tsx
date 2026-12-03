import type { Metadata } from "next"
import { Suspense } from "react"
import { DashboardPage } from "@/features/dashboard/components/dashboard-page"
import { PageSkeleton } from "@/features/services/components/page-skeleton"

export const metadata: Metadata = { title: "Inicio" }

// Suspense: the client page reads the current time and URL data, which are request-time values.
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DashboardPage />
    </Suspense>
  )
}
