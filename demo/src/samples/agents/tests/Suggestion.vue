<script setup lang="ts">
// The sentence that repairs what is newly wrong: why it went wrong, the cases it is about, and one press to
// put it into the draft and test again.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import { useAct } from '../act'
import { useWords } from '../parts/words'
import { caseCount, costOfTest, suggestionFor } from '../rules/tests'
import { useStore } from '../store'
import type { OpenTest } from './useTest'

const props = defineProps<{ shown: OpenTest }>()
const { t } = useI18n()
const { state } = useStore()
const { act, busy } = useAct()
const { euro } = useWords()
const { test, verdict, set } = props.shown
const refused = ref('')
const sentence = computed(() => (test.value === undefined ? null : suggestionFor(test.value, verdict.value)))
const price = computed(() => euro(costOfTest({ habit: 'looks', upTo: 0, model: test.value!.model }, caseCount(state.value, set.value!.id)).cost))
async function add(): Promise<void> { refused.value = (await act('addSuggestion', { set: set.value!.id }))?.text ?? '' }
</script>

<template>
  <section v-if="sentence" class="repair">
    <div><h3>{{ t(verdict.worse === 2 ? 'agents.test.repair.both' : 'agents.test.repair.why', { n: verdict.worse, version: test!.version }, verdict.worse) }}</h3><p>{{ t('agents.test.repair.add') }} <q>{{ sentence }}</q></p></div>
    <Button variant="primary" data-action="addSuggestion" :loading="busy" @click="add">{{ t('agents.test.repair.go', { cost: price }) }}</Button>
    <p v-if="refused" class="refused" role="alert">{{ refused }}</p>
  </section>
</template>

<style scoped>
.repair { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-3) var(--ui-space-6); padding: var(--ui-space-4); border-radius: var(--ui-radius-card); background: var(--ui-surface-2); }
.repair > div { flex: 1 1 20rem; }
h3 { margin: 0 0 var(--ui-space-1); font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
p { margin: 0; color: var(--ui-ink-2); }
q { color: var(--ui-ink); font-weight: var(--ui-weight-medium); }
.refused { flex: 1 1 100%; color: var(--ui-danger); }
@container ui-pane (width < 32rem) { .repair > .ui-button { flex: 1; } }
</style>
