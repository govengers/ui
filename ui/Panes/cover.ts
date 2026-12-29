// On a phone what was opened may lie over the whole screen, the bars of the application, too. What it came
// from stays where it was, and the bars are there again as soon as the way back begins.
import { nextTick, ref, watch, type Ref } from 'vue'

export interface Cover {
  /** `in` while it covers, `out` until it has slid away. */
  state: Ref<'in' | 'out' | undefined>
  /** How far the place in the page is from the edges of the screen, and the line it has above it, in px. */
  frame: Ref<{ top: number; bottom: number; line: number }>
}

export function useCover(root: Readonly<Ref<HTMLElement | null>>, covers: () => boolean): Cover {
  const state: Cover['state'] = ref()
  const frame: Cover['frame'] = ref({ top: 0, bottom: 0, line: 0 })
  watch(covers, async (now) => {
    if (now) {
      const was = state.value === undefined ? root.value?.getBoundingClientRect() : undefined
      const line = root.value?.clientTop ?? 0
      state.value = 'in'
      if (!was) return
      await nextTick()
      // Against itself, not against the window: a frame around the page may hold it, too.
      const all = root.value?.getBoundingClientRect()
      if (all) frame.value = { top: was.top - all.top, bottom: all.bottom - was.bottom, line }
    } else if (state.value) {
      state.value = 'out'
      await nextTick()
      await Promise.allSettled([...root.value?.children ?? []].flatMap((pane) => pane.getAnimations?.() ?? []).map(({ finished }) => finished))
      if (!covers()) state.value = undefined
    }
  })
  return { state, frame }
}
