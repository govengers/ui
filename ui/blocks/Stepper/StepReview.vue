<script setup lang="ts">
// StepReview: what was filled in, step by step, each with the way back to it.
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import DescriptionList from '../../DescriptionList/DescriptionList.vue'
import type { StepItem } from './stepper'

defineProps<{ steps: readonly StepItem[] }>()
defineEmits<{ change: [key: string] }>()
const { t } = useI18n()
</script>

<template>
  <div class="ui-step-review">
    <section v-for="step in steps" :key="step.key" :aria-label="step.title">
      <div class="ui-step-review__head">
        <h3>{{ step.title }}</h3>
        <Button v-if="!step.locked" size="sm" variant="ghost" @click="$emit('change', step.key)">{{ t('ui.change') }}<span class="ui-visually-hidden">{{ ` ${step.title}` }}</span></Button>
      </div>
      <DescriptionList :items="(step.summary ?? []).map(({ label, value }) => ({ key: label, label, value }))" :columns="1" />
    </section>
  </div>
</template>

<style scoped>
.ui-step-review { display: grid; gap: var(--ui-space-5); }
.ui-step-review > section + section { padding-block-start: var(--ui-space-4); border-block-start: var(--ui-border-width) solid var(--ui-border); }
.ui-step-review__head { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-3); margin-block-end: var(--ui-space-1); }
h3 { font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
</style>
