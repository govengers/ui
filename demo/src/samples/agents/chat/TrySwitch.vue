<script setup lang="ts">
// Several tries at the same place, an edited question or another answer: which one is shown, and the way
// to the one before and after it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { useAct } from '../act'
import type { Id, Message } from '../model'

const props = defineProps<{ tries: readonly Message[]; shown: Id }>()
const { t } = useI18n()
const { act } = useAct()
const at = computed(() => props.tries.findIndex(({ id }) => id === props.shown))
const choose = (by: 1 | -1): void => { void act('chooseTry', { message: props.tries[at.value + by]!.id }) }
</script>

<template>
  <div class="tries" role="group" :aria-label="t('agents.chat.tries.label')">
    <Button size="sm" variant="ghost" data-action="chooseTry" :label="t('agents.chat.tries.before')" :disabled="at <= 0" @click="choose(-1)"><template #icon><Icon name="chevron-left" /></template></Button>
    <span>{{ t('agents.chat.tries.of', { n: at + 1, of: tries.length }) }}</span>
    <Button size="sm" variant="ghost" data-action="chooseTry" :label="t('agents.chat.tries.after')" :disabled="at >= tries.length - 1" @click="choose(1)"><template #icon><Icon name="chevron-right" /></template></Button>
  </div>
</template>

<style scoped>
/* The arrows stand on the edge of the words over them. */
.tries { display: inline-flex; margin-inline: calc((var(--ui-icon-sm) - var(--ui-control-h-sm)) / 2); align-items: center; color: var(--ui-muted); font-size: var(--ui-text-xs); }
</style>
