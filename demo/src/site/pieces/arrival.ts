import { nextTick, onMounted, watch, type Ref } from 'vue'
import { useRoute } from 'vue-router'

/**
 * A link to a part of the page. The router puts the part at the upper edge of the window, under the
 * bar, and finds nothing at all when the page is still empty. This brings it below the bar as soon as
 * the page has its content. After Back the page stands where the person left it.
 */
export function useArrival(content: Ref<unknown>): void {
  const route = useRoute()
  async function arrive(): Promise<void> {
    if (!route.hash || (history.state as { scroll?: unknown } | null)?.scroll) return
    await nextTick()
    // Behind the router, which scrolls after the page has changed.
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
    document.getElementById(decodeURIComponent(route.hash.slice(1)))?.scrollIntoView()
  }
  onMounted(() => {
    const stop = watch(content, there => {
      if (!there) return
      void nextTick(() => stop())
      void arrive()
    }, { immediate: true, flush: 'post' })
  })
  watch(() => route.hash, () => { if (content.value) void arrive() })
}
