// Where somebody begins to read in a conversation: at a message a link or a search led to, at the question
// that waits for them, else where the new ones begin (that is MessageList's own).
import { computed, nextTick, onBeforeUnmount, ref, watch, type Ref } from 'vue'
import type { Loading } from '../server'
import { state } from '../state'
import type { Talk } from '../talk'
import type { Id } from '../types'

interface Shown { talk: Talk; loading: () => Loading['state']['value'] }
interface List { toEnd(): void; show(id: Id, focus?: boolean): boolean }

/** The message somebody was led to: it stands out for a moment. */
export function useArrival({ talk, list, loading, goTo, newFrom }: Shown & { list: Readonly<Ref<List | null>>; goTo: () => Id | undefined; newFrom: () => Id | undefined }): Ref<Id | undefined> {
  // What is new may begin further back than what is loaded at first: the line has to have its message.
  watch(() => [talk.id.value, newFrom()], () => { const from = newFrom(); if (from !== undefined) talk.reveal(from) }, { immediate: true })

  /** The question that waits here for you, when it is the last thing said: everything it takes stands on its card. */
  const asked = computed(() => {
    const last = talk.messages.value.at(-1)
    return last?.decision?.of === state.me && last.decision.status === 'open' ? last.id : undefined
  })
  watch(() => [talk.id.value, loading()], async () => {
    if (asked.value === undefined || loading() !== 'ready' || goTo() !== undefined) return
    await nextTick()
    requestAnimationFrame(() => list.value?.toEnd())
  }, { immediate: true, flush: 'post' })

  const found = ref<Id>()
  let fading: ReturnType<typeof setTimeout> | undefined
  onBeforeUnmount(() => clearTimeout(fading))
  watch(() => [talk.id.value, goTo(), loading()], async () => {
    const id = goTo()
    if (id === undefined || loading() !== 'ready') return
    talk.reveal(id)
    found.value = id
    clearTimeout(fading)
    fading = setTimeout(() => { found.value = undefined }, 2000)
    await nextTick()
    // Whoever goes through the list beside it goes on there.
    requestAnimationFrame(() => list.value?.show(id, document.activeElement?.closest('.ui-item-list') == null))
  }, { immediate: true, flush: 'post' })
  return found
}

/** How many are new from the line on, your own left out, and whether that line is above the screen and nobody has been there yet: only then the head leads to it. */
export function useNews({ talk, page, loading, newFrom }: Shown & { page: Readonly<Ref<HTMLElement | null>>; newFrom: () => Id | undefined }) {
  const news = computed(() => {
    const from = talk.messages.value.findIndex(({ id }) => id === newFrom())
    return from < 0 ? 0 : talk.messages.value.slice(from).filter((message) => message.from !== state.me && message.deletedAt === undefined).length
  })
  const passed = ref(false)
  watch(() => [newFrom(), loading(), talk.id.value], async (_, __, onCleanup) => {
    passed.value = false
    let observer: IntersectionObserver | undefined
    let seen: ReturnType<typeof setTimeout> | undefined
    onCleanup(() => { observer?.disconnect(); clearTimeout(seen) })
    await nextTick()
    const row = newFrom() === undefined ? null : page.value?.querySelector(`[data-message="${newFrom()}"]`)
    if (!row || typeof IntersectionObserver === 'undefined') return
    observer = new IntersectionObserver((entries) => {
      // Several at once when it went by quickly: the last one is how it stands.
      const entry = entries.at(-1)!
      passed.value = !entry.isIntersecting && entry.boundingClientRect.top < entry.rootBounds!.top
      // Whoever has had it before them knows where they begin.
      clearTimeout(seen)
      if (entry.isIntersecting) seen = setTimeout(() => observer!.disconnect(), 1000)
    }, { root: row.closest('[role="log"]') })
    observer.observe(row)
  }, { immediate: true, flush: 'post' })
  return { news, passed }
}
