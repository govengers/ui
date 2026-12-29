<script lang="ts">
export type { MenuEntry, MenuGroup, MenuItem } from './menu'
</script>

<script setup lang="ts">
// Menu: a list of actions behind one button, on Popover (role menu), which opens, places, follows and
// closes it. What stands in it and how one goes through it is MenuList.
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import Popover from '../Popover/Popover.vue'
import type { MenuEntry, MenuItem } from './menu'
import MenuList from './MenuList.vue'

withDefaults(defineProps<{
  items: readonly MenuEntry[]
  /** Which edge of the menu lines up with the trigger. */
  align?: 'start' | 'end' | undefined
  /** Accessible name of the default trigger and of the menu; default ui.actions. */
  label?: string | undefined
}>(), { align: 'end' })

/** Open state; it works without it, too. */
const open = defineModel<boolean>({ default: false })

const { t } = useI18n()
const popover = ref<InstanceType<typeof Popover> | null>(null)
const list = ref<InstanceType<typeof MenuList> | null>(null)

// By key the first entry has the mark. By pointer none has, until the pointer or an arrow gives it.
let start: 'first' | 'last' | undefined
function onKeydown(event: KeyboardEvent): void {
  if (popover.value?.panel?.contains(event.target as Node)) {
    // Tab: back to the trigger, and on from there.
    if (event.key === 'Tab') popover.value.close()
    else list.value?.key(event)
    return
  }
  start = event.key === 'ArrowUp' ? 'last' : 'first'
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  // A Button that is off with a reason, or while it runs, keeps the focus: its guard is on the click only.
  if ((event.target as Element).closest('[aria-disabled="true"]')) return
  event.preventDefault()
  popover.value?.open()
}

// Open from the start: nobody asked for it, so the focus stays where it is.
let mounted = false
onMounted(() => (mounted = true))
async function onOpen(): Promise<void> {
  const asked = mounted
  const reset = list.value?.reset()
  if (reset) await reset
  if (asked) list.value?.enter(start)
}

// Closed first, so that the focus is back on the trigger before `run` opens, say, a Dialog.
function choose(item: MenuItem, stays: boolean): void {
  if (!stays) popover.value?.close()
  item.run?.()
}

defineExpose({
  toggle: () => popover.value?.toggle(),
  /** For a shortcut: like by key, on the first entry. */
  open(): void { start = 'first'; popover.value?.open() },
  close: () => popover.value?.close(),
})
</script>

<template>
  <Popover ref="popover" v-model="open" class="ui-menu" role="menu" :align="align" :label="label ?? t('ui.actions')" :autofocus="false" @keydown="onKeydown" @pointerdown="start = undefined" @open="onOpen" @close="list?.closed()">
    <template #trigger="{ open: isOpen, toggle, expanded }">
      <slot name="trigger" :open="isOpen" :toggle="toggle" :expanded="expanded">
        <Button variant="ghost" :label="label ?? t('ui.actions')" v-bind="expanded" @click="toggle">
          <template #icon><Icon name="ellipsis-vertical" /></template>
        </Button>
      </slot>
    </template>
    <MenuList ref="list" :entries="items" @choose="choose" />
  </Popover>
</template>

<style scoped>
/* A longer one scrolls, and fades where it goes on. */
.ui-menu { --ui-popover-h: 24rem; }
</style>
