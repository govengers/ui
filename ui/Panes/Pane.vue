<script setup lang="ts">
// One of the panes: a named part of the page that scrolls for itself, and that knows which of its
// controls the person was at. Panes.vue says where it stands. Not for use on its own.
import { computed, nextTick, provide, ref, useTemplateRef, watch } from 'vue'
import { controlsIn } from '../focus'
import { reveal } from '../rows'
import PaneHead from './PaneHead.vue'
import { paneKey, type MainPane, type PaneName, type Ways } from './panes'
import { useStays } from './stays'

/** beside: in its column. over: it lies on the main one. here: the only one on the screen. The others are out of it. */
export type Place = 'beside' | 'over' | 'here' | 'before' | 'after' | 'away'
const props = defineProps<{ name: PaneName; pane: MainPane; place: Place; ways: Ways }>()
const root = useTemplateRef<HTMLElement>('root')

const seen = computed(() => props.place === 'beside' || props.place === 'over' || props.place === 'here')

// Without a head of its own it gets one as soon as something has to stand in it.
const heads = ref(0)
provide(paneKey, { name: props.name, head: () => { heads.value += 1; return () => { heads.value -= 1 } } })
const lent = ref(false)
watch([heads, () => props.ways], () => { lent.value = heads.value - Number(lent.value) <= 0 && Object.values(props.ways).some(Boolean) }, { immediate: true, flush: 'post' })

// Another one stands in it: from its top, and whoever was at something that only the last one had is at its title.
let had = false
const said = ref('')
watch(() => props.pane.of, () => { had = root.value?.contains(document.activeElement) ?? false }, { flush: 'pre' })
watch(() => props.pane.of, () => {
  if (root.value) root.value.scrollTop = 0
  if (had && document.activeElement === document.body) void focus()
  // The focus stayed on the same button, "Ready": which one it is about now is not to be heard from it.
  else if (had) said.value = [...root.value?.querySelectorAll('.ui-pane-head__title, .ui-pane-head__subtitle') ?? []].map((line) => line.textContent.trim()).join(', ')
  changed = performance.now()
}, { flush: 'post' })
/** "Ready" opens the next one, and its button stands where the first press was: the second half of a double click is not about that one. */
let changed = -1000
function onSecond(event: MouseEvent): void {
  if (event.detail < 2 || performance.now() - changed > 400) return
  event.preventDefault()
  event.stopPropagation()
}

let last: HTMLElement | undefined
function visit(event: FocusEvent): void { last = event.target as HTMLElement }
/**
 * To its title, or to what asks for the focus itself. `back`: to where the person was in it, to the way to the pane that just `left`, or to its
 * current row; in a list that went on meanwhile (J, "Ready") the current row comes first.
 */
async function focus(back = false, left?: PaneName): Promise<void> {
  await nextTick()
  const box = root.value
  if (!box) return
  const find = (what: string): HTMLElement | null => box.querySelector<HTMLElement>(what)
  const current = find('[aria-current]:not([aria-current="false"])')
  const row = last?.closest('[data-row]')
  const went = row && current && !row.contains(current) ? current : undefined
  const was = back ? [went, last, left && find(`[data-opens="${left}"]`), current].find((control) => control && box.contains(control) && controlsIn(control).includes(control)) : undefined
  const target = was || controlsIn(box).find((control) => control.matches('[autofocus]')) || find('.ui-pane-head__title') || box
  target.focus({ preventScroll: true })
  // The list was scrolled on meanwhile: nobody goes on from a row that is not to be seen.
  if (target !== box) reveal(target.closest<HTMLElement>('[data-row]') ?? target)
}
// Not the one before it: that is there again on the way back, and the row that was pressed says so.
useStays(root, () => props.place === 'after' || props.place === 'away')
defineExpose({ focus, holds: (element: Element | null) => root.value?.contains(element) ?? false })
</script>

<template>
  <section ref="root" class="ui-pane" :aria-label="pane.label" tabindex="-1" :data-pane="name" :data-place="place" :data-bare="pane.bare || undefined" :inert="!seen || undefined" @focusin="visit" @mousedown.capture="onSecond" @click.capture="onSecond">
    <div class="ui-pane__inner">
      <PaneHead v-if="lent" :title="pane.label" />
      <slot />
    </div>
    <p class="ui-visually-hidden" aria-live="polite">{{ said }}</p>
  </section>
</template>
