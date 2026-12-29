<script setup lang="ts">
// The frame of one run: what it is, for whom, how long, for how much, and Stop. Below it either what it
// did (RunActivity) or how long and how dearly it did it (RunTrace); going from one to the other keeps it.
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterView, useRoute, useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import { useConfirm } from '../../../../../ui/Dialog/confirm'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader, { type PageAction } from '../../../../../ui/PageHeader/PageHeader.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import SegmentedControl from '../../../../../ui/SegmentedControl/SegmentedControl.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useSteady } from '../../../../../ui/steady'
import { toast } from '../../../../../ui/Toast/toast'
import { accepted, useAct } from '../act'
import type { CommandName, InputOf } from '../commands'
import { runMarks } from '../marks'
import type { Run } from '../model'
import { useWide } from '../parts/media'
import StateMark from '../parts/StateMark.vue'
import { linkTo } from '../routes'
import { byDue, isPending } from '../rules/desk'
import { canContinue, isWorking } from '../rules/runs'
import { find } from '../rules/tables'
import { useReading, useStore } from '../store'
import { useCameFrom } from './cameFrom'
import { useRunFacts } from './facts'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { state } = useStore()
const { act, busy } = useAct()
const { loading, failed, retry } = useReading()
const wide = useWide('48rem')

const id = computed(() => String(route.params['id']))
const run = computed(() => find(state.value, 'runs', id.value))
const works = computed(() => run.value !== undefined && isWorking(run.value))
const from = useCameFrom()

type Side = 'activity' | 'trace'
const names = { activity: 'runs.detail', trace: 'runs.trace' } as const
/** Two sides of one run: Back leads to where the run was opened, not to its other side; what was searched and sorted on one is there on the way back. */
const side = computed<Side>({
  get: () => (route.name === names.trace ? 'trace' : 'activity'),
  set: (next) => void router.replace({ name: names[next], params: { id: id.value }, query: route.query }),
})

/** Taking back its beginning takes the run away: then one is back where it was begun. */
watch(run, (now, was) => {
  if (now === undefined && was?.id === id.value) void router.replace(was.continues === null ? from.value.to : linkTo('runs.detail', { id: was.continues })!)
}, { flush: 'sync' })

const facts = useRunFacts(run, { wide, loading })

/** What went wrong with the last press; the next one clears it. */
const refused = ref('')
async function press<Name extends CommandName>(command: Name, input: InputOf<Name>): Promise<void> { refused.value = (await act(command, input))?.text ?? '' }
/** The button is gone with the press; what takes it back is next to it. */
async function stop({ currentTarget }: Event): Promise<void> {
  const header = (currentTarget as HTMLElement).closest('.ui-page-header')
  await press('stopRun', { run: id.value })
  await nextTick()
  header?.querySelector<HTMLElement>('[data-action="continueRun"]')?.focus()
}
/** Continue comes to where Stop was: a second press on Stop does not press it. */
const steady = useSteady(() => run.value?.state)
const confirm = useConfirm()
async function discard({ files: { length: n } }: Run): Promise<void> {
  await confirm({ title: t('agents.run.discardTitle', { n }, n), text: t('agents.run.discardText'), action: t('agents.run.discard', { n }, n), call: 'discardChanges', danger: true, run: () => accepted(act('discardChanges', { run: id.value })) })
}
async function copy(): Promise<void> {
  // A page without the right to the clipboard throws at once.
  const copied = await Promise.resolve().then(() => navigator.clipboard.writeText(location.href)).then(() => true, () => false)
  toast({ message: t(copied ? 'agents.run.copied' : 'ui.copyFailedShort') })
}
/** The most urgent of what this run waits for; the next ones follow on the Desk. */
const decide = computed(() => {
  const first = state.value.requests.filter((request) => request.run === id.value && isPending(request)).sort(byDue)[0]
  return first && linkTo('desk', {}, { item: first.id })
})
const actions = computed<PageAction[]>(() => {
  const now = run.value
  if (now === undefined || loading.value) return []
  return [
    ...(decide.value ? [{ label: t('agents.run.decide'), primary: true, to: decide.value }] : []),
    ...(canContinue(state.value, now) ? [{ label: t('agents.desk.act.continue'), icon: 'play' as const, action: 'continueRun', primary: side.value === 'activity', loading: busy.value, run: () => void press('continueRun', { run: id.value }) }] : []),
    { label: t('agents.run.copy'), icon: 'link', folded: true, run: () => void copy() },
    ...(now.state === 'stopped' && now.files.length > 0 ? [{ label: t('agents.run.discard', { n: now.files.length }, now.files.length), icon: 'trash' as const, danger: true, run: () => void discard(now) }] : []),
  ]
})
useShortcuts(() => t('agents.run.side'), () => (run.value === undefined ? [] : [
  { keys: 't', label: t('agents.run.keys.turn'), run: () => { side.value = side.value === 'trace' ? 'activity' : 'trace' } },
  { keys: 'escape', label: t('agents.run.keys.back', { area: from.value.label }), run: () => void router.push(from.value.to) },
]))
</script>

<template>
  <Page width="fill" :data-page="names[side]" :data-title="run && side === 'trace' ? `${run.title}, ${t('agents.run.trace')}` : undefined">
    <EmptyState v-if="failed" page kind="failed" :title="t('agents.run.unread')" :description="t('agents.desk.failed.text')"><template #action><Button @click="retry">{{ t('ui.retry') }}</Button></template></EmptyState>
    <EmptyState v-else-if="run === undefined" page kind="not-found" :title="t('agents.run.missing', { id })"><template #action><Button :to="linkTo('desk')!">{{ t('agents.run.toDesk') }}</Button></template></EmptyState>
    <template v-else>
      <PageHeader :title="run.title" :back="from.to" :back-label="from.label" :actions="actions" :facts="facts" :loading="loading" v-bind="steady">
        <template v-if="!loading" #status><StateMark :mark="runMarks[run.state]" word /></template>
        <template #subtitle><Skeleton v-if="loading" width="16rem" /><span v-else class="now"><span>{{ run.line }}</span><span v-if="run.progress && works && wide" class="figures">{{ t('agents.desk.of', run.progress) }}</span><span v-if="refused" class="refused" role="alert">{{ refused }}</span></span></template>
        <template #actions>
          <SegmentedControl v-model="side" name="side" :label="t('agents.run.side')" :options="[{ value: 'activity', label: t('agents.run.activity') }, { value: 'trace', label: t('agents.run.trace') }]" />
          <!-- Here and not among the actions, which fold into a menu where there is little room: this one is always in sight. -->
          <Button v-if="works && !loading" data-action="stopRun" :loading="busy" @click="stop"><template #icon><Icon name="circle-stop" /></template>{{ t('agents.desk.act.stop') }}</Button>
        </template>
      </PageHeader>
      <RouterView v-slot="{ Component: View }"><component :is="View" :key="run.id" :run="run" :loading="loading" /></RouterView>
    </template>
  </Page>
</template>

<style scoped>
.now { display: inline-flex; flex-wrap: wrap; align-items: center; column-gap: var(--ui-space-3); }
.figures { font-variant-numeric: tabular-nums; }
.refused { flex-basis: 100%; color: var(--ui-danger); }
</style>
