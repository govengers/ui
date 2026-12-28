<script setup lang="ts">
// What is left of the part at the end of each day, below zero what is missing; with ticked fixes the
// bars show what they would make of it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Chart from '../../../../../ui/Chart/Chart.vue'
import { useWords } from '../words'
import type { ShortageDetail } from '../world/reads'

const props = defineProps<{ detail: ShortageDetail }>()
const { t } = useI18n()
const words = useWords()
const categories = computed(() => props.detail.days.map((day) => ({ key: day, label: words.value.weekday(day), short: words.value.day(day) })))
const values = computed(() => props.detail.draft?.balance ?? props.detail.balance)
</script>

<template>
  <Chart :label="t('erp.shortages.balanceOf', { name: detail.name })" type="bar" height="11rem" :categories="categories"
    :series="[{ key: 'left', label: t('erp.shortages.now'), tone: 1, values }]" :format="(value: number) => words.quantity(value, detail.unit)" />
</template>
