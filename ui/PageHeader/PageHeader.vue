<script setup lang="ts">
// PageHeader: title, subtitle, an optional back link and the page's actions (D32). One primary
// Button at most in the actions slot. `loading`: the record behind the title is still on its way, so
// a Skeleton bar holds the title's line and, unless the subtitle is known, the subtitle's (D107).
import { useI18n } from 'vue-i18n'
import { type RouteLocationRaw } from 'vue-router'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import Skeleton from '../Skeleton/Skeleton.vue'

withDefaults(defineProps<{
  title: string
  subtitle?: string | undefined
  /** Where "back" goes; renders a ghost icon button before the title. */
  back?: RouteLocationRaw | undefined
  backLabel?: string | undefined
  /** The record behind the title is still loading: bars instead of the title and a missing subtitle. */
  loading?: boolean | undefined
}>(), { loading: false })
const { t } = useI18n()
</script>

<template>
  <header class="ui-page-header" :aria-busy="loading || undefined">
    <div class="ui-page-header__lead">
      <Button v-if="back" :to="back" variant="ghost" :label="backLabel ?? 'Back'" class="ui-page-header__back">
        <template #icon><Icon name="arrow-left" /></template>
      </Button>
      <div>
        <h1 class="ui-page-header__title">
          <span v-if="loading" class="ui-page-header__pending" data-width="title">&nbsp;<Skeleton width="100%" class="ui-page-header__bar" /><span class="ui-visually-hidden">{{ t('ui.loading') }}</span></span>
          <slot v-else name="title">{{ title }}</slot>
        </h1>
        <p v-if="subtitle || $slots.subtitle" class="ui-page-header__subtitle"><slot name="subtitle">{{ subtitle }}</slot></p>
        <p v-else-if="loading" class="ui-page-header__subtitle">
          <span class="ui-page-header__pending" data-width="subtitle">&nbsp;<Skeleton width="100%" class="ui-page-header__bar" /></span>
        </p>
      </div>
    </div>
    <div v-if="$slots.actions" class="ui-page-header__actions"><slot name="actions" /></div>
    <div v-if="$slots.tabs" class="ui-page-header__tabs"><slot name="tabs" /></div>
  </header>
</template>

<style scoped>
.ui-page-header {
  position: relative;
  isolation: isolate;
  margin-top: calc(-1 * var(--ui-header-lift));
  padding-block: var(--ui-header-pad);
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--ui-space-3) var(--ui-space-6);
}
/* The band a preset may ask for (D128): a shadow paints it past the page's column to both edges, the
   clip keeps it to the header's own height. By default it has the page's colour and no bleed, and shows nothing. */
.ui-page-header::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--ui-header-ground);
  border-bottom: var(--ui-header-rule) solid var(--ui-ink);
  box-shadow: 0 0 0 var(--ui-header-bleed) var(--ui-header-ground);
  clip-path: inset(0 -100vmax);
}
/* Tabs bring their own line and close the header. */
.ui-page-header:has(> .ui-page-header__tabs) { padding-bottom: 0; }
.ui-page-header:has(> .ui-page-header__tabs)::before { border-bottom: 0; }
.ui-page-header__lead { display: flex; align-items: flex-start; gap: var(--ui-space-2); min-width: 0; }
.ui-page-header__back { margin-top: -0.25rem; }
.ui-page-header__title { font-size: var(--ui-text-2xl); overflow-wrap: anywhere; }
.ui-page-header__subtitle { margin-top: var(--ui-space-1); color: var(--ui-muted); }
/* A line of the text to come: the no-break space gives it the line's height, the bar sits across it. */
.ui-page-header__pending { position: relative; display: inline-block; max-width: 100%; }
.ui-page-header__pending[data-width="title"] { width: 18rem; }
.ui-page-header__pending[data-width="subtitle"] { width: 26rem; }
.ui-page-header__bar { position: absolute; inset-inline: 0; top: 50%; transform: translateY(-50%); }
.ui-page-header__actions { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); align-items: center; }
/* min-width 0: the Tabs strip scrolls sideways inside the header instead of widening the page. */
.ui-page-header__tabs { flex-basis: 100%; min-width: 0; }
@media (max-width: 48rem) {
  .ui-page-header__title { font-size: var(--ui-text-xl); }
  .ui-page-header__actions { flex-basis: 100%; }
}
</style>
