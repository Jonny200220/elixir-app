"use client"

import { useCallback, useEffect, useState } from "react"

const STORAGE_KEY = "elixir-demo:booking-key"

function newKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `bk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

/**
 * One idempotency key per wizard session, kept in sessionStorage so a retry,
 * double click or reload sends the same key and never creates a second appointment.
 * Created in an effect: storage and random values are never read during SSR.
 */
export function useBookingKey() {
  const [key, setKey] = useState<string | null>(null)

  useEffect(() => {
    let stored: string | null = null
    try {
      stored = sessionStorage.getItem(STORAGE_KEY)
      if (!stored) {
        stored = newKey()
        sessionStorage.setItem(STORAGE_KEY, stored)
      }
    } catch {
      stored = newKey()
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only value, read once after mount
    setKey(stored)
  }, [])

  /** Called after a confirmed booking so the next visit starts a new session. */
  const release = useCallback(() => {
    try {
      sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      // storage unavailable: nothing to release
    }
  }, [])

  return { key, release }
}
