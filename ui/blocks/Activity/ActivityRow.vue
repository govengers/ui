<script setup lang="ts">
// ActivityRow: one entry of an Activity. What somebody said has their face and stands in full; what
// happened is one quiet line with a small mark, the old value struck out before the new one.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Avatar from '../../Avatar/Avatar.vue'
import Disclosure from '../../Disclosure/Disclosure.vue'
import Icon from '../../Icon/Icon.vue'
import { aroundNumbers, formatDate, formatDateTime, formatSpan, formatTime } from '../../format'
import { useNow } from '../../now'
import { around, isDay, personOf, type ActivityEntry } from './activity'

const props = defineProps<{
  entry: ActivityEntry
  /** By the same person as the one before it: the name stays, quiet. */
  again?: boolean | undefined
}>()
defineSlots<{
  mark?: () => unknown
  text?: () => unknown
  detail?: () => unknown
  end?: () => unknown
}>()

const { t, locale } = useI18n()
const person = computed(() => personOf(props.entry.by))
const words = computed(() => (props.entry.what === undefined ? undefined : around(props.entry.what)))
const said = computed(() => props.entry.text !== undefined)
const changes = computed(() => props.entry.changes ?? [])
const now = useNow('second', () => props.entry.running === true)
const time = computed(() => (props.entry.running ? formatSpan((now.value.getTime() - Date.parse(props.entry.at)) / 1000) : isDay(props.entry.at) ? '' : formatTime(props.entry.at, locale.value)))
const exact = computed(() => (isDay(props.entry.at) ? formatDate(`${props.entry.at}T00:00`, locale.value) : formatDateTime(props.entry.at, locale.value)))
</script>

<template>
  <div class="ui-activity-row" :data-said="said || undefined" :data-tone="entry.tone" :data-running="entry.running || undefined" :data-again="again || undefined">
    <span class="ui-activity-row__mark">
      <slot name="mark">
        <Avatar v-if="said && person" :name="person.name" :src="person.src" size="sm" aria-hidden="true" />
        <Icon v-else-if="entry.running" name="loader-circle" size="sm" busy :label="t('ui.running')" />
        <Icon v-else-if="entry.icon" :name="entry.icon" size="sm" />
        <span v-else class="ui-activity-row__dot" />
      </slot>
    </span>
    <p class="ui-activity-row__line">
      <strong v-if="person" class="ui-activity-row__name">{{ person.name }}</strong>
      <template v-if="words">
        {{ ' ' }}<template v-for="(part, at) in aroundNumbers(words[0])" :key="at"><span v-if="at % 2" class="ui-activity-row__number">{{ part }}</span><template v-else>{{ part }}</template></template><template v-if="entry.object">
          <RouterLink v-if="entry.object.to" class="ui-activity-row__object" :to="entry.object.to">{{ entry.object.label }}</RouterLink>
          <a v-else-if="entry.object.href" class="ui-activity-row__object" :href="entry.object.href">{{ entry.object.label }}</a>
          <span v-else class="ui-activity-row__object">{{ entry.object.label }}</span>
        </template>{{ words[1] }}
      </template>
    </p>
    <span class="ui-activity-row__end">
      <span v-if="entry.result" class="ui-activity-row__result">{{ entry.result }}</span>
      <time class="ui-activity-row__time" :datetime="entry.at" :title="exact">{{ time }}</time>
      <slot name="end" />
    </span>
    <!-- Under the line and as wide as the row: the time stands beside the first line only. -->
    <div v-if="said || changes.length > 0 || entry.detail" class="ui-activity-row__more">
      <ul v-if="changes.length > 0" class="ui-activity-row__changes">
        <li v-for="(change, index) in changes" :key="index">
          <span v-if="change.field" class="ui-activity-row__field">{{ change.field }}</span>
          <del v-if="change.from !== undefined"><span class="ui-visually-hidden">{{ t(change.to === undefined ? 'ui.changeGone' : 'ui.changeFrom') + ' ' }}</span>{{ change.from }}</del>
          <ins v-if="change.to !== undefined"><span class="ui-visually-hidden">{{ t('ui.changeTo') + ' ' }}</span>{{ change.to }}</ins>
        </li>
      </ul>
      <div v-if="said" class="ui-activity-row__text" :data-plain="!$slots.text || undefined"><slot name="text">{{ entry.text }}</slot></div>
      <Disclosure v-if="entry.detail" quiet class="ui-activity-row__detail" :label="entry.detail.label">
        <slot name="detail"><pre class="ui-activity-row__behind" tabindex="0">{{ entry.detail.text }}</pre></slot>
      </Disclosure>
    </div>
  </div>
</template>

<style scoped>
.ui-activity-row {
  display: grid;
  grid-template-columns: var(--ui-activity-gutter, 1.75rem) minmax(0, 1fr) auto;
  column-gap: var(--ui-space-3);
  font-size: var(--ui-text-sm);
  color: var(--ui-ink-2);
}
/* The mark stands on the middle of the first line. */
.ui-activity-row__mark { display: grid; place-items: center; height: 1lh; color: var(--ui-muted); }
.ui-activity-row[data-said] .ui-activity-row__mark { height: 1.75rem; }
.ui-activity-row[data-said] :is(.ui-activity-row__line, .ui-activity-row__end) { padding-block-start: calc((1.75rem - 1lh) / 2); }
.ui-activity-row__dot { width: 0.4375rem; height: 0.4375rem; border-radius: var(--ui-radius-pill); background: var(--ui-border-strong); }
.ui-activity-row[data-tone="success"] .ui-activity-row__mark { color: var(--ui-success-ink); }
.ui-activity-row[data-tone="warning"] .ui-activity-row__mark { color: var(--ui-warning-ink); }
.ui-activity-row[data-tone="danger"] .ui-activity-row__mark { color: var(--ui-danger); }
.ui-activity-row[data-running] .ui-activity-row__mark { color: var(--ui-info-ink); }
.ui-activity-row[data-tone] .ui-activity-row__dot { background: currentColor; }
/* Forced colours take every ground away, and the dot is nothing else. */
@media (forced-colors: active) { .ui-activity-row .ui-activity-row__mark > .ui-activity-row__dot { background: CanvasText; } }

.ui-activity-row__line, .ui-activity-row__more { min-width: 0; overflow-wrap: anywhere; }
.ui-activity-row__more { grid-column: 2 / -1; }
.ui-activity-row__name { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
.ui-activity-row[data-again] .ui-activity-row__name { color: inherit; font-weight: inherit; }
.ui-activity-row[data-running] .ui-activity-row__line { color: var(--ui-ink); }
.ui-activity-row__object { color: var(--ui-ink); font-weight: var(--ui-weight-medium); }
/* The number of a record is not torn apart at the end of a line. */
.ui-activity-row__number { white-space: nowrap; }
a.ui-activity-row__object { text-decoration-color: var(--ui-border-strong); }
/* A word in a sentence is lower than a finger: it reaches up to half the way to the next row. */
@media (pointer: coarse) {
  a.ui-activity-row__object { position: relative; }
  a.ui-activity-row__object::after { content: ''; position: absolute; inset: -0.75rem -0.25rem; }
}
@media (hover: hover) { a.ui-activity-row__object:hover { color: var(--ui-link); text-decoration-color: currentColor; } }

.ui-activity-row__changes { display: grid; margin: 0; padding: 0; list-style: none; }
.ui-activity-row__changes > li { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--ui-space-2); }
.ui-activity-row__field { color: var(--ui-muted); }
.ui-activity-row__changes del { color: var(--ui-muted); text-decoration-color: var(--ui-border-strong); }
.ui-activity-row__changes ins { color: var(--ui-ink); font-weight: var(--ui-weight-medium); text-decoration: none; }

.ui-activity-row__text { max-width: var(--ui-measure); color: var(--ui-ink); text-wrap: pretty; }
/* The line breaks of what was typed; Markdown has its own. */
.ui-activity-row__text[data-plain] { white-space: pre-line; }

.ui-activity-row__detail :deep(.ui-disclosure__label) { font-weight: var(--ui-weight-normal); color: var(--ui-muted); }
.ui-activity-row__behind {
  max-height: 16rem;
  margin: 0;
  padding: var(--ui-space-3);
  overflow: auto;
  overscroll-behavior: contain;
  border-radius: var(--ui-radius-control);
  background: var(--ui-sunk);
  color: var(--ui-ink);
  font-size: var(--ui-text-xs);
  white-space: pre-wrap;
}

/* The time ends every row at one edge, also where one of them has a Button. */
.ui-activity-row__end { display: flex; align-items: baseline; gap: var(--ui-space-3); align-self: start; color: var(--ui-muted); white-space: nowrap; }
/* A Button stands on the line of the sentence and makes it no higher. */
.ui-activity-row__end > :deep(.ui-button) { margin-block: calc((1lh - var(--ui-control-h-sm)) / 2); }
.ui-activity-row__result { color: var(--ui-ink-2); }
.ui-activity-row__result, .ui-activity-row__changes :is(del, ins) { unicode-bidi: plaintext; }
.ui-activity-row__time { order: 1; min-width: 4.5em; font-size: var(--ui-text-xs); line-height: calc(var(--ui-text-sm) * var(--ui-leading)); text-align: end; }

/* In a pane or on a phone the result stands under the sentence, and only the time beside it. */
@container (max-width: 26rem) {
  .ui-activity-row__end { flex-direction: column; align-items: flex-end; gap: 0; }
  .ui-activity-row__time { order: 0; }
  /* Under the time, not over it: on touch it is higher than the line it stood on. */
  .ui-activity-row__end > :deep(.ui-button) { margin-block-start: 0; }
  /* With a Button it is two lines high, and the words under the sentence do not wait for the second one. */
  .ui-activity-row:has(> .ui-activity-row__end > .ui-button) {
    grid-template-rows: auto 1fr;
    & > :is(.ui-activity-row__mark, .ui-activity-row__line) { grid-row: 1; }
    & > .ui-activity-row__end { grid-area: 1 / 3 / span 2; }
    & > .ui-activity-row__more { grid-area: 2 / 2; }
  }
}
/* Large text on a phone: result and time under the sentence, whose words are not broken inside for them. */
@container (max-width: 15rem) {
  .ui-activity-row > .ui-activity-row__end { grid-column: 2 / -1; flex-flow: row wrap; align-items: baseline; gap: 0 var(--ui-space-3); padding: 0; }
  .ui-activity-row__time { min-width: 0; }
}
</style>
