"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { DomainError } from "@/lib/data/api"
import type { ActionResult } from "@/lib/data/result"
import { getPublicBookingAction, getPublicCatalogAction, getPublicSlotsAction, type PublicSlotQuery } from "./public-actions"

async function unwrap<T>(pending: Promise<ActionResult<T>>): Promise<T> {
  const result = await pending
  if (!result.ok) throw new DomainError(result.error, result.conflicts ?? [])
  return result.data
}

export const publicKeys = {
  all: ["public"] as const,
  catalog: () => ["public", "catalog"] as const,
  slots: (q: PublicSlotQuery | null) => ["public", "slots", q] as const,
  booking: (folio: string, key: string) => ["public", "booking", folio, key] as const,
}

export const usePublicCatalog = () =>
  useQuery({ queryKey: publicKeys.catalog(), queryFn: () => unwrap(getPublicCatalogAction()), staleTime: 5 * 60_000 })

/** Slots are computed on the server against the whole agenda; refreshed often because others book too. */
export const usePublicSlots = (q: PublicSlotQuery | null) =>
  useQuery({
    queryKey: publicKeys.slots(q),
    queryFn: () => unwrap(getPublicSlotsAction(q!)),
    enabled: q !== null,
    staleTime: 15_000,
    placeholderData: keepPreviousData,
  })

export const usePublicBooking = (folio: string | null, key: string | null) =>
  useQuery({
    queryKey: publicKeys.booking(folio ?? "", key ?? ""),
    queryFn: () => unwrap(getPublicBookingAction(folio!, key!)),
    enabled: Boolean(folio && key),
  })

export { unwrap as unwrapPublic }
