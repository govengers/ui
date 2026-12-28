// Toasts stand above the field one writes in, however high it has grown: `--ui-toast-lift` on <html>.
import { onBeforeUnmount, watch, type Ref } from 'vue'

export function useLift(box: Readonly<Ref<HTMLElement | null>>): void {
  const { style } = document.documentElement
  watch(box, (element, _, onCleanup) => {
    if (element === null || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => style.setProperty('--ui-toast-lift', `${element.offsetHeight}px`))
    observer.observe(element)
    onCleanup(() => observer.disconnect())
  }, { flush: 'post', immediate: true })
  onBeforeUnmount(() => style.removeProperty('--ui-toast-lift'))
}
