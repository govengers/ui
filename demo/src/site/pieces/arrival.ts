import { nextTick, onMounted, watch, type Ref } from 'vue'
import { useRoute } from 'vue-router'
import { arriveAt, partOf } from '../frame/arrive'

/**
 * A link to a part of the page. The router puts the part at the upper edge of the window, under the
 * bar, and finds nothing at all when the page is still empty. This brings it below the bar as soon as
 * the page has its content. After Back the page stands where the person left it.
 */
export function useArrival(content: Ref<unknown>): void {
  const route = useRoute()
  async function arrive(first = false): Promise<void> {
    if (!route.hash || (history.state as { scroll?: unknown } | null)?.scroll) return
    await nextTick()
    // Behind the router, which scrolls after the page has changed.
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
    // A file or a customer of an example: they come with it, later than the page. Whoever scrolls has seen what they came for.
    const from = window.scrollY
    for (const until = performance.now() + 3000; first && !partOf(route.hash) && window.scrollY === from && performance.now() < until;) await new Promise(done => setTimeout(done, 50))
    // Whoever has its address is at work in the example, which moves nothing before that (Untouched.vue).
    partOf(route.hash)?.closest('[data-untouched]')?.dispatchEvent(new Event('focusin'))
    await nextTick()
    arriveAt(route.hash, first)
  }
  onMounted(() => {
    const stop = watch(content, there => {
      if (!there) return
      void nextTick(() => stop())
      void arrive(true)
    }, { immediate: true, flush: 'post' })
  })
  watch(() => route.hash, () => { if (content.value) void arrive() })
}
