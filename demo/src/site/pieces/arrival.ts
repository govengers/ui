import { nextTick, onMounted, watch, type Ref } from 'vue'
import { useRoute } from 'vue-router'

/**
 * A link to a part of a page, opened from outside: the part was not there yet when the router looked
 * for it. It is brought on the screen as soon as the page has its content.
 */
export function useArrival(content: Ref<unknown>): void {
  const { hash } = useRoute()
  onMounted(() => {
    if (!hash) return
    const stop = watch(content, async there => {
      if (!there) return
      void nextTick(() => stop())
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView()
    }, { immediate: true, flush: 'post' })
  })
}
