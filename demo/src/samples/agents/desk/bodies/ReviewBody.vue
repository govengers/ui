<script setup lang="ts">
// A change somebody has to approve: what was wrong in one sentence, what was checked, and the lines of every file.
import { useI18n } from 'vue-i18n'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import type { Body } from '../../model'
import FileLines from '../../run/FileLines.vue'

defineProps<{ body: Extract<Body, { kind: 'review' }> }>()
const { t } = useI18n()
</script>

<template>
  <div class="review">
    <section><h3>{{ t('agents.desk.review.cause') }}</h3><p>{{ body.cause }}</p><p class="checks"><Icon name="check" size="sm" />{{ body.checks }}</p></section>
    <section>
      <h3>{{ t('agents.desk.review.files', { n: body.files.length }, body.files.length) }}</h3>
      <FileLines choice :files="body.files" />
    </section>
  </div>
</template>

<style scoped>
.review { display: grid; gap: var(--ui-space-6); }
section { min-inline-size: 0; }
h3 { margin: 0 0 var(--ui-space-2); font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
p { margin: 0; max-inline-size: var(--ui-measure); }
.checks { display: flex; align-items: center; gap: var(--ui-space-1); margin-block-start: var(--ui-space-2); color: var(--ui-success-ink); }
</style>
