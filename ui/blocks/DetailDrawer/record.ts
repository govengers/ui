// record: what the drawer shows. The live read of the open record, what the page knows of it until that has
// answered, and the last one shown while the next is on its way, so that no step empties the panel.
import { computed, effectScope, onScopeDispose, shallowRef, watch, type ComputedRef, type EffectScope, type ShallowRef } from 'vue'
import type { ApiError, LiveTarget, NetworkError } from '@/api/runtime'
import { useLive, useLiveConnection, type LiveRead } from '@/api/vue'
import type { TableKey } from '../../Table/Table.vue'

export interface Shown<Item> {
  id: TableKey
  /** undefined: not there yet, or refused. */
  item: Item | undefined
}

export interface RecordOptions<Item> {
  /** The open one; null while it is closed. */
  id: () => TableKey | null
  target: () => LiveTarget<{ id: string }, Item> | undefined
  /** The open one as the page has it, from the row that was pressed. */
  known: () => Item | undefined
}

/** So long the one before stays while nothing is known of the next, in ms: most answers come sooner, and nothing flickers. */
const patience = 300

export function useRecord<Item>({ id, target, known }: RecordOptions<Item>): { shown: ShallowRef<Shown<Item> | undefined>; error: ComputedRef<ApiError | NetworkError | undefined>; retry: () => void } {
  const connection = target() ? useLiveConnection() : undefined
  const live = shallowRef<LiveRead<Item>>()
  /** What the read said, and of whom: while a step is on its way it still holds the one before. */
  const read = shallowRef<{ id: TableKey; item: Item }>()
  let scope: EffectScope | undefined
  // Subscribed only while it is open.
  watch(() => target() !== undefined && id() !== null, (open) => {
    scope?.stop()
    live.value = read.value = scope = undefined
    if (!open || connection === undefined) return
    scope = effectScope()
    scope.run(() => {
      live.value = useLive(target()!, () => ({ id: String(id() ?? '') }), { connection })
      watch(live.value.data, (item) => {
        const of = id()
        // Without an item somebody else is signed in now: what was read is not for them.
        read.value = item === undefined || of === null ? undefined : { id: of, item }
      }, { flush: 'sync', immediate: true })
    })
  }, { immediate: true })

  const item = computed(() => (read.value !== undefined && read.value.id === id() ? read.value.item : known()))
  const error = computed(() => live.value?.error.value)
  const shown = shallowRef<Shown<Item>>()
  let timer: ReturnType<typeof setTimeout> | undefined
  watch([id, item, error] as const, ([now, record], before) => {
    clearTimeout(timer)
    // What was shown leaves with the panel.
    if (now === null) return
    const opens = before?.[0] === null || shown.value === undefined
    if (record !== undefined || opens || shown.value!.id === now || error.value !== undefined) shown.value = { id: now, item: record }
    else timer = setTimeout(() => (shown.value = { id: now, item: undefined }), patience)
  }, { immediate: true })
  onScopeDispose(() => {
    clearTimeout(timer)
    scope?.stop()
  })
  return { shown, error, retry: () => live.value?.retry() }
}
