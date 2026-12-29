<script setup lang="ts">
// The head of a pane: what stands in it, how many, and its actions. It stays while the pane scrolls,
// and it has by itself what the room asks for: the way back on a phone, the way to a pane that is not
// on the screen, the X of one that lies over another.
import { computed, inject, onBeforeUnmount, onMounted, onUpdated, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import Tooltip from '../Tooltip/Tooltip.vue'
import { useCut } from '../fit'
import { paneKey, panesKey } from './panes'

withDefaults(defineProps<{
  title: string
  /** A second line, one line high: from whom, since when. */
  subtitle?: string | undefined
  /** How many there are, behind the title. */
  count?: number | undefined
  /** 1 where the pane is what the page is about and nothing else heads it. */
  level?: 1 | 2 | 3 | undefined
}>(), { level: 2 })
defineSlots<{ title?: () => unknown; lead?: () => unknown; subtitle?: () => unknown; actions?: () => unknown }>()
const { t, locale } = useI18n()

const panes = inject(panesKey)
const pane = inject(paneKey)
if (!panes || !pane) throw new Error('PaneHead stands in a pane of Panes')
onBeforeUnmount(pane.head())
const ways = computed(() => panes.waysOf(pane.name))
const heading = useTemplateRef<HTMLElement>('heading')
const cut = useCut(heading, true)
const second = useTemplateRef<HTMLElement>('second')
const secondCut = useCut(second)
/** What the slot says, for the Tooltip: read once it stands there. */
const said = useTemplateRef<HTMLElement>('said')
const whole = ref('')
const read = (): void => { whole.value = said.value?.textContent.trim() ?? '' }
onMounted(read)
onUpdated(read)
/** The other way comes up in the same place: the second half of a double click would take back the first. */
const press = (event: MouseEvent, go: () => void): void => { if (event.detail < 2) go() }
</script>

<template>
  <header class="ui-pane-head">
    <Button v-if="ways.back" variant="ghost" class="ui-pane-head__way" :label="t('ui.paneBack', { pane: panes.labelOf(ways.back) })" @click="press($event, () => panes!.close(pane!.name))"><template #icon><Icon name="arrow-left" /></template></Button>
    <Button v-if="ways.list" variant="ghost" class="ui-pane-head__way" :label="t('ui.paneShow', { pane: panes.labelOf('list') })" data-opens="list" @click="press($event, () => panes!.open('list'))"><template #icon><Icon name="panel-left" /></template></Button>
    <span v-if="$slots.lead" class="ui-pane-head__lead"><slot name="lead" /></span>
    <div class="ui-pane-head__lines">
      <component :is="`h${level}`" ref="heading" class="ui-pane-head__title" tabindex="-1" :data-alone="(!subtitle && !$slots.subtitle) || undefined">
        <slot name="title">{{ title }}</slot>
        <span v-if="count !== undefined" class="ui-pane-head__count">{{ new Intl.NumberFormat(locale).format(count) }}</span>
        <Tooltip v-if="cut" kind="label" press="show" :text="title" />
      </component>
      <p v-if="subtitle || $slots.subtitle" ref="second" class="ui-pane-head__subtitle"><span ref="said"><slot name="subtitle">{{ subtitle }}</slot></span><Tooltip v-if="secondCut && whole" kind="label" press="show" :text="whole" /></p>
    </div>
    <div v-if="$slots.actions || ways.side || ways.close || ways.fold" class="ui-pane-head__actions">
      <slot name="actions" />
      <Button v-if="ways.side" variant="ghost" data-opens="side" @click="press($event, () => panes!.open('side'))"><template #icon><Icon name="panel-right" /></template><span class="ui-pane-head__word">{{ panes.labelOf('side') }}</span></Button>
      <!-- One button for both, so that it keeps the focus when the room changes. -->
      <Button v-if="ways.fold || ways.close" variant="ghost" :label="ways.close ? t('ui.close') : t('ui.paneHide', { pane: panes.labelOf(pane.name) })" @click="press($event, () => panes!.close(pane!.name))"><template #icon><Icon :name="ways.close ? 'x' : pane.name === 'list' ? 'panel-left' : 'panel-right'" /></template></Button>
    </div>
  </header>
</template>

<style scoped>
.ui-pane-head {
  position: sticky;
  inset-block-start: 0;
  /* Over the head of a Table that stays in this pane, too. */
  z-index: calc(var(--ui-z-sticky) + 2);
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
.ui-pane-head__title:focus-visible { outline-offset: 2px; }
/* The second line begins right under it: the ring must not run through its letters. */
.ui-pane-head__title:not([data-alone]):focus-visible { outline-offset: 0; }
/* On its own, so that it stands behind the title in Arabic, too. */
.ui-pane-head__count { display: inline-block; margin-inline-start: var(--ui-space-1); font-weight: var(--ui-weight-normal); color: var(--ui-muted); }
.ui-pane-head__subtitle { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--ui-text-sm); line-height: var(--ui-leading-tight); color: var(--ui-muted); }
.ui-pane-head__lead { flex: none; display: flex; align-items: center; }
.ui-pane-head__actions { flex: none; display: flex; align-items: center; gap: var(--ui-space-1); }
/* The sign, or the last word, stands on the edge of the text, not the box around it. */
.ui-pane-head__way { margin-inline-start: calc((var(--ui-icon-md) - var(--ui-control-h)) / 2); }
.ui-pane-head__actions > :deep(.ui-button[data-variant="ghost"]:last-child) { margin-inline-end: calc((var(--ui-icon-md) - var(--ui-control-h)) / 2); }
.ui-pane-head__actions > .ui-button:has(> .ui-pane-head__word):last-child { margin-inline-end: calc(-1 * var(--ui-space-3)); }
/* They stand out to the edge of the screen: a ring around them with room between would be cut off there. */
.ui-pane-head__way:focus-visible, .ui-pane-head__actions > :deep(.ui-button[data-variant="ghost"]:last-child:focus-visible) { outline-offset: 0; }

/* A narrow pane leaves the title its room: the sign alone says where it goes. */
@container ui-pane (width < 22rem) {
  .ui-pane-head__actions > .ui-button:has(> .ui-pane-head__word) { width: var(--ui-control-h); padding-inline: 0; margin-inline-end: calc((var(--ui-icon-md) - var(--ui-control-h)) / 2); }
  .ui-pane-head__word { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
}
/* Large text on a phone: names are whole, and the head goes with the page, or nothing would be left of it. */
@container ui-pane (width < 14rem) {
  .ui-pane-head { position: static; height: auto; min-height: var(--ui-pane-head-h); flex-wrap: wrap; padding-block: var(--ui-space-2); }
  .ui-pane-head__lines { flex-basis: 5rem; }
  .ui-pane-head__title, .ui-pane-head__title[data-alone], .ui-pane-head__subtitle { display: block; overflow: visible; white-space: normal; overflow-wrap: anywhere; }
}
@media print { .ui-pane-head { position: static; height: auto; min-height: var(--ui-pane-head-h); } .ui-pane-head :is(.ui-pane-head__way, .ui-pane-head__actions) { display: none; } }
</style>
