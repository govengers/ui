<script setup lang="ts">
// What the agent is told, in the words of whoever owns it. Every letter goes into the draft, or waits until it can;
// beside the text stands what contradicts the switches, and under it what is different from the version that works now.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import RadioGroup from '../../../../../ui/RadioGroup/RadioGroup.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Diff from '../../../../../ui/blocks/Diff/Diff.vue'
import MarkdownEditor from '../../../../../ui/blocks/Markdown/MarkdownEditor.vue'
import { toast } from '../../../../../ui/Toast/toast'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useAct } from '../act'
import type { Model } from '../model'
import { useMonth } from '../parts/month'
import { useWords } from '../parts/words'
import { find } from '../rules/tables'
import { prices } from '../rules/tokens'
import { useStore } from '../store'
import RemarkLine from './RemarkLine.vue'
import type { OpenAgent } from './useAgent'

const props = defineProps<{ open: OpenAgent }>()
const { t } = useI18n()
const { act } = useAct()
const { state, lostSince, unsaved } = useStore()
const { euro } = useWords()
const { agent, setup, live, remarks } = props.open
const { id } = agent.value!

const text = ref(unsaved.get(id) ?? setup.value.instructions)
const refused = ref('')
let timer: ReturnType<typeof setTimeout> | undefined
async function save(changes: Parameters<typeof act<'editDraft'>>[1]['changes']): Promise<void> {
  refused.value = (await act('editDraft', { agent: id, changes }))?.text ?? ''
}
/** What the server was asked to keep and has not answered yet. */
let asked: string | undefined
async function flush(): Promise<void> {
  clearTimeout(timer)
  const typed = unsaved.get(id)
  if (typed === undefined) return
  asked = typed
  await save({ instructions: typed })
  if (asked === typed) asked = undefined
  // Whoever has typed on meanwhile is saved again by the timer.
  if (refused.value === '' && unsaved.get(id) === typed) unsaved.delete(id)
}
watch(text, (next) => {
  clearTimeout(timer)
  // As it stands already, and nothing else is on its way there.
  if (next === setup.value.instructions && asked === undefined) { unsaved.delete(id); refused.value = ''; return }
  unsaved.set(id, next)
  timer = setTimeout(() => void flush(), 400)
})
// A switch, Undo or Discard has changed the text while it stands here; what is typed right now stays.
watch(() => setup.value.instructions, (next) => { if (!unsaved.has(id)) text.value = next })
watch(lostSince, (lost) => { if (lost === null) void flush() })
useShortcuts(() => t('agents.agent.tab.text'), () => [{
  keys: 'mod+s', label: t('agents.agent.save'), inFields: true,
  run: () => void flush().then(() => { if (refused.value === '') toast({ message: t('agents.agent.saved'), key: 'draft' }) }),
}])
onMounted(flush)
onBeforeUnmount(flush)

const reads = computed(() => agent.value!.reads.flatMap((id) => find(state.value, 'sources', id) ?? []))
const different = computed(() => text.value !== live.value.instructions)
/** The same tokens at the price of the other model. */
const costs = useMonth()
const month = computed(() => costs.of(agent.value!.id)?.spent ?? 0)
const models = computed(() => (['Large', 'Small'] as const).map((value) => ({
  value, label: t(`agents.agent.model.${value}`),
  description: value === agent.value!.model ? t('agents.agent.model.now', { cost: euro(month.value) }) : t('agents.agent.model.instead', { cost: euro(Math.round((month.value * prices[value].read) / prices[agent.value!.model].read)) }),
})))
</script>

<template>
  <div class="text">
    <section class="write">
      <Field :label="t('agents.agent.tab.text')" hide-label :error="refused || undefined"><MarkdownEditor v-model="text" name="instructions" :rows="10" data-action="editDraft" @focusout="flush" /></Field>
      <Diff v-if="different && agent!.live > 0" :tools="false" kind="lines" layout="unified" :context="1" :title="t('agents.agent.text.against', { n: agent!.live })" :before="live.instructions" :after="text" :before-label="t('agents.agent.version', { n: agent!.live })" :after-label="t('agents.agent.draft', { n: agent!.live + 1 })" />
    </section>
    <aside>
      <section v-if="remarks.length > 0">
        <h2>{{ t('agents.agent.remark.title') }}</h2>
        <RemarkLine v-for="remark in remarks" :key="remark.tool.id" :remark="remark" :agent="agent!.id" to="tools" />
      </section>
      <Field :label="t('agents.agent.model.title')" group :hint="t('agents.agent.model.hint')">
        <RadioGroup :model-value="setup.model" name="model" :options="models" data-action="editDraft" @update:model-value="save({ model: $event as Model })" />
      </Field>
      <section v-if="reads.length > 0">
        <h2>{{ t('agents.agent.text.reads') }}</h2>
        <ul><li v-for="source in reads" :key="source.id">{{ source.name }}<span>{{ source.valid }}</span></li></ul>
      </section>
    </aside>
  </div>
</template>

<style scoped>
.text { display: grid; grid-template-columns: minmax(0, 1fr) 16rem; gap: var(--ui-space-8); }
.write { display: grid; align-content: start; gap: var(--ui-space-6); min-inline-size: 0; }
aside { display: grid; align-content: start; gap: var(--ui-space-6); }
aside section { display: grid; gap: var(--ui-space-2); }
ul { margin: 0; padding: 0; list-style: none; display: grid; gap: var(--ui-space-2); font-size: var(--ui-text-sm); }
li span { display: block; color: var(--ui-muted); }
h2 { margin: 0; font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
@container ui-pane (width < 44rem) { .text { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6); } }
</style>
