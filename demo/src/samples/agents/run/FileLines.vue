<script setup lang="ts">
// The lines of some changed files, one file under the other. Where there is room for two sides the reader
// chooses once for all of them (`choice`); in the run itself they are one text.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import SegmentedControl from '../../../../../ui/SegmentedControl/SegmentedControl.vue'
import Diff from '../../../../../ui/blocks/Diff/Diff.vue'
import type { ReviewFile } from '../model'

defineProps<{ files: readonly ReviewFile[]; choice?: boolean }>()
const { t } = useI18n()
const layout = ref<'split' | 'unified'>('unified')
</script>

<template>
  <div class="files">
    <SegmentedControl v-if="choice" v-model="layout" class="choice" size="sm" :label="t('ui.diffLayout')" :options="[{ value: 'split', label: t('ui.diffSplit') }, { value: 'unified', label: t('ui.diffUnified') }]" />
    <div v-for="{ name, before, after } in files" :key="name" :data-lines-of="name"><Diff :layout="layout" :tools="false" kind="lines" :title="name" :before="before" :after="after" /></div>
  </div>
</template>

<style scoped>
.files { display: grid; gap: var(--ui-space-6); container-type: inline-size; }
.files > * { min-inline-size: 0; scroll-margin-block-start: var(--ui-space-4); }
.choice { justify-self: start; }
/* There is one text anyway. */
@container (max-width: 40rem) { .choice { display: none; } }
</style>
