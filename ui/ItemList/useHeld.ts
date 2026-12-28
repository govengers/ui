// New rows wait while somebody is in the list: the pointer is over it, the focus is in it, or it is
// scrolled down. They would push away the row that is about to be pressed. What the person brought about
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
  let knownOf: unknown
  const letIn = ref(0)

  const ids = computed(() => groups().flatMap(({ items }) => items.map(({ id }) => id)))
  const held = computed<ReadonlySet<string>>(() => {
    void letIn.value
    const now = ids.value
    if (!busy.value || !known || isOwn() || !Object.is(knownOf, of()) || !follows([...known], now)) return new Set()
    return pushing(now, known)
  })
  const shown = computed(() => held.value.size === 0 ? groups() : groups().map((group) => {
    if (!group.items.some(({ id }) => held.value.has(id))) return group
    // It is one more already, also while it waits.
    return { ...group, count: group.count ?? group.items.length, items: group.items.filter(({ id }) => !held.value.has(id)) }
  }))
  watch([ids, held], () => {
    known = new Set(ids.value.filter((id) => !held.value.has(id)))
    knownOf = of()
  }, { flush: 'post', immediate: true })

  function release(): void {
    known = undefined
    letIn.value += 1
  }

  const enter = (event: PointerEvent): void => { if (event.pointerType !== 'touch') over.value = true }
  const leave = (): void => { over.value = false }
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
    box.addEventListener('pointerleave', leave)
    box.addEventListener('focusin', focusin)
    box.addEventListener('focusout', focusout)
    const found = scrollerOf(box)
    scroller = found === (document.scrollingElement ?? document.documentElement) ? document : found
    scroller.addEventListener('scroll', scroll, { passive: true })
  })
  onBeforeUnmount(() => scroller?.removeEventListener('scroll', scroll))

  return { shown, waiting: computed(() => [...held.value]), release }
}
