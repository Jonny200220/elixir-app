import type { Metadata } from "next"
import { Suspense } from "react"
import { ClientProfile } from "@/features/clients/components/client-profile"
import { PageSkeleton } from "@/features/services/components/page-skeleton"

export const metadata: Metadata = { title: "Ficha de cliente" }

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ClientProfile />
    </Suspense>
  )
}
