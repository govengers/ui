<script setup lang="ts">
// A gate beside the plan: what must be true first, looked up and not ticked by hand, and who signs. The
// signature is offered once everything is true.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import DateField from '../../../../../ui/DateField/DateField.vue'
import Field from '../../../../../ui/Field/Field.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Checklist from '../../../../../ui/blocks/Checklist/Checklist.vue'
import type { Check } from '../../../../../ui/blocks/Checklist/checklist'
import { useLive } from '@/api/vue'
import { to } from '../areas'
import { useCommands } from '../commands'
import { isWorkday, type Day } from '../days'
import { useDirectory } from '../directory'
import { marks } from '../marks'
import Who from '../parts/Who.vue'
import type { PlannedGate } from '../server/reads'
import { useWords } from '../words'
import { live } from '../world'
import { usePlan } from './plan'

const props = defineProps<{ gate: PlannedGate }>()
const emit = defineEmits<{ open: [id: string] }>()
const { t } = useI18n()
const router = useRouter()
const words = useWords()
const { projectOf, me, nameOf: person } = useDirectory()
const { nameOf, endOf } = usePlan()
const { signGate, moveGate } = useCommands()

const issues = useLive(live.issues, () => ({ filter: { where: { field: 'id', op: 'in', value: props.gate.needs.flatMap(({ issue }) => issue ?? []) } }, limit: 50 }))
const checks = computed<Check[]>(() => props.gate.needs.map((need) => {
  const key = need.issue ?? need.phase ?? need.text
  const found = issues.data.value?.items.find(({ id }) => id === need.issue)
  const about = need.issue === undefined
    ? t('projects.gate.phaseUntil', { phase: nameOf(need.phase!), day: words.day(endOf(need.phase!) ?? '') })
    : [need.issue, found && t(marks.status[found.status].word), found?.assignee && person(found.assignee)].filter(Boolean).join(', ')
  return { key, label: need.text, state: need.met ? 'done' : found?.status === 'doing' || found?.status === 'review' ? 'running' : 'open', text: need.met ? undefined : about, action: need.met ? undefined : t('projects.gate.open') }
}))
function settle(key: string): void {
  const need = props.gate.needs.find(({ issue, phase }) => issue === key || phase === key)
  if (need?.phase !== undefined) return emit('open', need.phase)
  const address = to('issue', { params: { id: key } })
  if (address) void router.push(address)
}

const mine = computed(() => props.gate.signers.find((signer) => signer.person === me.value?.id))
const all = computed(() => props.gate.signers.every(({ at }) => at !== null))
const open = computed(() => props.gate.needs.filter(({ met }) => !met).length)
const says = computed(() => (all.value ? t('projects.gate.signed') : mine.value === undefined ? t('projects.gate.others') : mine.value.at !== null ? t('projects.gate.yours') : open.value > 0 ? t('projects.gate.waits', { n: open.value }, open.value) : ''))

const day = ref<Day | null>(props.gate.date)
watch(() => props.gate.date, (date) => { day.value = date })
async function move(to: Day | null): Promise<void> {
  if (to !== null && to !== props.gate.date) await moveGate(props.gate, to)
  day.value = props.gate.date
}
const weekend = (at: Day): string | undefined => (isWorkday(at) ? undefined : t('projects.phase.weekend'))
</script>

<template>
  <PaneHead :title="gate.name" :subtitle="projectOf(gate.project)" />
  <div class="gate">
    <p v-if="all" class="day">{{ words.Day(gate.date) }}</p>
    <Field v-else :label="t('projects.gate.day')" class="day"><DateField :model-value="day" name="date" :blocked="weekend" data-action="moveGate" @update:model-value="move" /></Field>
    <Checklist :title="t('projects.gate.needs')" :checks="checks" :loading="issues.loading.value && !issues.data.value" @settle="settle" />
    <section>
      <h3>{{ t('projects.gate.signers') }}</h3>
      <ul>
        <li v-for="signer in gate.signers" :key="signer.person"><Who :id="signer.person" named /><time v-if="signer.at" :datetime="signer.at" :title="words.exact(signer.at)">{{ words.moment(signer.at) }}</time><span v-else>{{ t('projects.gate.notYet') }}</span></li>
      </ul>
    </section>
  </div>
  <PaneFoot>
    <Button v-if="mine?.at === null && gate.ready" variant="primary" data-action="signGate" @click="signGate(gate)">{{ t('projects.gate.sign', { gate: gate.name }) }}</Button>
    <p v-else class="says">{{ says }}</p>
  </PaneFoot>
</template>

<style scoped>
.gate { display: grid; gap: var(--ui-space-6); font-size: var(--ui-text-sm); }
.day { max-width: 14rem; font-size: var(--ui-text-md); font-weight: var(--ui-weight-medium); }
h3 { min-height: var(--ui-control-h-sm); font-size: var(--ui-text-sm); }
ul { display: grid; gap: var(--ui-space-2); margin: 0; padding: 0; list-style: none; }
li { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-3); }
li > time, li > span:last-child, .says { color: var(--ui-muted); }
.says { font-size: var(--ui-text-sm); }
</style>
