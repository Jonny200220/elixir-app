import type { Metadata } from "next"
import { Suspense } from "react"
import { ResourcesPage } from "@/features/resources/components/resources-page"
import { PageSkeleton } from "@/features/services/components/page-skeleton"

export const metadata: Metadata = { title: "Cabinas y recursos" }

// Suspense: the client page reads the current time and URL data, which are request-time values.
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ResourcesPage />
    </Suspense>
  )
}
