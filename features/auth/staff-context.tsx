"use client"

import { createContext, use, useEffect, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import { canAccessPath, type Staff } from "@/lib/auth/permissions"

const StaffContext = createContext<Promise<Staff | null> | null>(null)

/** Receives the (unawaited) session promise from the studio layout. */
export function StaffProvider({ staffPromise, children }: { staffPromise: Promise<Staff | null>; children: ReactNode }) {
  return <StaffContext value={staffPromise}>{children}</StaffContext>
}

/** Suspends until the session resolves; call it behind a <Suspense> boundary. */
export function useStaff(): Staff | null {
  const promise = use(StaffContext)
  if (!promise) throw new Error("useStaff must be used within a StaffProvider")
  return use(promise)
}

/**
 * Sends signed-out or unauthorized users to the login page, and workers away from
 * admin-only sections. Data itself is protected by RLS and Server Actions.
 */
export function StaffGate() {
  const staff = useStaff()
  const pathname = usePathname()
  const router = useRouter()
  useEffect(() => {
    if (!staff) router.replace(`/login?next=${encodeURIComponent(pathname)}`)
    else if (!canAccessPath(staff, pathname)) router.replace("/agenda")
  }, [staff, pathname, router])
  return null
}
