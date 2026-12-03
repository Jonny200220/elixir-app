import Link from "next/link"
import { Construction } from "lucide-react"
import { PageContainer, PageHeader } from "./page-header"
import { buttonVariants } from "@/components/ui/button"

/**
 * Honest placeholder for modules scheduled after the P0 phase. It states what is
 * pending instead of showing controls that pretend to work.
 */
export function PendingModule({ title, phase, scope }: { title: string; phase: string; scope: string[] }) {
  return (
    <PageContainer>
      <PageHeader title={title} description={`Módulo planificado para la ${phase}. Aún no está implementado en esta demo.`} />
      <div className="flex flex-col gap-4 rounded-xl border border-dashed p-6">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Construction className="size-4 text-muted-foreground" aria-hidden /> Alcance pendiente
        </div>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {scope.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Link href="/agenda" className={buttonVariants({ variant: "default", size: "sm" })}>
            Ir a la agenda
          </Link>
          <Link href="/reservaciones" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Ver reservaciones
          </Link>
        </div>
      </div>
    </PageContainer>
  )
}
