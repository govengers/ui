<script setup lang="ts">
// The sentence that repairs what is newly wrong: why it went wrong, the cases it is about, and one press to
// put it into the draft and test again.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import { useWords } from '../parts/words'
import { caseCount, costOfTest } from '../rules/tests'
import { useStore } from '../store'
import type { OpenTest } from './useTest'
import { useTesting } from './useTesting'

const props = defineProps<{ shown: OpenTest }>()
const { t } = useI18n()
const { state } = useStore()
const { repair, busy } = useTesting()
const { euro } = useWords()
const { suggestion, test, set } = props.shown
const n = computed(() => suggestion.value?.cases.length ?? 0)
/** What went wrong: it paid too early, or only worked the amount out too early, where a person was asked in the end. */
const why = computed(() => (suggestion.value?.cases.some((each) => each.draft?.asked) ? 'asked' : n.value === 2 ? 'both' : 'why'))
const refused = ref('')
const price = computed(() => euro(costOfTest({ ...test.value!, habit: 'looks' }, caseCount(state.value, set.value!.id)).cost))
async function add(): Promise<void> {
  // All of the next test, not the one outcome of this one somebody looks at.
  props.shown.outcome.value = null
  refused.value = (await repair(set.value!.id))?.text ?? ''
}
</script>

<template>
  <section v-if="suggestion" class="repair">
    <div><h3>{{ t(`agents.test.repair.${why}`, { n, version: test!.version }, n) }}</h3><p>{{ t('agents.test.repair.add') }} <q>{{ suggestion.line }}</q></p></div>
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
