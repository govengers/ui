// Toasts stand above what a page has at its lower edge: `--ui-toast-lift` on <html>.
import { onBeforeUnmount, watch, type Ref } from 'vue'

export function useLift(box: Readonly<Ref<HTMLElement | null | undefined>>): void {
  const { style } = document.documentElement
  const drop = (): unknown => style.removeProperty('--ui-toast-lift')
  watch(box, (element, _, onCleanup) => {
    if (!element) return void drop()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => style.setProperty('--ui-toast-lift', `${element.offsetHeight}px`))
    observer.observe(element)
    onCleanup(() => observer.disconnect())
  }, { flush: 'post', immediate: true })
  onBeforeUnmount(drop)
}
