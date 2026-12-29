<script setup lang="ts">
// A step that is done, or that comes later: when, how much work it is, and whether its parts are there.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Card from '../../../../../ui/Card/Card.vue'
import { formatNumber } from '../../../../../ui/format'
import { useWords } from '../words'
import type { Making, MakingStep } from '../world/hall'
import PartsMissing from './PartsMissing.vue'
import Unsent from './Unsent.vue'
import { canMove } from './useHall'

const props = defineProps<{ making: Making; step: MakingStep }>()
defineEmits<{ now: []; move: [] }>()
const { t, locale } = useI18n()
const words = useWords()
const isDone = computed(() => props.step.state === 'done')
const before = computed(() => props.making.steps[props.making.steps.findIndex((step) => step.op === props.step.op) - 1])
</script>

<template>
  <Card :title="t(`erp.op.${step.op}`)">
    <div class="ahead">
      <p v-if="isDone" class="large">{{ t('erp.production.at.doneAll', { quantity: formatNumber(making.row.quantity, locale) }) }}</p>
      <template v-else>
        <p class="large">{{ words.say('erp.production.at.waitsFor', { day: step.planned }) }}</p>
        <p v-if="before">{{ words.say('erp.production.at.comesAfter', { op: before.op }) }} {{ t('erp.production.at.planPace', { n: formatNumber(step.hours, locale) }) }}</p>
        <PartsMissing v-if="step.enough < making.row.quantity" :step="step" />
      </template>
      <div class="buttons">
        <Button v-if="making.row.op" @click="$emit('now')">{{ words.say('erp.production.at.atOnce', { op: making.row.op }) }}</Button>
        <Button v-if="canMove(step)" variant="ghost" @click="$emit('move')">{{ t('erp.production.moveTo') }}</Button>
      </div>
      <Unsent :order="making.row.id" :op="step.op" />
    </div>
  </Card>
</template>

<style scoped>
.ahead { display: grid; gap: var(--ui-space-3); }
p { margin: 0; color: var(--ui-ink-2); }
.large { color: var(--ui-ink); font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); }
.buttons { display: flex; flex-wrap: wrap; gap: var(--ui-space-3); }
</style>
