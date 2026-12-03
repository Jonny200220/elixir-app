"use client"

import { useEffect, useState } from "react"
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query"
import { ThemeProvider } from "next-themes"
import { toast } from "sonner"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { consumeRecoveryNotice, listenToOtherTabs, subscribe } from "@/mocks/db"
import { queryKeys } from "@/lib/queries"

/** Keeps the query cache in sync with the local database (other tabs, resets) once mounted. */
function DemoDataSync() {
  const queryClient = useQueryClient()
  useEffect(() => {
    const stopTabs = listenToOtherTabs()
    const unsubscribe = subscribe((reason) => {
      if (reason !== "write") queryClient.invalidateQueries({ queryKey: queryKeys.all })
    })
    if (consumeRecoveryNotice()) {
      toast.warning("Los datos locales estaban dañados o eran de otra versión. Se restauraron los datos de demostración.")
    }
    return () => {
      stopTabs()
      unsubscribe()
    }
  }, [queryClient])
  return null
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: false },
          mutations: { retry: false },
        },
      }),
  )
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <DemoDataSync />
          {children}
          <Toaster richColors position="top-right" closeButton />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  )
}
