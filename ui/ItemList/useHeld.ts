// New rows wait while somebody is in the list: the pointer is over it, a finger is on it, the focus is in it,
// or it is scrolled down. They would push away the row that is about to be pressed. What the person brought about
// (own of ui/changed.ts: an Undo, a message sent) does not wait.
import { computed, onBeforeUnmount, onMounted, ref, watch, type ComputedRef, type Ref } from 'vue'
import { isOwn } from '../changed'
import { follows, scrollerOf, viewOf } from '../rows'
import { pushing, type ItemGroup, type ListItem } from './items'

export function useHeld<Item extends ListItem>(root: Readonly<Ref<HTMLElement | null>>, groups: () => readonly ItemGroup<Item>[], of: () => unknown): {
  /** The groups without what waits. */
  shown: ComputedRef<readonly ItemGroup<Item>[]>
  /** What waits. */
  waiting: ComputedRef<readonly string[]>
  /** Lets them in. */
  release: () => void
} {
  const over = ref(false)
  const focused = ref(false)
  const down = ref(false)
  const busy = computed(() => over.value || focused.value || down.value)

  // What was on the screen last. Plain on purpose: it changes after a render and must not cause one.
  let known: Set<string> | undefined
  let heads = new Set<string>()
  let knownOf: unknown
  const letIn = ref(0)

  const ids = computed(() => groups().flatMap(({ items }) => items.map(({ id }) => id)))
  const held = computed<ReadonlySet<string>>(() => {
    void letIn.value
    const now = ids.value
    if (!busy.value || !known || isOwn() || !Object.is(knownOf, of()) || !follows([...known], now)) return new Set()
    return pushing(now, known)
  })
  const shown = computed(() => held.value.size === 0 ? groups() : groups().flatMap((group) => {
    if (!group.items.some(({ id }) => held.value.has(id))) return [group]
    const items = group.items.filter(({ id }) => !held.value.has(id))
    // A group that begins with them waits with them: its head would push as well.
    if (items.length === 0 && !heads.has(group.id)) return []
    // It is one more already, also while it waits.
    return [{ ...group, count: group.count ?? group.items.length, items }]
  }))
  watch([ids, held], () => {
    known = new Set(ids.value.filter((id) => !held.value.has(id)))
    knownOf = of()
    heads = new Set(shown.value.map(({ id }) => id))
  }, { flush: 'post', immediate: true })

  function release(): void {
    known = undefined
    letIn.value += 1
  }

  const enter = (event: PointerEvent): void => { if (event.pointerType !== 'touch') over.value = true }
  const leave = (): void => { over.value = false }
  // A finger is there while it is down, and a moment longer: the click comes after it.
  let lifts: ReturnType<typeof setTimeout> | undefined
  const touch = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch') return
    clearTimeout(lifts)
    over.value = true
  }
  const lift = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch' || !over.value) return
    clearTimeout(lifts)
    lifts = setTimeout(leave, 300)
  }
  const focusin = (): void => { focused.value = true }
  const focusout = (event: FocusEvent): void => { focused.value = root.value?.contains(event.relatedTarget as Node | null) ?? false }
  const scroll = (): void => {
    const box = root.value
    if (box) down.value = box.getBoundingClientRect().top < viewOf(scrollerOf(box)).top - 1
  }
  let scroller: HTMLElement | Document | undefined
  onMounted(() => {
    const box = root.value!
    box.addEventListener('pointerenter', enter)
    box.addEventListener('pointerleave', (event) => { if (event.pointerType !== 'touch') leave() })
    box.addEventListener('pointerdown', touch)
    window.addEventListener('pointerup', lift)
    window.addEventListener('pointercancel', lift)
    box.addEventListener('focusin', focusin)
    box.addEventListener('focusout', focusout)
    const found = scrollerOf(box)
    scroller = found === (document.scrollingElement ?? document.documentElement) ? document : found
    scroller.addEventListener('scroll', scroll, { passive: true })
  })
  onBeforeUnmount(() => {
    clearTimeout(lifts)
    scroller?.removeEventListener('scroll', scroll)
    window.removeEventListener('pointerup', lift)
    window.removeEventListener('pointercancel', lift)
  })

  return { shown, waiting: computed(() => [...held.value]), release }
}
