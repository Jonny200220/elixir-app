import type { Metadata } from "next"
import { Suspense } from "react"
import { ServicesPage } from "@/features/services/components/services-page"
import { PageSkeleton } from "@/features/services/components/page-skeleton"

export const metadata: Metadata = { title: "Tratamientos" }

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ServicesPage />
    </Suspense>
  )
}
