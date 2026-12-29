<script setup lang="ts">
// The changes by name, with the words that made way and those that came: what somebody reads who does
// not read the text. A press shows the change; the tick says that it was looked at.
import { useI18n } from 'vue-i18n'
import Icon from '../../Icon/Icon.vue'
import { kindKeys, type DiffChange } from './diff'
import DiffWords from './DiffWords.vue'

defineProps<{ changes: readonly DiffChange[]; at: number | undefined; seen: readonly string[] }>()
const emit = defineEmits<{ show: [index: number] }>()
const { t } = useI18n()

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  event.preventDefault()
  const buttons = [...(event.currentTarget as HTMLElement).querySelectorAll('button')]
  const by = event.key === 'ArrowDown' ? 1 : -1
  const next = (buttons.indexOf(event.target as HTMLButtonElement) + by + buttons.length) % buttons.length
  buttons[next]?.focus()
  emit('show', next)
}
</script>

<template>
  <ol class="ui-diff-list" @keydown="onKeydown">
    <li v-for="(change, index) in changes" :key="change.id">
      <button type="button" class="ui-diff-list__change" :aria-current="index === at ? 'true' : undefined" @click="emit('show', index)">
        <span class="ui-diff-list__title"><bdi>{{ change.title }}</bdi></span>
        <span class="ui-diff-list__words">
          <template v-if="change.places"><span v-for="(words, place) in change.places" :key="place" dir="auto" class="ui-diff-list__place"><DiffWords :words="words" /></span></template>
          <template v-else>{{ t(kindKeys[change.kind]) }}</template>
        </span>
        <span v-if="change.note" class="ui-diff-list__note"><bdi>{{ change.note }}</bdi></span>
         <!-- The one that is looked at now says so by its ground. -->
        <Icon v-if="index !== at && seen.includes(change.id)" class="ui-diff-list__seen" name="check" size="sm" :label="t('ui.diffWasSeen')" />
      </button>
    </li>
  </ol>
</template>

<style scoped>
.ui-diff-list { display: grid; margin: 0; padding: 0; list-style: none; }
.ui-diff-list__change {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0 var(--ui-space-2);
  width: 100%;
  min-height: var(--ui-touch-min);
  padding: var(--ui-space-2) var(--ui-space-3);
  border: 0;
  border-radius: var(--ui-radius-control);
  background: none;
  font-size: var(--ui-text-sm);
  text-align: start;
}
@media (hover: hover) { .ui-diff-list__change:hover { background: var(--ui-surface-2); } }
.ui-diff-list__change[aria-current] { background: var(--ui-selected); color: var(--ui-on-selected); }
.ui-diff-list__title { font-weight: var(--ui-weight-medium); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ui-diff-list__words { display: grid; grid-column: 1; min-width: 0; color: var(--ui-muted); }
.ui-diff-list__place { min-width: 0; overflow-wrap: anywhere; }
.ui-diff-list__note { grid-column: 1; }
.ui-diff-list__change[aria-current] :is(.ui-diff-list__words, .ui-diff-list__note) { color: inherit; }
.ui-diff-list__seen { grid-area: 1 / 2; align-self: center; color: var(--ui-muted); }
</style>
