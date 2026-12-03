/**
 * Local demo database persisted in localStorage.
 *
 * - Single source of truth for every entity (TanStack Query only caches it).
 * - Versioned schema; corrupt or outdated data is backed up and replaced by the seed.
 * - Writes are serialized through a queue and always start from the latest stored
 *   state, so double clicks and other tabs cannot interleave half-applied changes.
 * - Never touched during SSR: every accessor throws when `window` is missing.
 */
import type { DemoDatabase } from "@/types/domain"
import { createSeed, SCHEMA_VERSION } from "./seed"

export const STORAGE_KEY = "elixir-studio:db"
const CORRUPT_KEY_PREFIX = "elixir-studio:db-corrupt:"
/** Simulated network latency, so loading states are visible and realistic. */
const LATENCY_MS = 120

type Listener = (reason: "write" | "external" | "reset") => void

const listeners = new Set<Listener>()
let memory: DemoDatabase | null = null
let recoveredFromCorruption = false
let queue: Promise<unknown> = Promise.resolve()

function assertBrowser() {
  if (typeof window === "undefined") {
    throw new Error("The demo database is only available in the browser.")
  }
}

function isDatabase(value: unknown): value is DemoDatabase {
  if (!value || typeof value !== "object") return false
  const db = value as Record<string, unknown>
  return (
    db.schemaVersion === SCHEMA_VERSION &&
    typeof db.settings === "object" &&
    ["categories", "services", "professionals", "resources", "clients", "appointments", "timeBlocks", "payments"].every((k) =>
      Array.isArray(db[k]),
    ) &&
    typeof (db.counters as { folio?: unknown } | undefined)?.folio === "number"
  )
}

function persist(db: DemoDatabase) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
  } catch {
    // Quota exceeded or storage disabled: keep working in memory for this session.
  }
  memory = db
}

function load(): DemoDatabase {
  let raw: string | null = null
  try {
    raw = window.localStorage.getItem(STORAGE_KEY)
  } catch {
    raw = null
  }
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw)
      if (isDatabase(parsed)) return parsed
    } catch {
      // fall through to recovery
    }
    try {
      window.localStorage.setItem(`${CORRUPT_KEY_PREFIX}${Date.now()}`, raw)
    } catch {
      // ignore
    }
    recoveredFromCorruption = true
  }
  const seed = createSeed()
  persist(seed)
  return seed
}

/** Current snapshot. Reads the stored copy so changes from other tabs are seen. */
export function readDb(): DemoDatabase {
  assertBrowser()
  memory = load()
  return memory
}

const delay = () => new Promise((r) => setTimeout(r, LATENCY_MS))

/** Async read with simulated latency; returns a deep copy the caller may not mutate the store with. */
export async function query<T>(select: (db: DemoDatabase) => T): Promise<T> {
  assertBrowser()
  await delay()
  return structuredClone(select(readDb()))
}

/**
 * Serialized write. `mutate` receives a draft copy of the latest state; if it throws,
 * nothing is persisted.
 */
export function transact<T>(mutate: (draft: DemoDatabase) => T): Promise<T> {
  assertBrowser()
  const run = async () => {
    await delay()
    const draft = structuredClone(readDb())
    const result = mutate(draft)
    persist(draft)
    listeners.forEach((l) => l("write"))
    return structuredClone(result)
  }
  const next = queue.then(run, run)
  queue = next.catch(() => undefined)
  return next
}

export async function resetDemoData(): Promise<void> {
  assertBrowser()
  await (queue = queue.then(async () => {
    await delay()
    persist(createSeed())
    listeners.forEach((l) => l("reset"))
  }))
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Invalidates caches when another tab writes. Returns a cleanup function. */
export function listenToOtherTabs(): () => void {
  assertBrowser()
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) listeners.forEach((l) => l("external"))
  }
  window.addEventListener("storage", onStorage)
  return () => window.removeEventListener("storage", onStorage)
}

/** True once per page load when stored data had to be replaced. */
export function consumeRecoveryNotice(): boolean {
  if (typeof window === "undefined") return false
  if (!memory) readDb()
  const value = recoveredFromCorruption
  recoveredFromCorruption = false
  return value
}

export function newId(prefix: string): string {
  const rnd = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2)
  return `${prefix}-${rnd.slice(0, 8)}`
}
