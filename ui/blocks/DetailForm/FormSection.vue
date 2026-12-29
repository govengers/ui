<script setup lang="ts">
// FormSection: one part of a longer form. Its heading and a line of help stand beside the fields where
// there is room for both, above them where there is not; a rule parts it from the one before.
import { useId } from 'vue'

defineProps<{
  title: string
  /** What the fields are used for: "Printed on every delivery note." */
  description?: string | undefined
}>()
const id = useId()
</script>

<template>
  <section class="ui-form-section" :aria-labelledby="id">
    <div class="ui-form-section__grid">
      <div>
        <h3 :id="id" class="ui-form-section__title">{{ title }}</h3>
        <p v-if="description" class="ui-form-section__description">{{ description }}</p>
      </div>
      <div class="ui-form-section__fields"><slot /></div>
    </div>
  </section>
</template>

<style scoped>
.ui-form-section { container-type: inline-size; }
.ui-form-section + .ui-form-section { margin-block-start: var(--ui-space-2); padding-block-start: var(--ui-space-6); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.ui-form-section__grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); }
.ui-form-section__title { font-size: var(--ui-text-md); }
.ui-form-section__description { margin-block-start: var(--ui-space-1); color: var(--ui-muted); font-size: var(--ui-text-sm); text-wrap: pretty; }
.ui-form-section__fields { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); min-width: 0; }
@container (min-width: 40rem) {
  .ui-form-section__grid { grid-template-columns: minmax(10rem, 2fr) minmax(0, 5fr); gap: var(--ui-space-8); }
}
</style>
