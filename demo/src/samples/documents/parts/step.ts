// On a phone what is opened from a list fills the screen, so it is a step of its own: Back, or a swipe,
// leads to the list again and not out of the view, and a link to it opens it. Beside its list it is none.
import { computed, ref, watch, type Ref, type WritableComputedRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { textIn, useAddress } from '../../../../../ui/address'
import type { PaneName } from '../../../../../ui/Panes/Panes.vue'

/** The page before this one in the history is the list itself: closing goes back to it and leaves nothing behind. `name`: what in the address says that something is open. */
export function cameFromList(path: string, name: string): boolean {
  const before: unknown = (history.state as Record<string, unknown> | null)?.['back']
  return typeof before === 'string' && before.split('?')[0] === path && !new RegExp(`[?&]${name}=`).test(before)
}

/** The model of Panes. `phone`: there is one pane at a time. `list` and `opened`: from which one to which one leads the step. */
export function useStep(phone: Readonly<Ref<boolean>>, list: PaneName, opened: PaneName): WritableComputedRef<PaneName> {
  const route = useRoute()
  const router = useRouter()
  const { query, write } = useAddress()
  const inAddress = computed(() => textIn(query.value, 'open') !== undefined)
  const pane = ref(inAddress.value ? opened : list)
  watch(inAddress, (now) => { pane.value = now ? opened : list }, { flush: 'sync' })
  return computed({
    get: () => pane.value,
    set(to) {
      pane.value = to
      if (to === opened && phone.value && !inAddress.value) write({ open: '1' }, 'push')
      else if (to !== opened && inAddress.value) { if (cameFromList(route.path, 'open')) router.back(); else write({ open: undefined }) }
    },
  })
}
