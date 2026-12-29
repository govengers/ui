<script lang="ts">
import type { InjectionKey } from 'vue'
import type { Issue } from '../model'
import type { PlanField } from '../parts/choices'

/** Opens the list of one field at an element: a card of the board, a row of the list. */
export type Ask = (field: PlanField, issues: readonly Issue[], element: HTMLElement) => void
export const quickPick: InjectionKey<Ask> = Symbol('quickPick')
</script>

<script setup lang="ts">
// One picker for the letters: S, A, P, E and Y open it at the issue that has the focus, wherever its
// value stands, and also where it stands nowhere. The focus goes back to where the letter was pressed,
// and along with a card that its new value puts somewhere else.
import { nextTick, ref, shallowRef, useTemplateRef } from 'vue'
import { controlsIn } from '../../../../../ui/focus'
import IssuePicker from '../parts/IssuePicker.vue'

const asked = shallowRef<{ field: PlanField; issues: readonly Issue[] }>()
const open = ref(false)
const place = ref<Record<string, string>>({})
const picker = useTemplateRef<{ open: () => void }>('picker')
const root = useTemplateRef<HTMLElement>('root')
let from: HTMLElement | undefined

async function ask(field: PlanField, issues: readonly Issue[], element: HTMLElement): Promise<void> {
  from = document.activeElement instanceof HTMLElement ? document.activeElement : undefined
  const cell = element.querySelector(`[name="${field}"]`) ?? element
  const { left, top, width, height } = cell.getBoundingClientRect()
  place.value = { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` }
  asked.value = { field, issues }
  open.value = true
  await nextTick()
  picker.value?.open()
}
function closed(): void {
  // A press somewhere else has taken the focus along.
  if (root.value?.contains(document.activeElement)) from?.focus({ preventScroll: true })
  open.value = false
  void nextTick(follow)
}
/** The element that had the focus is gone with the change: its issue stands somewhere else now. */
async function follow(): Promise<void> {
  await nextTick()
  const id = asked.value?.issues[0]?.id
  if (open.value || document.activeElement !== document.body || id === undefined) return
  const now = document.querySelector(`[data-board-card="${CSS.escape(id)}"], [data-key="${CSS.escape(id)}"]`)
  const target = now?.querySelector<HTMLElement>('[data-board-open], [data-stop]') ?? (now && controlsIn(now)[0])
  target?.focus()
}
defineExpose({ ask })
</script>

<template>
  <div v-if="asked" ref="root" class="quick" :style="place" :inert="!open"><IssuePicker ref="picker" :key="`${asked.field} ${asked.issues.map(({ id }) => id).join()}`" :field="asked.field" :issues="asked.issues" tabindex="-1" @close="closed" @changed="follow" /></div>
</template>

<style scoped>
/* The field itself is not seen: its list opens under what it is about. */
.quick { position: fixed; display: grid; align-items: end; pointer-events: none; }
.quick > :deep(.ui-value-picker > .ui-value-picker__value) { opacity: 0; }
.quick > :deep(.ui-value-picker > :not(.ui-value-picker__value)) { pointer-events: auto; }
</style>
