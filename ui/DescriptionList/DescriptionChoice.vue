<script setup lang="ts">
// A value that is one of a few: a ValuePicker in its place. What is taken stands there at once and is
// saved; refused, the old one is back, with the reason under it.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../Icon/Icon.vue'
import { fieldText } from '../submit'
import ValuePicker from '../ValuePicker/ValuePicker.vue'
import type { Description, DescriptionEdit } from './DescriptionList.vue'
import { useSaving, type Save } from './saving'

const props = defineProps<{ item: Description; edit: DescriptionEdit; save: Save }>()
defineSlots<{ default?: () => unknown }>()

const { t } = useI18n()
const { send, busy, problem } = useSaving(() => props.item, () => props.save)
const options = computed(() => props.edit.options ?? [])
const nothing = computed(() => props.item.empty ?? t('ui.noValue'))
/** By its value, else by the words that are shown. */
const current = computed(() => options.value.find(({ value, label }) => (props.edit.value === undefined ? label === props.item.value : String(value) === String(props.edit.value)))?.value ?? null)
/** Taken and on its way; undefined when nothing is. */
const taken = ref<string | number | null>()

/** One after the other: what is taken while the last one is being saved goes next. */
async function take(value: string | number | null): Promise<void> {
  taken.value = value
  if (busy.value) return
  while (taken.value !== undefined) {
    const sent: string | number | null = taken.value
    await send(String(sent ?? ''))
    // Something else was taken meanwhile: that is what counts, whatever became of this one.
    if (taken.value === sent) taken.value = undefined
  }
}
</script>

<template>
  <div class="ui-description-choice">
    <ValuePicker :model-value="taken === undefined ? current : taken" :options="options" :label="item.label" :name="item.key" :none="edit.required ? undefined : nothing" :placeholder="nothing" @update:model-value="take">
      <template v-if="$slots['default'] && taken === undefined && current !== null" #value><slot /></template>
    </ValuePicker>
    <p v-if="problem" class="ui-description-choice__problem" role="alert"><Icon name="circle-exclamation-point" size="sm" />{{ fieldText(problem, t) }}</p>
  </div>
</template>

<style scoped>
/* A column: beside other words of its line the picker would stand on their middle, a pixel lower. */
.ui-description-choice { display: flex; flex-direction: column; align-items: flex-start; min-width: 0; margin-block: calc((2rem - var(--ui-control-h-sm)) / 2); }
/* As a value that is typed says it: it can be changed. */
@media (hover: hover) {
  /* The words are cut where they are too long, and their line with them: it gets room below. */
  .ui-description-choice :deep(.ui-value-picker__words) { margin-block-end: -0.2em; padding-block-end: 0.2em; text-decoration: underline dotted 1px var(--ui-border-strong); text-underline-offset: 0.3em; }
}
/* It is read as the typed values beside it are: whole, over as many lines as it needs, the first on the
   line of its name. */
.ui-description-choice :deep(.ui-value-picker__words) { overflow: visible; padding-block: calc((2rem - 1lh) / 2 - var(--ui-border-width)); overflow-wrap: anywhere; white-space: normal; }
.ui-description-choice__problem { display: flex; align-items: flex-start; gap: var(--ui-space-1); padding-block: var(--ui-space-1); color: var(--ui-danger); overflow-wrap: anywhere; }
.ui-description-choice__problem > .ui-icon { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
</style>
