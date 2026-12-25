/**
 * Conflict-safe helpers for local + Firestore records.
 *
 * Records carry `updatedAt` (falling back to `createdAt`) so independent
 * devices/tabs can merge by newest version. Per-item collections such as
 * homework and exams also keep tombstone maps so a deletion on one device
 * cannot be resurrected by a stale snapshot from another — while an explicit
 * undo/restore with a newer timestamp can still revive the item.
 */

export interface VersionedItem {
  id: string
  createdAt?: string
  updatedAt?: string
}

export type TombstoneMap = Record<string, string>

export function itemVersion(item: Pick<VersionedItem, 'createdAt' | 'updatedAt'>): string {
  return item.updatedAt || item.createdAt || ''
}

/** Return an ISO timestamp strictly after `after` and the current clock. */
export function nextIsoTimestamp(after?: string): string {
  const now = Date.now()
  const reference = after ? Date.parse(after) : Number.NaN
  const base = Number.isFinite(reference) && reference >= now ? reference : now
  return new Date(base + 1).toISOString()
}

function tombstoneTimestamp(now: string, item: VersionedItem): string {
  const nowTime = Date.parse(now)
  const itemTime = Date.parse(itemVersion(item))
  const base = Math.max(
    Number.isFinite(nowTime) ? nowTime : Date.now(),
    Number.isFinite(itemTime) ? itemTime : 0,
  )
  return new Date(base + 1).toISOString()
}

/**
 * Merge a per-item collection (homework / exams) with tombstone protection.
 * - Absent previous items are tombstoned with a timestamp newer than the item.
 * - Present items win when their `updatedAt`/`createdAt` is newer.
 * - Tombstoned items stay deleted unless an explicit incoming copy is at least
 *   as new as the tombstone (e.g. an undo).
 */
export function mergeTimestampedItems<T extends VersionedItem>(
  previous: readonly T[] | undefined,
  incoming: readonly T[] | undefined,
  previousTombstones: TombstoneMap | undefined,
  now: string,
): { items: T[]; tombstones: TombstoneMap } {
  const prev = previous ?? []
  const next = incoming ?? []
  const tombstones: TombstoneMap = { ...(previousTombstones ?? {}) }
  const incomingIds = new Set(next.map((item) => item.id))

  for (const item of prev) {
    if (!incomingIds.has(item.id)) {
      tombstones[item.id] = tombstoneTimestamp(now, item)
    }
  }

  const byId = new Map<string, T>()
  for (const item of prev) byId.set(item.id, item)
  for (const item of next) {
    const existing = byId.get(item.id)
    if (!existing || itemVersion(item) >= itemVersion(existing)) {
      byId.set(item.id, item)
    }
  }

  for (const item of next) {
    const death = tombstones[item.id]
    if (death && itemVersion(item) >= death) delete tombstones[item.id]
  }

  const items: T[] = []
  for (const item of byId.values()) {
    const death = tombstones[item.id]
    if (death && itemVersion(item) < death) continue
    items.push(item)
  }

  return { items, tombstones }
}

/**
 * Hide per-item records that have a newer tombstone. Deletions on another
 * device therefore stay deleted even if a concurrent stale write re-added the
 * whole array to the document.
 */
export function filterTombstonedItems<T extends VersionedItem>(
  items: T[] | undefined,
  tombstones: TombstoneMap | undefined,
): T[] | undefined {
  if (!items || !tombstones) return items
  const alive = items.filter((item) => {
    const death = tombstones[item.id]
    return !death || itemVersion(item) >= death
  })
  if (alive.length === items.length) return items
  return alive.length > 0 ? alive : undefined
}

/** Union two record arrays by id, keeping the newest version of each record. */
export function mergeVersionedRecords<T extends VersionedItem>(
  current: readonly T[],
  incoming: readonly T[],
): T[] {
  const byId = new Map<string, T>()
  for (const item of current) byId.set(item.id, item)
  for (const item of incoming) {
    const existing = byId.get(item.id)
    if (!existing || itemVersion(item) >= itemVersion(existing)) {
      byId.set(item.id, item)
    }
  }
  return [...byId.values()]
}

/** Union two tombstone maps, keeping the newest deletion timestamp per id. */
export function mergeTombstones(
  current: TombstoneMap | undefined,
  incoming: TombstoneMap | undefined,
): TombstoneMap {
  const merged: TombstoneMap = { ...(current ?? {}) }
  Object.entries(incoming ?? {}).forEach(([id, timestamp]) => {
    const existing = merged[id]
    if (!existing || timestamp > existing) merged[id] = timestamp
  })
  return merged
}

/**
 * Merge two per-item collections without treating a simple absence as a
 * deletion; only explicit tombstones remove items, and newer items revive.
 */
export function mergeTombstonedItems<T extends VersionedItem>(
  current: readonly T[] | undefined,
  incoming: readonly T[] | undefined,
  currentTombstones: TombstoneMap | undefined,
  incomingTombstones: TombstoneMap | undefined,
): { items: T[]; tombstones: TombstoneMap } {
  const tombstones = mergeTombstones(currentTombstones, incomingTombstones)
  const items = filterTombstonedItems(
    mergeVersionedRecords(current ?? [], incoming ?? []),
    tombstones,
  )
  return { items: items ?? [], tombstones }
}
