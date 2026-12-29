<script setup lang="ts">
// PageBar: the tools above the pages: which page, how large, find, as text. While somebody looks for
// words or puts a note down, the bar is about that alone; it never changes its height.
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Input from '../../Input/Input.vue'
import Menu from '../../Menu/Menu.vue'
import type { MenuEntry } from '../../Menu/menu'
import Popover from '../../Popover/Popover.vue'
import { formatPercent } from '../../format'
import { zoomSteps, type Scale, type Zoom } from '../../zoom'
import type { PageInfo } from './pages'
import PageThumbs from './PageThumbs.vue'

const props = defineProps<{
  pages: readonly PageInfo[]
  page: number
  zoom: Zoom
  chosen: Scale
  hasText: boolean
  searchable: boolean
  placing: boolean
  thumbnails: boolean
  /** The hit one is at, from 1, and how many there are; undefined while nothing was asked. */
  hits?: { at: number; of: number; /** The page and the words around it, for who does not see them. */ said?: string | undefined } | undefined
}>()
const emit = defineEmits<{ go: [page: number]; step: [way: 1 | -1]; cancel: [] }>()
const asText = defineModel<boolean>('asText', { required: true })
const finding = defineModel<boolean>('finding', { required: true })
const query = defineModel<string>('query', { required: true })
defineSlots<{ start?: () => unknown; thumb?: (scope: { page: PageInfo; number: number }) => unknown; tools?: () => unknown }>()

const { t, locale } = useI18n()
/** Drawn only while it is open: every page is drawn once more in it. */
const overview = ref(false)
const mode = computed(() => (props.placing ? 'placing' : finding.value ? 'finding' : 'all'))
/** `auto` at 100% is 100%; below, it is the width that was fitted. */
const now = computed(() => (props.chosen === 'auto' ? (props.zoom.scale.value === 1 ? 1 : 'width') : props.chosen))
const sizes = computed<MenuEntry[]>(() => [
  { single: true, items: [
    { label: t('ui.fitWidth'), checked: now.value === 'width', run: () => void props.zoom.to('width') },
    { label: t('ui.fitWhole'), checked: now.value === 'whole', run: () => void props.zoom.to('whole') },
  ] },
  { single: true, items: zoomSteps.filter((step) => step >= 0.5).map((step) => ({ label: formatPercent(step, locale.value), checked: now.value === step, run: () => void props.zoom.to(step) })) },
])

const root = ref<HTMLElement | null>(null)
/** Into the field with its words marked, to write others over them. */
function into(): void {
  const field = root.value?.querySelector('input')
  field?.focus({ preventScroll: true })
  field?.select()
}
watch(finding, async (on) => {
  await nextTick()
  if (on) into()
  else root.value?.querySelector<HTMLElement>('[data-find]')?.focus({ preventScroll: true })
})
defineExpose({ into })
</script>

<template>
  <div ref="root" class="ui-page-bar" role="group" :aria-label="t('ui.pageTools')" :data-mode="mode">
    <template v-if="mode === 'placing'">
      <span class="ui-page-bar__hint" role="status">{{ t('ui.pagePlace') }}</span>
      <Button size="sm" variant="ghost" @click="emit('cancel')">{{ t('ui.cancel') }}</Button>
    </template>
    <template v-else-if="mode === 'finding'">
      <Input v-model="query" size="sm" name="find" enterkeyhint="next" autocapitalize="off" spellcheck="false" class="ui-page-bar__words" :placeholder="t('ui.findWords')" :aria-label="t('ui.findInPages')" @keydown.enter.prevent="emit('step', $event.shiftKey ? -1 : 1)" @keydown.escape.prevent.stop="finding = false" />
      <span class="ui-page-bar__count" role="status">{{ hits ? hits.of > 0 ? t('ui.positionOf', { n: hits.at, total: hits.of }) : t('ui.findNone') : '' }}<span v-if="hits?.said" class="ui-visually-hidden">, {{ hits.said }}</span></span>
      <Button size="sm" variant="ghost" class="ui-page-bar__step" :label="t('ui.findPrevious')" :disabled="!hits?.of" @click="emit('step', -1)"><template #icon><Icon name="chevron-up" /></template></Button>
      <Button size="sm" variant="ghost" :label="t('ui.findNext')" :disabled="!hits?.of" @click="emit('step', 1)"><template #icon><Icon name="chevron-down" /></template></Button>
      <Button size="sm" variant="ghost" :label="t('ui.close')" @click="finding = false"><template #icon><Icon name="x" /></template></Button>
    </template>
    <template v-else>
      <div v-if="$slots.start" class="ui-page-bar__start"><slot name="start" /></div>
      <div v-if="pages.length > 1 && !asText" class="ui-page-bar__pages">
        <Popover v-if="thumbnails" v-model="overview" :title="t('ui.pages')">
          <template #trigger="{ expanded, toggle }">
            <Button size="sm" variant="ghost" v-bind="expanded" :aria-label="t('ui.pageOf', { page, total: pages.length })" @click="toggle">{{ page }} / {{ pages.length }}</Button>
          </template>
          <template #default="{ close }">
            <PageThumbs v-if="overview" grid :pages="pages" :current="page" class="ui-page-bar__thumbs" @go="(to) => { emit('go', to); close() }"><template #default="scope"><slot name="thumb" v-bind="scope" /></template></PageThumbs>
          </template>
        </Popover>
        <span v-else class="ui-page-bar__now">{{ page }} / {{ pages.length }}</span>
        <span class="ui-page-bar__steps">
          <Button size="sm" variant="ghost" :label="t('ui.previousPage')" :disabled="page <= 1" @click="emit('go', page - 1)"><template #icon><Icon name="chevron-up" /></template></Button>
          <Button size="sm" variant="ghost" :label="t('ui.nextPage')" :disabled="page >= pages.length" @click="emit('go', page + 1)"><template #icon><Icon name="chevron-down" /></template></Button>
        </span>
      </div>
      <div v-if="!asText" class="ui-page-bar__zoom">
        <Button size="sm" variant="ghost" class="ui-page-bar__step" :label="t('ui.zoomOut')" :disabled="!zoom.smaller.value" @click="zoom.smaller.value && zoom.to(zoom.smaller.value)"><template #icon><Icon name="minus" /></template></Button>
        <Menu align="start" :label="t('ui.pageSize')" :items="sizes">
          <template #trigger="{ expanded, toggle }"><Button size="sm" variant="ghost" class="ui-page-bar__scale" v-bind="expanded" :aria-label="t('ui.pageSizeNow', { value: formatPercent(zoom.scale.value, locale) })" @click="toggle">{{ formatPercent(zoom.scale.value, locale) }}</Button></template>
        </Menu>
        <Button size="sm" variant="ghost" class="ui-page-bar__step" :label="t('ui.zoomIn')" :disabled="!zoom.larger.value" @click="zoom.larger.value && zoom.to(zoom.larger.value)"><template #icon><Icon name="plus" /></template></Button>
      </div>
      <div class="ui-page-bar__end">
        <Button v-if="searchable" size="sm" variant="ghost" data-find :label="t('ui.findInPages')" @click="finding = true"><template #icon><Icon name="search" /></template></Button>
        <Button v-if="hasText" size="sm" variant="ghost" :aria-pressed="asText" @click="asText = !asText">{{ t('ui.asText') }}</Button>
        <slot name="tools" />
      </div>
    </template>
  </div>
</template>

<style scoped>
.ui-page-bar { display: flex; align-items: center; gap: var(--ui-space-1) var(--ui-space-3); min-block-size: calc(var(--ui-control-h-sm) + 2 * var(--ui-space-2)); padding: var(--ui-space-2) var(--ui-space-3); border-block-end: 1px solid var(--ui-border); background: var(--ui-surface); color: var(--ui-ink); font-size: var(--ui-text-sm); }
.ui-page-bar__pages, .ui-page-bar__zoom, .ui-page-bar__end, .ui-page-bar__steps { display: flex; align-items: center; }
.ui-page-bar__pages, .ui-page-bar__scale, .ui-page-bar__count { font-variant-numeric: tabular-nums; white-space: nowrap; }
.ui-page-bar__scale { min-inline-size: 4.25rem; justify-content: center; }
.ui-page-bar__now { padding-inline: var(--ui-space-2); }
.ui-page-bar__end { flex: 1; justify-content: flex-end; gap: var(--ui-space-1); min-inline-size: 0; }
.ui-page-bar__start { flex: 1; min-inline-size: 0; }
.ui-page-bar__start ~ .ui-page-bar__end { flex: none; }
.ui-page-bar__hint { flex: 1; min-inline-size: 0; padding-inline-start: var(--ui-space-2); }
.ui-page-bar__words { flex: 1; min-inline-size: 0; max-inline-size: 24rem; }
.ui-page-bar__count { min-inline-size: 4rem; color: var(--ui-muted); }
.ui-page-bar__thumbs { inline-size: 20rem; max-inline-size: 100%; }
/* In a narrow pane the hand does what these do: it scrolls and pinches, and the menu has every size. A single page leaves room for them. */
@container (max-width: 34rem) { .ui-page-bar__steps { display: none; } }
/* On the smallest phones what stands before the tools goes before the number of the page, which the pages say themselves. */
@container (max-width: 23rem) { .ui-page-bar__start ~ .ui-page-bar__pages { display: none; } }
/* Large letters on a phone: fingers have the size, and the pages their number. The tools stay beside each other, not on each other. */
@container (max-width: 20rem) { .ui-page-bar__zoom:has(~ .ui-page-bar__end > :nth-child(3)) { display: none; } }
@container (max-width: 17rem) { .ui-page-bar__zoom { display: none; } }
@container (max-width: 15.5rem) { .ui-page-bar__pages { display: none; } }
@container (max-width: 28rem) { .ui-page-bar[data-mode="finding"] .ui-page-bar__step, .ui-page-bar__pages ~ * .ui-page-bar__step { display: none; } .ui-page-bar[data-mode="finding"] { gap: 0; } .ui-page-bar__count { padding-inline: var(--ui-space-2); } }
</style>
