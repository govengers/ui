<script setup lang="ts">
// The whole of a text that a table or a list had to cut, on hover and when the keyboard is on its row. One
// Tooltip for all of them instead of one per cell: it goes into the cell that needs it.
import { nextTick, onScopeDispose, shallowRef, watch } from 'vue'
import Tooltip from './Tooltip.vue'

const props = defineProps<{
  root: HTMLElement | null
  /** Selectors: a row, what of it a pointer is on, and the texts that may be cut. */
  row: string
  cell: string
  text: string
}>()
const cut = shallowRef<{ cell: HTMLElement; text: string }>()

const isCut = (text: Element): boolean => text.scrollWidth > text.clientWidth || text.scrollHeight > text.clientHeight + 1

async function look(event: Event): Promise<void> {
  const target = event.target as Element
  const byKey = event.type === 'focusin'
  if (target.closest('[role="tooltip"]') || (byKey && !target.matches(':focus-visible'))) return
  // By key a person is in a row, at its box, its button or its link: then all that is cut in it is said.
  const within = (byKey && target.closest(props.row)) || (target.closest(props.cell) ?? target)
  const texts = [...within.querySelectorAll(props.text)].filter(isCut)
  const cell = texts[0]?.closest<HTMLElement>(props.cell)
  if (cell && cell === cut.value?.cell) return
  cut.value = cell ? { cell, text: texts.map((each) => each.textContent.trim()).join(', ') } : undefined
  if (!cell) return
  await nextTick()
  // The tooltip came after the event it waits for. For a row it waits like for a pointer: the arrow
  // keys pass many of them.
  if (event.type === 'focusin' && cell.contains(target)) target.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
  else cell.dispatchEvent(new PointerEvent('pointerover', { pointerType: event instanceof PointerEvent ? event.pointerType : 'mouse' }))
}
function leave(event: Event): void {
  const next = (event as FocusEvent).relatedTarget as Node | null
  if (!(event.target as Element).closest(props.row)?.contains(next)) cut.value = undefined
}

function listen(root: HTMLElement | null, on: boolean): void {
  const change = on ? 'addEventListener' : 'removeEventListener'
  root?.[change]('pointerover', look)
  root?.[change]('focusin', look)
  root?.[change]('focusout', leave)
}
watch(() => props.root, (now, before) => {
  listen(before ?? null, false)
  listen(now, true)
}, { immediate: true })
onScopeDispose(() => listen(props.root, false))
</script>

<template>
  <Teleport v-if="cut" :key="cut.text" :to="cut.cell"><Tooltip :text="cut.text" kind="label" /></Teleport>
</template>
