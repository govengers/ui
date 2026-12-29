<script setup lang="ts">
// From one change to the next, around the ends, and which one it is.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import { kindKeys, type DiffChange } from './diff'
import DiffWords from './DiffWords.vue'

const props = defineProps<{
  changes: readonly DiffChange[]
  /** The change that is shown now. */
  at: number | undefined
  /** With what the change is about and what it comes to: in the bar of a narrow comparison, which has no list. */
  named?: boolean | undefined
}>()
const emit = defineEmits<{ step: [by: 1 | -1] }>()
const { t } = useI18n()
const place = computed(() => (props.at === undefined ? t('ui.diffChanges', { n: props.changes.length }, props.changes.length) : t('ui.positionOf', { n: props.at + 1, total: props.changes.length })))
const change = computed(() => (props.named && props.at !== undefined ? props.changes[props.at] : undefined))
</script>

<template>
  <div class="ui-diff-steps" role="group" :aria-label="t('ui.diffSteps')">
    <Button v-if="changes.length > 1" size="sm" :label="t('ui.diffPrevious')" @click="emit('step', -1)"><template #icon><Icon name="arrow-up" /></template></Button>
    <span class="ui-diff-steps__words">
      <template v-if="change">
        <span class="ui-diff-steps__line"><strong><bdi>{{ change.title }}</bdi></strong> <span class="ui-diff-steps__place">{{ place }}</span></span>
        <span class="ui-diff-steps__line">
          <template v-if="change.note">{{ change.kind === 'changed' ? '' : `${t(kindKeys[change.kind])}: ` }}<bdi>{{ change.note }}</bdi></template>
          <template v-else-if="change.places"><template v-for="(words, index) in change.places" :key="index">{{ index > 0 ? ', ' : '' }}<DiffWords :words="words" /></template></template>
          <template v-else>{{ t(kindKeys[change.kind]) }}</template>
        </span>
      </template>
      <template v-else>{{ place }}</template>
    </span>
    <Button size="sm" :label="t(changes.length > 1 ? 'ui.diffNext' : 'ui.diffShow')" @click="emit('step', 1)"><template #icon><Icon name="arrow-down" /></template></Button>
  </div>
</template>

<style scoped>
.ui-diff-steps { display: flex; align-items: center; gap: var(--ui-space-2); min-width: 0; }
.ui-diff-steps__words { min-width: 0; font-size: var(--ui-text-sm); }
.ui-diff-steps__words:has(> .ui-diff-steps__line) { flex: 1; }
.ui-diff-steps__line { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
strong { font-weight: var(--ui-weight-semibold); }
.ui-diff-steps__place { margin-inline-start: var(--ui-space-1); color: var(--ui-muted); font-variant-numeric: tabular-nums; }
</style>
