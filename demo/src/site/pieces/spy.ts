// Which part of a long page somebody is reading: the last heading that has passed the upper third of
// the screen; at the end of the page the last one, which may never get that far.
import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'

export function useSpy(ids: () => readonly string[]): Ref<string | undefined> {
  const current = ref<string>()
  let asked = 0
  function look(): void {
    asked = 0
    const line = window.innerHeight / 3
    const found = ids().map(id => ({ id, top: document.getElementById(id)?.getBoundingClientRect().top })).filter((each): each is { id: string; top: number } => each.top !== undefined)
    const end = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
    current.value = (end ? found.at(-1) : found.filter(({ top }) => top <= line).at(-1) ?? found[0])?.id
  }
  const ask = (): void => { asked ||= requestAnimationFrame(look) }
  // Other parts under a page that stands still: a search that was cleared at its top.
  watch(ids, ask, { flush: 'post' })
  onMounted(() => {
    ask()
    window.addEventListener('scroll', ask, { passive: true })
    window.addEventListener('resize', ask, { passive: true })
  })
  onBeforeUnmount(() => {
    cancelAnimationFrame(asked)
    window.removeEventListener('scroll', ask)
    window.removeEventListener('resize', ask)
  })
  return current
}
