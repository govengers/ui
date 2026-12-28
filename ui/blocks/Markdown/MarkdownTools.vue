<script setup lang="ts">
// The tools of MarkdownEditor: one stop for the Tab key, the arrows walk inside. What is on at the
// caret shows as pressed. On a narrow box the formats scroll sideways instead of breaking into two, and
// picture and preview stay at the end, where they are seen.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import type { IconName } from '../../Icon/icons'
import type { Format } from './editing'

const props = defineProps<{
  /** What is on at the selection. */
  active: ReadonlySet<Format>
  disabled?: boolean | undefined
  /** A button for pictures. */
  pictures?: boolean | undefined
  /** In the small editor the preview is a button here; undefined: it has a tab of its own. */
  preview?: boolean | undefined
  /** The five a reply needs, so that they all fit on a phone. */
  few?: boolean | undefined
}>()
const emit = defineEmits<{ format: [kind: Format]; picture: []; preview: []; leave: [] }>()

const { t } = useI18n()
const row = ref<HTMLElement | null>(null)
/** The button that holds the Tab stop. */
const stop = ref(0)

const apple = /Mac|iPhone|iPad/.test(navigator.userAgent)
/** The shortcut as the keyboard labels it: the command sign on Apple platforms, else Ctrl in the locale's word. */
const shortcut = (key: string): string => (apple ? `⌘${key}` : `${t('ui.keyCtrl')}+${key}`)

interface Tool { name: Format | 'picture' | 'preview'; icon: IconName; label: string; key?: string; pressed?: boolean; act: () => void }
const formats: { name: Format; icon: IconName; label: string; key?: string }[] = [
  { name: 'bold', icon: 'letter-b', label: 'ui.bold', key: 'B' },
  { name: 'italic', icon: 'italic', label: 'ui.italic', key: 'I' },
  { name: 'heading', icon: 'letter-h', label: 'ui.heading' },
  { name: 'link', icon: 'link', label: 'ui.link' },
  { name: 'code', icon: 'code', label: 'ui.code' },
  { name: 'quote', icon: 'quote', label: 'ui.quote' },
  { name: 'bullets', icon: 'list', label: 'ui.bulletList' },
  { name: 'numbers', icon: 'list-ordered', label: 'ui.numberedList' },
  { name: 'tasks', icon: 'list-checks', label: 'ui.taskList' },
]
const inReply: readonly Format[] = ['bold', 'italic', 'link', 'code', 'bullets']
const marks = computed((): Tool[] => (props.preview ? [] : formats.filter(({ name }) => !props.few || inReply.includes(name)).map((tool) => ({ ...tool, ...(tool.name === 'link' ? {} : { pressed: props.active.has(tool.name) }), act: () => emit('format', tool.name) }))))
const others = computed((): Tool[] => [
  ...(props.pictures && !props.preview ? [{ name: 'picture' as const, icon: 'image' as const, label: 'ui.insertImage', act: () => emit('picture') }] : []),
  ...(props.preview === undefined ? [] : [{ name: 'preview' as const, icon: 'eye' as const, label: 'ui.preview', pressed: props.preview, act: () => emit('preview') }]),
])

const buttons = (): HTMLElement[] => [...row.value?.querySelectorAll<HTMLElement>('button') ?? []]

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    return emit('leave')
  }
  const all = buttons()
  const at = all.indexOf(event.target as HTMLElement)
  const forward = getComputedStyle(row.value!).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
  const to = event.key === 'Home' ? 0 : event.key === 'End' ? all.length - 1
    : event.key === 'ArrowRight' || event.key === 'ArrowLeft' ? (at + (event.key === forward ? 1 : -1) + all.length) % all.length : undefined
  if (at < 0 || to === undefined) return
  event.preventDefault()
  all[to]!.focus()
}
function onFocusin(event: FocusEvent): void {
  stop.value = Math.max(0, buttons().indexOf(event.target as HTMLElement))
}

/** After the preview took the formats away the stop is on what is left. */
const at = computed(() => Math.min(stop.value, marks.value.length + others.value.length - 1))
defineExpose({ focus: () => buttons()[at.value]?.focus() })
</script>

<template>
  <div ref="row" role="toolbar" class="ui-markdown-tools" :aria-label="t('ui.formatting')" @keydown="onKeydown" @focusin="onFocusin">
    <div v-for="(group, side) in [marks, others]" v-show="group.length > 0" :key="side" class="ui-markdown-tools__group" :class="{ 'ui-fade-x': side === 0 }">
      <Button
        v-for="(tool, index) in group"
        :key="tool.name"
        variant="ghost"
        size="sm"
        :tabindex="side * marks.length + index === at ? 0 : -1"
        :label="tool.key ? `${t(tool.label)} (${shortcut(tool.key)})` : t(tool.label)"
        :aria-keyshortcuts="tool.key ? `Control+${tool.key} Meta+${tool.key}` : undefined"
        :aria-pressed="tool.pressed"
        :disabled="disabled"
        @mousedown.prevent
        @click="tool.act"
      >
        <template #icon><Icon :name="tool.icon" /></template>
      </Button>
    </div>
  </div>
</template>

<style scoped>
.ui-markdown-tools { display: flex; min-width: 0; gap: var(--ui-space-1); }
.ui-markdown-tools__group { display: flex; flex: none; gap: var(--ui-space-1); }
.ui-markdown-tools__group > * { flex: none; }
.ui-markdown-tools__group:first-child { flex: 0 1 auto; min-width: 0; overflow-x: auto; scrollbar-width: none; }
</style>
