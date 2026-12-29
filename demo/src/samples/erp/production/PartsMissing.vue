<script setup lang="ts">
// A part of this step is missing: how many, until when, and for how many pieces the others are enough.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import { formatNumber } from '../../../../../ui/format'
import { shortageRoute } from '../records'
import { useWords } from '../words'
import type { MakingStep } from '../world/hall'

const props = defineProps<{ step: MakingStep; /** Somebody wants to begin now, not on its day: what comes in time is missing, too. */ now?: boolean }>()
const { t, locale } = useI18n()
const words = useWords()
/** The one that comes last holds it up; with the others nobody has to be bothered. */
const worst = computed(() => props.step.needs.filter((need) => need.missing > 0 && (props.now || need.late)).sort((left, right) => right.until!.localeCompare(left.until!))[0])
const said = computed(() => {
  if (worst.value === undefined) return ''
  const { name, unit, quantity, missing, until, ordered } = worst.value
  const facts = { missing: formatNumber(missing, locale.value), quantity, unit, name }
  return words.value.say(ordered ? 'erp.production.at.short' : 'erp.production.at.shortOpen', { ...facts, day: until! })
})
</script>

<template>
  <Banner v-if="worst" variant="warning" live="off">
    {{ said }} {{ step.enough > step.made ? t(step.made > 0 ? 'erp.production.at.enoughMore' : 'erp.production.at.enough', { n: formatNumber(step.enough - step.made, locale) }, step.enough - step.made) : t('erp.production.at.enoughNone') }}
    <template #action><Button size="sm" :to="shortageRoute(worst.item)">{{ t('erp.production.at.see') }}</Button></template>
  </Banner>
</template>
