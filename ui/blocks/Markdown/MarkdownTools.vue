<script setup lang="ts">
// The tools of MarkdownEditor: one stop for the Tab key, the arrows walk inside. What is on at the
// caret shows as pressed. Where there is no room for all of them up to four stand in the row and the others behind
// "More formatting", so that none is cut off.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import type { IconName } from '../../Icon/icons'
import Menu, { type MenuItem } from '../../Menu/Menu.vue'
import type { Format } from './editing'

const props = defineProps<{
  /** What is on at the selection. */
  active: ReadonlySet<Format>
  disabled?: boolean | undefined
  /** A button for pictures. */
  pictures?: boolean | undefined
  /** In the small editor the preview is a button here; undefined: it has a tab of its own. */
  preview?: boolean | undefined
  /** Four at most and the menu: a reply shares its row with the preview and the button that sends it. */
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
const first: readonly Format[] = ['bold', 'italic', 'link', 'bullets']
/** How many buttons stand in one row. A reply's row ends where the button that sends begins, the other one's where its box does. */
const room = ref(Infinity)
let observer: ResizeObserver | undefined
onMounted(() => {
  const box = props.few ? row.value! : row.value!.parentElement!
  observer = new ResizeObserver(() => {
    const style = getComputedStyle(row.value!)
    const [gap, padding] = [style.columnGap, style.paddingInlineStart].map((length) => parseFloat(length) || 0) as [number, number]
    const width = row.value!.querySelector('button')!.offsetWidth
    room.value = width > 0 ? Math.floor((box.clientWidth - 2 * padding + gap) / (width + gap)) : Infinity
  })
  observer.observe(box)
})
onBeforeUnmount(() => observer?.disconnect())
/** The formats that stand in the row: all of them, or as many as there is room for beside the others and the menu. */
const beside = computed((): readonly Format[] => {
  const free = room.value - others.value.length
  return !props.few && free >= formats.length ? formats.map(({ name }) => name) : first.slice(0, Math.max(0, free - 1))
})
const more = computed((): MenuItem[] => (beside.value.length < formats.length && !props.preview ? formats.filter(({ name }) => !beside.value.includes(name)).map(({ name, icon, label }) => ({ label: t(label), icon, run: () => emit('format', name) })) : []))
const marks = computed((): Tool[] => (props.preview ? [] : formats.filter(({ name }) => beside.value.includes(name)).map((tool) => ({ ...tool, ...(tool.name === 'link' ? {} : { pressed: props.active.has(tool.name) }), act: () => emit('format', tool.name) }))))
const others = computed((): Tool[] => [
  ...(props.pictures && !props.preview ? [{ name: 'picture' as const, icon: 'image' as const, label: 'ui.insertImage', act: () => emit('picture') }] : []),
  ...(props.preview === undefined ? [] : [{ name: 'preview' as const, icon: 'eye' as const, label: 'ui.preview', pressed: props.preview, act: () => emit('preview') }]),
])

/** Not the entries of the open menu, which has keys of its own. */
const buttons = (): HTMLElement[] => [...row.value?.querySelectorAll<HTMLElement>('button') ?? []].filter((button) => !button.closest('[role="menu"]'))

function onKeydown(event: KeyboardEvent): void {
  if (!buttons().includes(event.target as HTMLElement)) return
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
  const index = buttons().indexOf(event.target as HTMLElement)
  if (index >= 0) stop.value = index
}

/** After the preview took the formats away the stop is on what is left. */
const before = computed(() => marks.value.length + (more.value.length > 0 ? 1 : 0))
const at = computed(() => Math.min(stop.value, before.value + others.value.length - 1))
defineExpose({ focus: () => buttons()[at.value]?.focus() })
</script>

<template>
  <div ref="row" role="toolbar" class="ui-markdown-tools" :aria-label="t('ui.formatting')" @keydown="onKeydown" @focusin="onFocusin">
    <template v-for="(group, side) in [marks, others]" :key="side">
      <Button
        v-for="(tool, index) in group"
        :key="tool.name"
        variant="ghost"
        size="sm"
        :tabindex="side * before + index === at ? 0 : -1"
        :label="tool.key ? `${t(tool.label)} (${shortcut(tool.key)})` : t(tool.label)"
        :aria-keyshortcuts="tool.key ? `Control+${tool.key} Meta+${tool.key}` : undefined"
        :aria-pressed="tool.pressed"
        :disabled="disabled"
        @mousedown.prevent
        @click="tool.act"
      >
        <template #icon><Icon :name="tool.icon" /></template>
      </Button>
      <Menu v-if="side === 0 && more.length > 0" :items="more" align="start" :label="t('ui.moreFormatting')">
        <template #trigger="{ expanded, toggle }">
          <Button variant="ghost" size="sm" :tabindex="marks.length === at ? 0 : -1" :label="t('ui.moreFormatting')" :disabled="disabled" v-bind="expanded" @mousedown.prevent @click="toggle"><template #icon><Icon name="ellipsis" /></template></Button>
        </template>
      </Menu>
    </template>
  </div>
</template>

<style scoped>
.ui-markdown-tools { display: flex; min-width: 0; gap: var(--ui-space-1); }
.ui-markdown-tools > * { flex: none; }
</style>
