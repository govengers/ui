<script setup lang="ts">
// A list to choose from that opens beside whatever asked for it: a Button over ticked rows, an entry of a
// menu, a key. One value is taken at once; with `several` the ticks are taken together when it closes.
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { rememberFocus } from '../../../../../ui/focus'
import type { ListOption } from '../../../../../ui/listbox'
import { useOptions, type OptionCreate, type OptionValue } from '../../../../../ui/OptionList/options'
import OptionList from '../../../../../ui/OptionList/OptionList.vue'
import OptionPanel from '../../../../../ui/OptionList/OptionPanel.vue'
import { useSheet } from '../../../../../ui/OptionList/phone'
import type { Keys } from '../../../../../ui/shortcuts'

const props = defineProps<{ label: string; options: readonly ListOption[]; several?: boolean; create?: OptionCreate | undefined; shortcut?: Keys | undefined }>()
const emit = defineEmits<{ take: [value: string]; change: [add: string[], remove: string[]] }>()

const anchor = ref<HTMLElement | null>(null)
const chosen = ref<OptionValue[]>([])
/** What only some of them have. */
const partly = ref<OptionValue[]>([])
let before: { all: OptionValue[]; some: OptionValue[] } = { all: [], some: [] }
const view = useTemplateRef<{ focus: () => void; select: () => void }>('view')
const list = useOptions(props, {
  get several() { return props.several === true },
  values: () => chosen.value,
  take({ value }) {
    if (!props.several) {
      close()
      return emit('take', String(value))
    }
    const wasPartly = partly.value.includes(value)
    partly.value = partly.value.filter((other) => other !== value)
    chosen.value = chosen.value.includes(value) && !wasPartly ? chosen.value.filter((other) => other !== value) : [...new Set([...chosen.value, value])]
    void nextTick(() => view.value?.select())
  },
})
const sheet = useSheet(list.open, () => true)
const open = computed(() => list.open.value)

let giveBack = (): void => undefined
function show(at: HTMLElement | null, { all = [], some = [] }: { all?: OptionValue[]; some?: OptionValue[] } = {}): void {
  if (at === null || open.value) return
  anchor.value = at
  before = { all, some }
  chosen.value = [...all, ...some]
  partly.value = [...some]
  giveBack = rememberFocus()
  list.show()
}
function close(): void {
  if (!open.value) return
  list.close()
  ;(document.activeElement as HTMLElement | null)?.blur()
  giveBack()
  if (!props.several) return
  const full = chosen.value.filter((value) => !partly.value.includes(value))
  const [add, remove] = [full.filter((value) => !before.all.includes(value)), [...before.all, ...before.some].filter((value) => !chosen.value.includes(value))]
  if (add.length > 0 || remove.length > 0) emit('change', add.map(String), remove.map(String))
}
function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' && event.key !== 'Tab') return
  event.preventDefault()
  event.stopPropagation()
  close()
}
defineExpose({ show })
</script>

<template>
  <span @keydown.capture="onKeydown">
    <OptionPanel :open="open" :anchor="() => anchor" :title="label" :sheet="sheet" role="dialog" :done="several" @opened="view?.focus()" @close="close()" @gone="list.gone">
      <OptionList ref="view" :list="list" :label="label" :several="several" :partly="partly" keys="search" :shortcut="shortcut" />
    </OptionPanel>
  </span>
</template>
