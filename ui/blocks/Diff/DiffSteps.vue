<script setup lang="ts">
// From one change to the next, around the ends, and which one it is.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import type { DiffChange } from './diff'

const props = defineProps<{
  changes: readonly DiffChange[]
  /** The change that is shown now. */
  at: number | undefined
  /** With the name of the change: in the bar of a narrow comparison, which has no list. */
  named?: boolean | undefined
}>()
const emit = defineEmits<{ step: [by: 1 | -1] }>()
const { t } = useI18n()
const words = computed(() => {
  const { changes, at } = props
  if (at === undefined) return t('ui.diffChanges', { n: changes.length }, changes.length)
  const place = t('ui.positionOf', { n: at + 1, total: changes.length })
  return props.named ? `${place}, ${changes[at]?.title ?? ''}` : place
})
</script>

<template>
  <div class="ui-diff-steps" role="group" :aria-label="t('ui.diffSteps')">
    <Button size="sm" :label="t('ui.diffPrevious')" :disabled="changes.length === 0" @click="emit('step', -1)"><template #icon><Icon name="arrow-up" /></template></Button>
    <span class="ui-diff-steps__words">{{ words }}</span>
    <Button size="sm" :label="t('ui.diffNext')" :disabled="changes.length === 0" @click="emit('step', 1)"><template #icon><Icon name="arrow-down" /></template></Button>
  </div>
</template>

<style scoped>
.ui-diff-steps { display: flex; align-items: center; gap: var(--ui-space-2); min-width: 0; }
.ui-diff-steps__words { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--ui-text-sm); }
</style>
