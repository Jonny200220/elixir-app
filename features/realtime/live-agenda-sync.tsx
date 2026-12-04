"use client"

import { useEffect } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { getBrowserClient } from "@/lib/supabase/client"
import { queryKeys } from "@/lib/queries"

/**
 * Refreshes studio data when appointments or time blocks change anywhere
 * (public bookings, other staff devices). Realtime applies the same RLS policies,
 * so a worker is only notified about their own appointments.
 */
export function LiveAgendaSync() {
  const queryClient = useQueryClient()
  useEffect(() => {
    const supabase = getBrowserClient()
    let timer: ReturnType<typeof setTimeout> | undefined
    const refresh = () => {
      clearTimeout(timer)
      timer = setTimeout(() => void queryClient.invalidateQueries({ queryKey: queryKeys.all }), 300)
    }
    const channel = supabase
      .channel("studio-agenda")
      .on("postgres_changes", { event: "*", schema: "public", table: "appointments" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "time_blocks" }, refresh)
      .subscribe()
    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [queryClient])
  return null
}
