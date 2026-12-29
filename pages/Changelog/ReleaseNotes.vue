<script setup lang="ts">
// One release: its number and day at the side, what changed in it beside them. Every change has an
// address, which its button copies; the one the address of the page names stands on a ground.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRouter } from 'vue-router'
import CopyButton from '../../ui/CopyButton/CopyButton.vue'
import Icon from '../../ui/Icon/Icon.vue'
import { formatDate } from '../../ui/format'
import { highlight } from '../../ui/listbox'
import type { NotedRelease } from './entries'

const props = defineProps<{
  release: NotedRelease
  /** What was searched for: marked in the words. */
  query: string
  /** The address on the page somebody came for. */
  target: string
}>()

const { t, locale } = useI18n()
const router = useRouter()
// Noon local time, so a date-only value never shows as the day before west of UTC.
const day = computed(() => formatDate(`${props.release.date}T12:00:00`, locale.value))
/** Enough of a change to tell its button from the others. */
const beginning = (text: string): string => { const words = text.split(' '); return words.length > 7 ? `${words.slice(0, 6).join(' ')}…` : text }
const address = (id: string): string => new URL(router.resolve({ hash: `#${id}` }).href, location.href).href
</script>

<template>
  <article :id="release.id" class="release" :data-target="target === release.id || undefined" :aria-labelledby="`${release.id}-title`">
    <header class="release__head">
      <h3 :id="`${release.id}-title`" class="release__version">{{ release.version }}</h3>
      <time class="release__day" :datetime="release.date">{{ day }}</time>
      <CopyButton class="copy" icon="link" icon-only :value="address(release.id)" :label="t('help.changelog.copyRelease', { version: release.version })" />
    </header>
    <div class="release__groups">
      <section v-for="{ group, changes } in release.groups" :key="group">
        <h4 class="release__group"><Icon v-if="group === 'Security'" name="triangle-exclamation-point" size="sm" class="release__warning" />{{ t(`ui.group${group}`) }}</h4>
        <ul class="release__changes">
          <li v-for="{ id, text, audience, lead } in changes" :id="id" :key="id" class="change" :data-target="target === id || undefined">
            <span>
              <strong v-if="audience" class="change__audience"><component :is="match ? 'mark' : 'span'" v-for="({ text: run, match }, nth) in highlight(audience, query)" :key="nth">{{ run }}</component>: </strong>
              <template v-if="text !== lead?.label"><component :is="match ? 'mark' : 'span'" v-for="({ text: run, match }, nth) in highlight(text, query)" :key="nth">{{ run }}</component>{{ ' ' }}</template>
              <a v-if="lead && /^https?:/.test(lead.to)" class="change__lead" :href="lead.to" target="_blank" rel="noopener">{{ lead.label }}</a>
              <RouterLink v-else-if="lead" class="change__lead" :to="lead.to">{{ lead.label }}</RouterLink>
            </span>
            <CopyButton class="copy" icon="link" icon-only :value="address(id)" :label="t('help.changelog.copyChange', { version: release.version, change: beginning(text) })" />
          </li>
        </ul>
      </section>
    </div>
  </article>
</template>

<style scoped>
.release { display: grid; gap: var(--ui-space-3) var(--ui-space-8); padding-block: var(--ui-space-6); }
.release__head { display: flex; flex-wrap: wrap; align-items: center; align-self: start; gap: var(--ui-space-1) var(--ui-space-3); }
.release__version { font-size: var(--ui-text-lg); font-variant-numeric: tabular-nums; }
.release__day { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.release__groups { display: grid; gap: var(--ui-space-5); min-width: 0; }
.release__group { display: flex; align-items: center; gap: var(--ui-space-2); margin-block-end: var(--ui-space-1); font-family: var(--ui-font-sans); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
.release__warning { color: var(--ui-warning); }
.release__changes { display: grid; margin: 0; padding: 0; list-style: none; }
.change { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: var(--ui-space-2); margin-inline: calc(-1 * var(--ui-space-2)); padding: var(--ui-space-1) var(--ui-space-2); line-height: var(--ui-leading); overflow-wrap: break-word; text-wrap: pretty; }
.change__audience { font-weight: var(--ui-weight-semibold); }
.change__lead { position: relative; font-weight: var(--ui-weight-medium); white-space: nowrap; }
.change mark { border-radius: 2px; background: var(--ui-selected); color: inherit; }

/* What the address names: out of the way of the bar above, on a ground that stays as long as the address does. */
.release, .change { scroll-margin-top: calc(var(--ui-sticky-top) + var(--ui-space-4)); }
.change[data-target], .release[data-target] .release__version { border-radius: var(--ui-radius-sm); background: var(--ui-selected); }
.release[data-target] .release__version { box-shadow: 0 0 0 var(--ui-space-1) var(--ui-selected); }
/* The ground says where one is; a ring is for what can be pressed. */
.release__version:focus, .change:focus { outline: none; }
@media (forced-colors: active) { .change[data-target], .release[data-target] .release__version { outline: 2px solid Highlight; } }

/* The button takes no height from the line it stands in. */
.copy { align-self: start; margin-block: calc((1lh - var(--ui-control-h-sm)) / 2); }
.release__head .copy { margin-inline-start: auto; }
@media (hover: hover) {
  .copy { opacity: 0; }
  :is(.release__head, .change):is(:hover, :focus-within) .copy, .copy[data-state="failed"] { opacity: 1; }
}
@media (pointer: coarse) {
  /* A finger needs more than the height of a line; the lines stay as they are. */
  .change__lead::after { content: ""; position: absolute; inset: calc((1lh - var(--ui-touch-min)) / 2) calc(-1 * var(--ui-space-2)); }
  /* A sign at every line would be a second column of them: it stands at the release, and at the change somebody was sent to. */
  .change:not([data-target]) .copy { display: none; }
  .copy > :deep(.ui-button:not(:active)) { color: var(--ui-muted); }
}

/* Room for a column: the number stays in sight while its changes go by. */
@container (min-width: 36rem) {
  .release { grid-template-columns: 9rem minmax(0, 1fr); }
  .release__head { position: sticky; top: calc(var(--ui-sticky-top) + var(--ui-space-4)); display: grid; grid-template-columns: auto 1fr; justify-items: start; }
  .release__day { grid-column: 1 / -1; grid-row: 2; }
  .release__head .copy { margin-inline-start: 0; grid-area: 1 / 2; }
}
</style>
