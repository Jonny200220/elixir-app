import { PageContainer } from "@/components/shared/page-header"
import { Skeleton } from "@/components/ui/skeleton"

/** Static fallback rendered while URL-dependent client pages resolve. */
export function PageSkeleton() {
  return (
    <PageContainer>
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-9 w-full max-w-xl" />
      <div className="flex flex-col gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    </PageContainer>
  )
}
