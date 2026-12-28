// The width of the dock: pulled at its inner edge or set with the arrow keys, kept in this browser. It
// is the token itself (--ui-dock-w on <html>), so that the shell and what stands beside the dock follow.
import { computed, onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/** In rem. The page keeps at least half of the window. */
const narrowest = 20
const widest = 48
const key = 'ui.dockWidth'

const rem = (): number => Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16

function kept(): number | undefined {
  try {
    return Number.parseFloat(localStorage.getItem(key) ?? '') || undefined
  } catch {
    return undefined
  }
}

export function useEdge(dock: Ref<HTMLElement | null>) {
  const room = (): number => Math.max(narrowest, Math.min(widest, window.innerWidth / rem() / 2))
  const most = ref(room())
  const width = ref(kept())
  /** What is kept may be more than a smaller window has. */
  const shown = computed(() => (width.value === undefined ? undefined : Math.min(width.value, most.value)))
  const pulled = ref(false)

  function apply(): void {
    const { style } = document.documentElement
    if (shown.value === undefined) style.removeProperty('--ui-dock-w')
    else style.setProperty('--ui-dock-w', `${shown.value}rem`)
  }
  /** Without a width it is the look's own again. */
  function set(to: number | undefined): void {
    width.value = to === undefined ? undefined : Math.round(Math.min(most.value, Math.max(narrowest, to)) * 10) / 10
    apply()
    try {
      if (width.value === undefined) localStorage.removeItem(key)
      else localStorage.setItem(key, String(width.value))
    } catch { /* storage is refused: it holds until the page is loaded again */ }
  }
  apply()
  function onResize(): void {
    most.value = room()
    apply()
  }
  onMounted(() => window.addEventListener('resize', onResize))
  onBeforeUnmount(() => window.removeEventListener('resize', onResize))

  const now = (): number => (dock.value?.getBoundingClientRect().width ?? 0) / rem()
  const rtl = (): boolean => dock.value !== null && getComputedStyle(dock.value).direction === 'rtl'

  const on = {
    pointerdown(event: PointerEvent): void {
      if (event.button !== 0) return
      pulled.value = true
      ;(event.currentTarget as Element).setPointerCapture(event.pointerId)
    },
    pointermove(event: PointerEvent): void {
      const box = dock.value?.getBoundingClientRect()
      if (pulled.value && box) set((rtl() ? event.clientX - box.left : box.right - event.clientX) / rem())
    },
    lostpointercapture(): void {
      pulled.value = false
    },
    dblclick: () => set(undefined),
    keydown(event: KeyboardEvent): void {
      const wider = rtl() ? 'ArrowRight' : 'ArrowLeft'
      const narrower = rtl() ? 'ArrowLeft' : 'ArrowRight'
      const to = { [wider]: now() + 1, [narrower]: now() - 1, Home: narrowest, End: most.value }[event.key]
      if (to === undefined || event.altKey || event.ctrlKey || event.metaKey) return
      event.preventDefault()
      set(to)
    },
  }
  const value = computed(() => ({ role: 'separator', 'aria-orientation': 'vertical' as const, 'aria-valuemin': narrowest, 'aria-valuemax': Math.round(most.value), 'aria-valuenow': shown.value ?? Math.round(now()) }))

  return { pulled, on, value }
}
