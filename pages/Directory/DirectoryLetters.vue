<script setup lang="ts">
// The way through a long directory: the heads it has, as a row to press, and the one a person is at
// marked. It follows the page as it scrolls; a press goes there at once and takes the focus along. One
// stop of Tab, with the arrow keys from letter to letter.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps<{
  /** The heads in their order, each with the element it stands on. */
  heads: readonly { key: string; id: string }[]
  label: string
}>()

const row = ref<HTMLElement | null>(null)
const at = ref<string>()

/** Under what sticks at the top the list begins: this strip itself ends there. */
const line = (): number => row.value?.getBoundingClientRect().bottom ?? 0
/** Where the page went on a press: the letter keeps the mark until somebody scrolls on, also when its row began with another one. */
let went: { key: string; id: string; top: number } | undefined
let asked = 0
function look(): void {
  cancelAnimationFrame(asked)
  asked = requestAnimationFrame(() => {
    if (went && Math.abs((document.getElementById(went.id)?.getBoundingClientRect().top ?? 1e6) - went.top) < 8) return
    went = undefined
    const rtl = row.value !== null && getComputedStyle(row.value).direction === 'rtl'
    const boxes = props.heads.flatMap(({ key, id }) => {
      const head = document.getElementById(id)
      if (!head) return []
      const [{ top, left, right }, box] = [head.getBoundingClientRect(), head.parentElement!.getBoundingClientRect()]
      // Its card counts as gone when all but the last third of it is: what is left then has no name in it.
      return [{ key, top, start: rtl ? -right : left, end: box.bottom, near: Math.min(box.height / 3, 88) }]
    })
    const edge = line()
    let index = Math.max(0, boxes.filter(({ top, near }) => top <= edge + near).length - 1)
    // The first card in sight counts: a letter that begins inside its row comes after the one the row began with.
    const first = boxes[index]
    const edgeOfRow = Math.min(...boxes.map(({ start }) => start)) + 8
    while (first && first.end > edge + first.near && index > 0 && boxes[index]!.top === first.top && boxes[index]!.start > edgeOfRow) index -= 1
    at.value = boxes[index]?.key
  })
}
onMounted(() => {
  look()
  // Capture: the page may scroll in a box of its own.
  addEventListener('scroll', look, { capture: true, passive: true })
  addEventListener('resize', look)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(asked)
  removeEventListener('scroll', look, { capture: true })
  removeEventListener('resize', look)
})
watch(() => props.heads, look, { flush: 'post' })
// The strip of a phone is wider than the phone: the letter one is at stays in sight.
watch(at, () => void nextTick(() => {
  const strip = row.value
  const button = strip?.querySelector<HTMLElement>('[aria-current]')
  if (strip && button) strip.scrollTo({ left: button.offsetLeft - (strip.clientWidth - button.offsetWidth) / 2, behavior: 'instant' })
}))

/** Where Tab comes in: at the letter that has the focus, else at the one the page is at. */
const held = ref<string>()
const stop = computed(() => [held.value, at.value].find(key => key !== undefined && props.heads.some(head => head.key === key)) ?? props.heads[0]?.key)
function step(event: KeyboardEvent): void {
  const buttons = [...row.value!.querySelectorAll('button')]
  const from = buttons.indexOf(event.target as HTMLButtonElement)
  const ahead = getComputedStyle(row.value!).direction === 'rtl' ? -1 : 1
  const to = { ArrowRight: from + ahead, ArrowLeft: from - ahead, Home: 0, End: buttons.length - 1 }[event.key]
  if (to === undefined || event.ctrlKey || event.metaKey || event.altKey) return
  event.preventDefault()
  buttons[Math.max(0, Math.min(to, buttons.length - 1))]!.focus()
}

function go(key: string, id: string): void {
  const head = document.getElementById(id)
  if (!head) return
  head.focus({ preventScroll: true })
  head.scrollIntoView({ block: 'start', behavior: 'instant' })
  went = { key, id, top: head.getBoundingClientRect().top }
  at.value = key
}
</script>

<template>
  <div ref="row" class="letters ui-fade-x" role="toolbar" :aria-label="label" @keydown="step" @focusout="held = undefined">
    <button v-for="{ key, id } in heads" :key="key" type="button" class="letters__one" :tabindex="key === stop ? 0 : -1" :aria-current="key === at ? 'true' : undefined" @focus="held = key" @click="go(key, id)">{{ key }}</button>
  </div>
</template>

<style scoped>
.letters { position: relative; display: flex; min-width: 0; overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: none; }
.letters__one {
  flex: none;
  display: grid;
  place-items: center;
  min-width: var(--ui-control-h-sm);
  height: var(--ui-control-h-sm);
  padding: 0 var(--ui-space-2);
  border: 0;
  border-radius: var(--ui-radius-button);
  background: none;
  color: var(--ui-muted);
  font-size: var(--ui-text-sm);
  font-weight: var(--ui-weight-medium);
}
@media (hover: hover) { .letters__one:hover { background: var(--ui-surface-2); color: var(--ui-ink); } }
.letters__one[aria-current] { background: var(--ui-accent-soft); color: var(--ui-on-accent-soft); }
.letters__one:active { background: var(--ui-surface-3); }
.letters__one:focus-visible { outline-offset: -2px; }
@media (forced-colors: active) { .letters__one[aria-current] { border: 2px solid Highlight; } }
</style>
