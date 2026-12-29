// The last picks of a CommandPalette, kept in this browser for one identity: they never show to the next
// account, and go with the session as the runtime's own snapshots do (livewire D66).
import { computed, onScopeDispose, readonly, shallowRef, watch, type Ref, type ShallowRef } from 'vue'
import { useLivePair, useLiveStatus } from '@/api/vue'
import type { RecentPick } from './palette'

/** The recent picks with `pick` first, without duplicates, at most `max`. */
export function addRecent(recent: readonly RecentPick[], pick: RecentPick, max = 6): RecentPick[] {
  return [pick, ...recent.filter((entry) => entry.group !== pick.group || entry.id !== pick.id)].slice(0, max)
}

/** localStorage, or none where there is none or the browser blocks it (its getter throws). */
export function defaultStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}

/** The storage key of one identity's picks. None without a prefix or an identity: an anonymous pair would share them with everyone. */
export function recentKey(prefix: string, identity: string): string {
  return prefix === '' || identity === '' ? '' : `${prefix}:${identity}`
}

export function removeRecent(storage: Pick<Storage, 'removeItem'> | undefined, key: string): void {
  try {
    storage?.removeItem(key)
  } catch {
    // ponytail: a storage that refuses the removal keeps the picks
  }
}

/** A full or refusing storage keeps them for this page only. */
export function writeRecent(storage: Pick<Storage, 'setItem'> | undefined, key: string, recent: readonly RecentPick[]): void {
  try {
    storage?.setItem(key, JSON.stringify(recent))
  } catch {
    // ponytail: the picks live until reload when storage refuses them
  }
}

/** The stored picks; anything unreadable counts as none. */
export function readRecent(storage: Pick<Storage, 'getItem'> | undefined, key: string): RecentPick[] {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(key) ?? '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.filter((entry): entry is RecentPick =>
      typeof entry === 'object' && entry !== null && typeof entry.group === 'string' && typeof entry.id === 'string' && typeof entry.label === 'string')
  } catch {
    return []
  }
}

/** The picks of whoever is signed in. `prefix` begins the storage key; empty keeps none. */
export function useRecent(prefix: () => string): { recent: Readonly<ShallowRef<readonly RecentPick[]>>; remember: (pick: RecentPick) => void } {
  const pair = useLivePair()
  const status = useLiveStatus()
  const storage = defaultStorage()
  // An ended connection (logout, 4401) has no identity to show picks of.
  const key: Ref<string> = computed(() => (status.value === 'ended' ? '' : recentKey(prefix(), pair.value.identity)))
  const recent = shallowRef<readonly RecentPick[]>([])
  watch(key, (now) => (recent.value = now ? readRecent(storage, now) : []), { immediate: true })
  // Each pair is followed until the palette unmounts, also after a newer pair replaced it.
  const stops: Array<() => void> = []
  watch(pair, (current) => {
    const own = recentKey(prefix(), current.identity)
    if (own) stops.push(current.connection.onStatus((changed) => changed === 'ended' && removeRecent(storage, own)))
  }, { immediate: true })
  onScopeDispose(() => { for (const stop of stops) stop() })
  return {
    recent: readonly(recent) as Readonly<ShallowRef<readonly RecentPick[]>>,
    remember(pick) {
      // Only under a key: the watch on the key is what drops the picks at the end or for a new identity.
      if (!key.value) return
      recent.value = addRecent(recent.value, pick)
      writeRecent(storage, key.value, recent.value)
    },
  }
}
