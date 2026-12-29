<script setup lang="ts">
// Where the time and the money of a run went: what stands out in one sentence, every step on one axis,
// and the one that is chosen beside it with what it was asked and what came back.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { textIn, useAddress } from '../../../../../ui/address'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import { useNow } from '../../../../../ui/now'
import Panes from '../../../../../ui/Panes/Panes.vue'
import SegmentedControl from '../../../../../ui/SegmentedControl/SegmentedControl.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import Lanes from '../../../../../ui/blocks/Lanes/Lanes.vue'
import type { Run, Step } from '../model'
import { useWide } from '../parts/media'
import { useWords } from '../parts/words'
import { isPaused, isWorking } from '../rules/runs'
import { endOf, isFine, stepsOf, traceOf } from '../rules/trace'
import { useStore } from '../store'
import Finding from './Finding.vue'
import KindSide from './KindSide.vue'
import StepSide from './StepSide.vue'
import { inKind, kindOf, matching, orders, rowsOf, stepOf, textsOf, type Order } from './rows'

const props = defineProps<{ run: Run; loading: boolean }>()
const { t } = useI18n()
const { state } = useStore()
const { took, share } = useWords()
const { query, write } = useAddress()

const works = computed(() => isWorking(props.run))
const rests = computed(() => isPaused(state.value, props.run))
const now = useNow('second', works)
const steps = computed(() => stepsOf(state.value, props.run).filter((step) => step.kind !== 'message'))
/** A question may have been asked after the run had come to rest. */
const end = computed(() => Math.max(endOf(state.value, props.run, now.value.getTime()), ...steps.value.map((step) => step.at + (step.seconds ?? 0) * 1000)))
const kinds = computed(() => traceOf(steps.value, end.value))

const wide = useWide('48rem')
const order = computed<Order>({ get: () => orders.find((each) => each === textIn(query.value, 'order')) ?? 'time', set: (next) => write({ order: next === 'time' ? undefined : next }) })
const find = computed({ get: () => textIn(query.value, 'q') ?? '', set: (next) => write({ q: next || undefined }) })
const searches = computed(() => find.value.trim() !== '')
const texts = computed(() => (searches.value ? textsOf(state.value, props.run, steps.value) : undefined))
const found = computed(() => texts.value && matching(texts.value, find.value))
/** A handful is read faster than searched; whoever comes with a word gets the field with it. */
const cameWith = find.value !== ''
const many = computed(() => cameWith || steps.value.length > 12)
/** On a phone the field comes when somebody asks for it: until then the steps have its room. */
const searching = ref(false)
const field = useTemplateRef<InstanceType<typeof Input>>('field')
async function search(): Promise<void> {
  searching.value = true
  await nextTick()
  field.value?.focus()
}
/** The words go, and whoever searched stays in the field. */
function clear(): void {
  find.value = ''
  void search()
}
const marked = computed(() => (found.value === undefined ? undefined : [...found.value].flatMap((id) => [inKind(id), `one:${id}`])))

const fine = computed(() => isFine(state.value, props.run))
const rows = computed(() => rowsOf(kinds.value, order.value, end.value, works.value && !rests.value, { stopped: rests.value ? t('agents.state.paused') : props.run.progress === null ? t('agents.trace.stopped') : t('agents.trace.stoppedAt', props.run.progress), took, cost: (cents) => share(cents, fine.value), times: (n) => t('agents.trace.count', { n }), nth: (n, of) => t('agents.desk.of', { done: n, of }) }))
/** What a search found is bright among the others; on a phone, where the others fill screens, it stands alone. */
const holds = (id: string): boolean => kinds.value.find((kind) => kindOf(kind.id) === id)?.steps.some((step) => found.value!.has(step.id)) ?? found.value!.has(id)
const shown = computed(() => (wide.value || found.value === undefined ? rows.value : rows.value.filter((row) => holds(row.id))))
/** While it is read the names stand there already: the bars come into their rows, and nothing jumps. */
const drawn = computed(() => (props.loading ? shown.value.map((row) => ({ ...row, bars: [], values: {} })) : shown.value))
/** Beside an open step there is still a time line, however narrow; on a phone the piece says what it shows, until somebody asks for the other. */
const asked = ref<'lanes' | 'table'>()
const view = computed({ get: () => asked.value ?? (wide.value ? 'lanes' : undefined), set: (next) => { asked.value = next } })
/** A table has a column for the length by itself. */
const columns = computed(() => [...(view.value === 'lanes' ? [{ key: 'time', label: t('agents.trace.took') }] : []), { key: 'cost', label: t('agents.desk.run.cost') }])
/** Repeated steps begin closed: the row over them has all of their bars. */
const opened = ref<readonly string[]>([])
const folded = computed({
  get: () => kinds.value.filter((kind) => kind.steps.length > 1).map((kind) => kindOf(kind.id)).filter((id) => !opened.value.includes(id)),
  set: (next) => { opened.value = kinds.value.map((kind) => kindOf(kind.id)).filter((id) => !next.includes(id)) },
})
/** On a phone only what was found is there: it stands open when the search begins, and can be closed again. */
watch(searches, (now) => { if (!wide.value) opened.value = now ? kinds.value.map((kind) => kindOf(kind.id)) : [] }, { immediate: true })

/** `step` is one step, `all` every step of a kind; both are the same on the other side of the run. */
const chosen = computed(() => steps.value.find((step) => step.id === textIn(query.value, 'step')))
const kind = computed(() => kinds.value.find((each) => (chosen.value ? each.steps.includes(chosen.value) : each.id === textIn(query.value, 'all'))))
const isOpen = computed(() => chosen.value !== undefined || kind.value !== undefined)
/** On a phone it covers the steps, and Back leads to them. */
const how = (): 'push' | 'replace' => (!wide.value && !isOpen.value ? 'push' : 'replace')
const choose = (id: string | undefined): void => write({ step: id, all: undefined }, how())
function openRow(id: string): void { if (id.startsWith('kind:')) write({ step: undefined, all: stepOf(id) }, how()); else choose(id) }
const close = (): void => write({ step: undefined, all: undefined })
const selected = computed(() => {
  if (chosen.value === undefined) return kind.value && kindOf(kind.value.id)
  return kind.value!.steps.length > 1 && folded.value.includes(kindOf(kind.value!.id)) ? inKind(chosen.value.id) : chosen.value.id
})
const pane = computed<'main' | 'side'>({ get: () => (isOpen.value ? 'side' : 'main'), set: (next) => { if (next === 'main') close() } })

/** What the keys go through, in the order of time over all kinds; while somebody searches, what was found. */
const path = computed(() => (found.value === undefined ? steps.value : steps.value.filter(({ id }) => found.value!.has(id))))
/** The next one before or after the open step, which need not be among them itself. */
function beside(by: 1 | -1, among: readonly Step[]): Step | undefined {
  const from = chosen.value ? steps.value.indexOf(chosen.value) : by > 0 ? -1 : steps.value.length
  return by > 0 ? among.find((step) => steps.value.indexOf(step) > from) : among.filter((step) => steps.value.indexOf(step) < from).at(-1)
}
function go(by: 1 | -1): void {
  const next = beside(by, path.value)
  if (next !== undefined) choose(next.id)
}
const failed = computed(() => path.value.filter((step) => step.state === 'failed'))
/** After the last one the first comes again. */
const nextFailure = (): void => choose((beside(1, failed.value) ?? failed.value[0])?.id)
useShortcuts(() => t('agents.run.trace'), () => [
  { keys: 'j', label: t('agents.run.keys.next'), run: () => go(1), repeat: true },
  { keys: 'k', label: t('agents.run.keys.previous'), run: () => go(-1), repeat: true },
  ...(failed.value.length > 0 ? [{ keys: 'n' as const, label: t('agents.trace.nextFailure'), run: nextFailure }] : []),
  ...(isOpen.value ? [{ keys: 'escape' as const, label: t('agents.trace.close'), run: close }] : []),
])
</script>

<template>
  <Panes v-model="pane" :main="{ label: t('agents.trace.title'), min: 28 }" :side="{ label: t('agents.trace.step'), size: 21, min: 18, max: 40, closes: true, of: chosen?.id ?? kind?.id }" covers="opened" remember="agents.trace" @close="close">
    <template #main>
      <Finding :run="run" :kinds="kinds" :steps="steps" :until="end" :loading="loading" />
      <div class="bar">
        <SegmentedControl v-model="order" size="sm" name="order" :label="t('agents.trace.order')" :options="orders.map((value) => ({ value, label: t(`agents.trace.orders.${value}`) }))" />
        <Button v-if="many && !wide && !searching && find === ''" size="sm" :label="t('agents.trace.find')" @click="search"><template #icon><Icon name="search" /></template></Button>
        <Input v-else-if="many" ref="field" v-model="find" type="search" name="q" size="sm" class="find" :aria-label="t('agents.trace.find')" :placeholder="t('agents.trace.find')"><template #prefix><Icon name="search" size="sm" /></template></Input>
        <span v-if="found && found.size > 0" class="found" role="status">{{ t('agents.trace.found', { n: found.size }, found.size) }}</span>
        <Button v-if="failed.length > 0 && !loading" size="sm" variant="ghost" keys="n" @click="nextFailure">{{ t('agents.trace.failures', { n: failed.length }, failed.length) }}</Button>
      </div>
      <EmptyState v-if="found?.size === 0 && !loading" :query="find"><template #action><Button size="sm" @click="clear">{{ t('agents.trace.clear') }}</Button></template></EmptyState>
      <Lanes
        v-else v-model:folded="folded" v-model:view="view" class="steps" scale="elapsed" :label="t('agents.trace.title')" :heading="t('agents.trace.step')" :rows="drawn" :from="run.startedAt" :to="end"
        :columns="columns" :selected="selected" v-bind="marked ? { marked } : {}" :loading="loading"
        @open="(item) => choose(stepOf(item.id))" @open-row="(row) => openRow(row.id)"
      />
    </template>
    <template v-if="isOpen && !loading" #side>
      <StepSide v-if="chosen && kind" :run="run" :step="chosen" :kind="kind" :place="steps.indexOf(chosen)" :all="steps.length" :before="beside(-1, path) !== undefined" :after="beside(1, path) !== undefined" :searched="searches" :until="end" @go="go" />
      <KindSide v-else-if="kind" :run="run" :kind="kind" :until="end" @choose="choose" />
    </template>
  </Panes>
</template>

<style scoped>
.bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-3); margin-block: var(--ui-space-4) var(--ui-space-3); }
.find { flex: 0 1 16rem; min-inline-size: 9rem; }
.found { color: var(--ui-muted); font-size: var(--ui-text-sm); }
/* The names are sentences here; beside an open step the time needs the room. */
@container (min-width: 54rem) { .steps { --ui-lanes-name: 18rem; } }
</style>
