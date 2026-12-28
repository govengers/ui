<script setup lang="ts">
// The head of a pane: what stands in it, how many, and its actions. It stays while the pane scrolls,
// and it has by itself what the room asks for: the way back on a phone, the way to a pane that is not
// on the screen, the X of one that lies over another.
import { computed, inject, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import { paneKey, panesKey } from './panes'

withDefaults(defineProps<{
  title: string
  /** A second line, one line high: from whom, since when. */
  subtitle?: string | undefined
  /** How many there are, behind the title. */
  count?: number | undefined
  level?: 2 | 3 | undefined
}>(), { level: 2 })
defineSlots<{ title?: () => unknown; lead?: () => unknown; subtitle?: () => unknown; actions?: () => unknown }>()
const { t, locale } = useI18n()

const panes = inject(panesKey)
const pane = inject(paneKey)
if (!panes || !pane) throw new Error('PaneHead stands in a pane of Panes')
onBeforeUnmount(pane.head())
const ways = computed(() => panes.waysOf(pane.name))
</script>

<template>
  <header class="ui-pane-head">
    <Button v-if="ways.back" variant="ghost" class="ui-pane-head__way" :label="t('ui.paneBack', { pane: panes.labelOf(ways.back) })" @click="panes.close(pane.name)"><template #icon><Icon name="arrow-left" /></template></Button>
    <Button v-if="ways.list" variant="ghost" class="ui-pane-head__way" :label="t('ui.paneShow', { pane: panes.labelOf('list') })" data-opens="list" @click="panes.open('list')"><template #icon><Icon name="panel-left" /></template></Button>
    <span v-if="$slots.lead" class="ui-pane-head__lead"><slot name="lead" /></span>
    <div class="ui-pane-head__lines">
      <component :is="`h${level}`" class="ui-pane-head__title" tabindex="-1" :data-alone="(!subtitle && !$slots.subtitle) || undefined">
        <slot name="title">{{ title }}</slot>
        <span v-if="count !== undefined" class="ui-pane-head__count">{{ new Intl.NumberFormat(locale).format(count) }}</span>
      </component>
      <p v-if="subtitle || $slots.subtitle" class="ui-pane-head__subtitle"><slot name="subtitle">{{ subtitle }}</slot></p>
    </div>
    <div v-if="$slots.actions || ways.side || ways.close || ways.fold" class="ui-pane-head__actions">
      <slot name="actions" />
      <Button v-if="ways.side" variant="ghost" data-opens="side" data-pane-way @click="panes.open('side')"><template #icon><Icon name="panel-right" /></template>{{ panes.labelOf('side') }}</Button>
      <!-- One button for both, so that it keeps the focus when the room changes. -->
      <Button v-if="ways.fold || ways.close" variant="ghost" data-pane-way :label="ways.close ? t('ui.close') : t('ui.paneHide', { pane: panes.labelOf(pane.name) })" @click="panes.close(pane.name)"><template #icon><Icon :name="ways.close ? 'x' : pane.name === 'list' ? 'panel-left' : 'panel-right'" /></template></Button>
    </div>
  </header>
</template>

<style scoped>
.ui-pane-head {
  position: sticky;
  inset-block-start: 0;
  z-index: 2;
  flex: none;
  box-sizing: border-box;
  height: var(--ui-pane-head-h);
  display: flex;
  align-items: center;
  gap: var(--ui-space-2);
  /* Out to the edges of the pane, whatever its padding. */
  margin: calc(-1 * var(--_pane-p)) calc(-1 * var(--_pane-p)) var(--_pane-p);
  padding-inline: var(--ui-page-p);
  border-block-end: var(--ui-border-width) solid var(--ui-divider);
  background: var(--_pane-ground);
}
.ui-pane-head__lines { flex: 1; min-width: 0; }
.ui-pane-head__title { margin: 0; font-size: var(--_pane-title); font-weight: var(--ui-weight-semibold); line-height: var(--ui-leading-tight); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; border-radius: var(--ui-radius-sm); }
/* The head is as high as in the pane beside it: two lines fit, of the title or with the second one. */
.ui-pane-head__title[data-alone] { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; white-space: normal; text-wrap: balance; overflow-wrap: anywhere; }
.ui-pane-head__title:focus-visible { outline-offset: 2px; overflow: visible; }
/* On its own, so that it stands behind the title in Arabic, too. */
.ui-pane-head__count { display: inline-block; margin-inline-start: var(--ui-space-1); font-weight: var(--ui-weight-normal); color: var(--ui-muted); }
.ui-pane-head__subtitle { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--ui-text-sm); line-height: var(--ui-leading-tight); color: var(--ui-muted); }
.ui-pane-head__lead { flex: none; display: flex; align-items: center; }
.ui-pane-head__actions { flex: none; display: flex; align-items: center; gap: var(--ui-space-1); }
/* The sign stands on the edge of the text, not the box around it. */
.ui-pane-head__way { margin-inline-start: calc((var(--ui-icon-md) - var(--ui-control-h)) / 2); }
.ui-pane-head__actions > .ui-button[data-variant="ghost"]:last-child { margin-inline-end: calc((var(--ui-icon-md) - var(--ui-control-h)) / 2); }
/* Drawn for left to right: the arrow back, and on which side the pane is. The rest reads the same both ways. */
:global([dir="rtl"] .ui-pane-head > .ui-button), :global([dir="rtl"] .ui-pane-head__actions > .ui-button[data-pane-way]) { & > .ui-icon { scale: -1 1; } }
</style>
