<script setup lang="ts">
// DecisionAbout: what a decision is about: the exact values, what they were struck out before them.
// Decided long ago it is folded away; then `past` puts it behind one press.
import { useI18n } from 'vue-i18n'
import Icon from '../../Icon/Icon.vue'
import type { DecisionValue } from './decision'

defineProps<{ values?: readonly DecisionValue[] | undefined; text?: string | undefined; past?: boolean | undefined }>()
defineSlots<{ default?: () => unknown }>()
const { t } = useI18n()
</script>

<template>
  <component :is="past ? 'details' : 'div'" class="ui-decision-about">
    <summary v-if="past"><Icon name="chevron-right" size="sm" />{{ t('ui.details') }}</summary>
    <div class="ui-decision-about__body">
      <p v-if="text" class="ui-decision-about__text">{{ text }}</p>
      <slot>
        <dl v-if="values?.length" class="ui-decision-about__values">
          <div v-for="value in values" :key="value.label" :data-lead="value.lead || undefined">
            <dt>{{ value.label }}</dt>
            <dd><del v-if="value.was !== undefined"><span class="ui-visually-hidden">{{ t('ui.changeFrom') + ' ' }}</span>{{ value.was }}</del><span><span v-if="value.was !== undefined" class="ui-visually-hidden">{{ t('ui.changeTo') + ' ' }}</span>{{ value.value }}</span></dd>
          </div>
        </dl>
      </slot>
    </div>
  </component>
</template>

<style scoped>
.ui-decision-about__body { display: grid; gap: var(--ui-space-4); }
.ui-decision-about__text { max-width: var(--ui-measure); color: var(--ui-ink-2); }
.ui-decision-about__values { display: grid; grid-template-columns: fit-content(40%) minmax(0, 1fr); gap: var(--ui-space-1) var(--ui-space-4); margin: 0; }
.ui-decision-about__values > div { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; align-items: baseline; }
.ui-decision-about__values dt { color: var(--ui-muted); }
/* The exact value: its own line breaks and spaces stay, a long one wraps and is never cut. */
.ui-decision-about__values { overflow-wrap: break-word; }
.ui-decision-about__values dd { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--ui-space-2); margin: 0; white-space: pre-wrap; }
.ui-decision-about__values dd > * { min-width: 0; max-width: 100%; unicode-bidi: plaintext; }
.ui-decision-about__values del { color: var(--ui-muted); text-decoration-color: var(--ui-border-strong); }
.ui-decision-about__values > [data-lead] > dd { font-size: var(--ui-text-xl); font-weight: var(--ui-weight-semibold); line-height: var(--ui-leading-tight); }
/* What counts now is the large one. */
.ui-decision-about__values > [data-lead] del { font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
/* Large text on a phone: the names over the values, so that no amount is broken inside. */
@container (max-width: 14rem) {
  .ui-decision-about__values { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-2); }
}

summary { display: inline-flex; align-items: center; gap: var(--ui-space-2); min-height: 1.5rem; color: var(--ui-muted); list-style: none; cursor: pointer; }
summary::-webkit-details-marker { display: none; }
summary > .ui-icon { transition: rotate var(--ui-duration-move) var(--ui-ease); }
[dir="rtl"] summary > .ui-icon { rotate: 180deg; }
.ui-decision-about[open] > summary > .ui-icon { rotate: 90deg; }
@media (hover: hover) { summary:hover { color: var(--ui-ink); } }
@media (pointer: coarse) { summary { min-height: var(--ui-touch-min); } }
.ui-decision-about[open] > .ui-decision-about__body { padding-block-start: var(--ui-space-1); animation: ui-decision-open var(--ui-duration) var(--ui-ease-out) backwards; }
@keyframes ui-decision-open { from { opacity: 0; translate: 0 calc(-1 * var(--ui-travel-sm)); } }
</style>
