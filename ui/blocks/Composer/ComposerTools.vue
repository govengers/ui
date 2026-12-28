<script setup lang="ts">
// The buttons under the text: attach, a sign that opens a list, bold and italic. One stop of the Tab
// key for all of them; the arrows walk.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import type { IconName } from '../../Icon/icons'
import { moveActive } from '../../listbox'

export interface ComposerTool { key: string; icon: IconName; label: string; keys?: string | undefined; run: () => void }

const props = defineProps<{ tools: readonly ComposerTool[] }>()

const { t } = useI18n()
const stop = ref(0)

function onKeydown(event: KeyboardEvent): void {
  const bar = event.currentTarget as Element
  const back = getComputedStyle(bar).direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
  const way = event.key === 'ArrowLeft' || event.key === 'ArrowRight' ? (event.key === back ? 'ArrowUp' : 'ArrowDown') : event.key
  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') return
  const next = moveActive(stop.value, props.tools.length, way)
  if (next === undefined) return
  event.preventDefault()
  stop.value = next
  bar.querySelectorAll<HTMLElement>('button')[next]?.focus()
}
</script>

<template>
  <div class="ui-composer-tools ui-fade-x" role="toolbar" :aria-label="t('ui.composerTools')" @keydown="onKeydown">
    <!-- A press keeps the focus in the text, and with it what is marked there. -->
    <Button
      v-for="(tool, index) in tools" :key="tool.key" size="sm" variant="ghost" :label="tool.label" :tabindex="index === stop ? 0 : -1" :aria-keyshortcuts="tool.keys"
      @mousedown.prevent @focus="stop = index" @click="tool.run"
    ><template #icon><Icon :name="tool.icon" /></template></Button>
  </div>
</template>

<style scoped>
/* On a phone they are wider than the box and scroll under the thumb; the room around them is for the focus ring. */
.ui-composer-tools { display: flex; min-width: 0; margin: calc(-1 * var(--ui-space-1)); padding: var(--ui-space-1); overflow-x: auto; overscroll-behavior-inline: contain; scrollbar-width: none; }
</style>
