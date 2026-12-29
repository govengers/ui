<script setup lang="ts">
// The buttons under the text: attach, a sign that opens a list, bold and italic. One stop of the Tab
// key for all of them; the arrows walk. Where there is no room for all, the formats stand behind one
// button, so that none is cut.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import type { IconName } from '../../Icon/icons'
import Menu from '../../Menu/Menu.vue'
import { moveActive } from '../../listbox'
import type { Keys } from '../../shortcuts'

export interface ComposerTool { key: string; icon: IconName; label: string; /** It formats: the first to go behind a button. */ format?: boolean | undefined; keys?: Keys | undefined; run: () => void }

const props = defineProps<{ tools: readonly ComposerTool[] }>()

const { t } = useI18n()
const bar = ref<HTMLElement | null>(null)
const stop = ref(0)

const tight = ref(false)
let observer: ResizeObserver | undefined
onMounted(() => {
  // The row they stand in keeps its width, whatever stands in it.
  const row = bar.value!.parentElement!
  observer = new ResizeObserver(() => {
    const one = bar.value?.querySelector<HTMLElement>('button')
    if (!one || row.clientWidth === 0) return // folded away
    const { paddingInlineStart, paddingInlineEnd } = getComputedStyle(row)
    tight.value = props.tools.length * one.offsetWidth > row.clientWidth - (Number.parseFloat(paddingInlineStart) + Number.parseFloat(paddingInlineEnd) || 0)
  })
  observer.observe(row)
})
onBeforeUnmount(() => observer?.disconnect())
const folded = computed(() => (tight.value ? props.tools.filter((tool) => tool.format).map(({ label, icon, keys, run }) => ({ label, icon, keys, run })) : []))
const shown = computed(() => (tight.value ? props.tools.filter((tool) => !tool.format) : props.tools))
const count = computed(() => shown.value.length + (folded.value.length > 0 ? 1 : 0))
const at = computed(() => Math.min(stop.value, count.value - 1))

function onKeydown(event: KeyboardEvent): void {
  // Not the entries of the open menu, which has keys of its own.
  const buttons = [...bar.value!.querySelectorAll<HTMLElement>('button')].filter((button) => !button.closest('[role="menu"]'))
  if (!buttons.includes(event.target as HTMLElement) || event.key === 'ArrowUp' || event.key === 'ArrowDown') return
  const back = getComputedStyle(bar.value!).direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
  const way = event.key === 'ArrowLeft' || event.key === 'ArrowRight' ? (event.key === back ? 'ArrowUp' : 'ArrowDown') : event.key
  const next = moveActive(at.value, count.value, way)
  if (next === undefined) return
  event.preventDefault()
  stop.value = next
  buttons[next]?.focus()
}
</script>

<template>
  <div ref="bar" class="ui-composer-tools" role="toolbar" :aria-label="t('ui.composerTools')" @keydown="onKeydown">
    <!-- A press keeps the focus in the text, and with it what is marked there. -->
    <Button
      v-for="(tool, index) in shown" :key="tool.key" size="sm" variant="ghost" :label="tool.label" :tabindex="index === at ? 0 : -1" :keys="tool.keys"
      @mousedown.prevent @focus="stop = index" @click="tool.run"
    ><template #icon><Icon :name="tool.icon" /></template></Button>
    <Menu v-if="folded.length > 0" :items="folded" align="start" :label="t('ui.formatting')">
      <template #trigger="{ toggle, expanded }"><Button size="sm" variant="ghost" :label="t('ui.formatting')" :tabindex="shown.length === at ? 0 : -1" v-bind="expanded" @mousedown.prevent @focus="stop = shown.length" @click="toggle"><template #icon><Icon name="ellipsis" /></template></Button></template>
    </Menu>
  </div>
</template>

<style scoped>
.ui-composer-tools { display: flex; flex-wrap: wrap; min-width: 0; }
.ui-composer-tools > * { flex: none; }
</style>
