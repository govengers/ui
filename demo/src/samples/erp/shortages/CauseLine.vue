<script setup lang="ts">
// Why the part is missing, in one sentence, with a way to the record it names.
import { computed } from 'vue'
import { I18nT } from 'vue-i18n'
import RecordLink from '../RecordLink.vue'
import { useWords } from '../words'
import type { ShortageDetail } from '../world/reads'

const props = defineProps<{ cause: NonNullable<ShortageDetail['cause']> }>()
const words = useWords()
const facts = computed(() => Object.entries(props.cause.data).filter(([name]) => name !== 'order'))
</script>

<template>
  <I18nT :keypath="`erp.cause.${cause.kind}`" tag="p" scope="global">
    <template v-if="cause.data['order']" #order><RecordLink :id="String(cause.data['order'])" /></template>
    <template v-for="[name, value] in facts" :key="name" #[name]>{{ words.fact(name, value, cause.data['unit']) }}</template>
  </I18nT>
</template>
