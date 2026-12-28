// One part of the list with its ticked fixes: a read that answers "what if" for every tick. The part
// before stays on the screen until the next one is there, but not for long: then its place is held.
import { computed, onScopeDispose, ref, watch, type ComputedRef, type Ref } from 'vue'
import { useLive } from '@/api/vue'
import type { FixKind } from '../rules/fixes'
import { live } from '../world'
import type { ShortageDetail } from '../world/reads'

/** How long the part before may stand under the name of the next one, in ms. */
const patience = 300

export interface OpenShortage {
  detail: ComputedRef<ShortageDetail | undefined>
  /** Nothing to show yet: a skeleton takes the place. */
  loading: ComputedRef<boolean>
  /** The last figures are on the screen, but they are not from now. */
  failed: ComputedRef<boolean>
  /** There is no such part. */
  unknown: ComputedRef<boolean>
  retry: () => void
}

export function useShortage(part: Ref<string | undefined>, picks: Ref<readonly FixKind[]>): OpenShortage {
  const read = useLive(live.shortage, () => ({ item: part.value ?? 'AC-650', fixes: picks.value.join(',') }))
  const other = computed(() => read.data.value !== undefined && read.data.value.item !== part.value)
  const late = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(other, (is) => {
    clearTimeout(timer)
    late.value = false
    if (is) timer = setTimeout(() => { late.value = true }, patience)
  })
  onScopeDispose(() => clearTimeout(timer))
  const unknown = computed(() => read.error.value !== undefined && 'code' in read.error.value && read.error.value.code === 'not_found')
  return {
    unknown,
    detail: computed(() => (other.value && late.value ? undefined : read.data.value)),
    loading: computed(() => read.error.value === undefined && (read.data.value === undefined || (other.value && late.value))),
    failed: computed(() => read.error.value !== undefined && !unknown.value),
    retry: read.retry,
  }
}
