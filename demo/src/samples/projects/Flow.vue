<script setup lang="ts">
// Flow: how long issues take, said in one sentence and proved by the bars, which open ones already
// take longer, and how much is finished per cycle. A bar shows its issues in the list below; the bar,
// the team and the open issue stand in the address.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Banner from '../../../../ui/Banner/Banner.vue'
import Button from '../../../../ui/Button/Button.vue'
import Card from '../../../../ui/Card/Card.vue'
import Distribution from '../../../../ui/Distribution/Distribution.vue'
import EmptyState from '../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../ui/Page/Page.vue'
import PageHeader from '../../../../ui/PageHeader/PageHeader.vue'
import Tabs from '../../../../ui/Tabs/Tabs.vue'
import { useTab } from '../../../../ui/Tabs/tabs'
import { textIn, useAddress } from '../../../../ui/address'
import { formatNumber } from '../../../../ui/format'
import { to } from './areas'
import { useCommands } from './commands'
import FlowIssues from './flow/FlowIssues.vue'
import PerCycle from './flow/PerCycle.vue'
import IssuePane from './issue/IssuePane.vue'
import { provideOpening } from './issue/opening'
import { teams } from './model'
import { useRoom } from './room'
import { enough } from './rules/pace'
import { useSettled } from './settled'
import { useWords } from './words'
import { live } from './world'

const { t, locale } = useI18n()
const words = useWords()
const { explain } = useCommands()
const { query, write } = useAddress()

const body = useTemplateRef<HTMLElement>('body')
/** With less an issue is a page of its own. */
const wide = useRoom(body, 40)
/** With less the bars lie, and what is open has no room for its names: how many there are stands at each bar, and a press shows them. */
const two = useRoom(body, 56)
const { to: toIssue, shows } = provideOpening(() => !wide.value)

const team = useTab('team', ['all', ...teams])
const read = useLive(live.flow, () => ({ team: team.value === 'all' ? undefined : team.value }))
const { error, retry } = read
const flow = useSettled(read, () => team.value)
const loading = computed(() => flow.value === undefined && error.value === undefined)
/** All teams: the numbers on the tabs, and the cycles. */
const all = useLive(live.flow, () => ({}))
const counts = useLive(live.issueCounts)
const finished = computed(() => all.data.value?.spread.flatMap((each) => each.finished))

const bins = computed(() => (flow.value?.spread ?? []).map(({ days, more, finished }) => ({ key: String(days), to: more ? null : days, label: more ? t('projects.flow.more', { days: words.days(days) }) : words.days(days), short: more ? `${days}+` : String(days), count: finished.length })))
/** "51 of 56". */
const share = computed(() => ({ done: formatNumber(flow.value?.within ?? 0, locale.value), of: formatNumber(flow.value?.finished ?? 0, locale.value) }))
const marks = computed(() => {
  const { half, most } = flow.value ?? {}
  return half == null || most == null ? [] : [{ value: half, label: t('projects.flow.half', { days: words.ofDays(half) }) }, { value: most, label: t('projects.flow.most', { ...share.value, days: words.ofDays(most) }) }]
})
const running = computed(() => (flow.value?.spread ?? []).flatMap(({ days, running }) => running.map(({ id, age }) => ({ key: id, label: id, value: age ?? days, to: toIssue(id, 'running') }))))
shows({ ids: () => (two.value ? running.value.map(({ key }) => key) : []), beside: 'running', focus: (id) => [...body.value?.querySelectorAll<HTMLElement>('.spread a') ?? []].find((link) => link.textContent?.split(',')[0] === id)?.focus() })
/** The chosen bar, as long as this team has it. */
const chosen = computed({
  get: () => bins.value.find(({ key }) => key === textIn(query.value, 'days'))?.key ?? null,
  set: (key: string | null) => write({ days: key ?? undefined }),
})

/** Neither finished nor begun, in no team: there is nothing to say yet. What is under way is said also before the first one is finished. */
const nothing = computed(() => all.data.value !== undefined && all.data.value.spread.length === 0)
/** The team in the tab has none, the others do. */
const noneOfTeam = computed(() => team.value !== 'all' && flow.value !== undefined && flow.value.spread.length === 0)
const issues = (n: number): string => t('projects.issues', { n }, n)
const title = computed(() => {
  if (flow.value === undefined) return t('projects.nav.flow')
  const { finished, half, most } = flow.value
  if (noneOfTeam.value) return t('projects.flow.noneOfTeam', { team: t(`projects.teams.${team.value}`) })
  if (finished === 0) return t('projects.flow.none')
  if (half === null || most === null) return t('projects.flow.few', { issues: issues(finished) }, finished)
  return t('projects.flow.title', { ...share.value, half: words.ofDays(half), most: formatNumber(most, locale.value) })
})
const subtitle = computed(() => (flow.value?.since ? t('projects.flow.since', { issues: issues(flow.value.finished), day: words.day(flow.value.since) }) : undefined))
const note = computed(() => (flow.value && flow.value.half === null ? t('projects.flow.tooFew', { n: flow.value.finished, enough }) : undefined))
/** On a phone the numbers would push the last team out of sight. */
const tabs = computed(() => (['all', ...teams] as const).map((value) => ({ value, label: value === 'all' ? t('projects.flow.allTeams') : t(`projects.teams.${value}`), count: !wide.value ? undefined : value === 'all' ? finished.value?.length : finished.value?.filter((issue) => issue.team === value).length })))
</script>

<template>
  <Page width="full" data-page="flow">
    <EmptyState v-if="nothing" page kind="first-use" :title="t('projects.flow.none')" :description="t('projects.flow.noneText', { n: enough })">
      <template v-if="counts.data.value?.cycles.current" #action><Button variant="primary" :to="to('cycle')!">{{ t('projects.cycle.running', { number: counts.data.value.cycles.current }) }}</Button></template>
    </EmptyState>
    <template v-else>
      <PageHeader :title="title" :subtitle="subtitle" :loading="!flow && !error">
        <template #tabs><Tabs v-model="team" :items="tabs" :label="t('projects.flow.teams')" /></template>
      </PageHeader>
      <Banner v-if="error && !flow" variant="danger">{{ explain(error) }}<template #action><Button size="sm" data-action="retry" @click="retry()">{{ t('ui.retry') }}</Button></template></Banner>
      <div v-else ref="body" class="flow" data-panes :data-two="two || undefined">
        <EmptyState v-if="noneOfTeam" kind="filtered" :title="title" :description="t('projects.flow.others', { issues: issues(finished?.length ?? 0) })">
          <template #action><Button @click="team = 'all'">{{ t('projects.cycle.showAll') }}</Button></template>
        </EmptyState>
        <Card v-if="!noneOfTeam" class="spread">
          <Distribution v-model="chosen" :label="t('projects.flow.label')" :axis="t('projects.flow.axis')" :counted="t('projects.flow.counted')" :open-label="t('projects.flow.open')" :open-as="two ? 'names' : 'count'" :bins="bins" :marks="marks" :open="running" :note="note" height="clamp(8rem, 21dvh, 16rem)" :loading="loading" :error="error ? explain(error) : undefined" @retry="retry()" />
        </Card>
        <FlowIssues v-if="!noneOfTeam" v-model:days="chosen" :flow="flow" :team="team" />
        <PerCycle class="cycles" :flow="all.data.value" :error="all.error.value ? explain(all.error.value) : undefined" @retry="all.retry()" />
      </div>
      <IssuePane />
    </template>
  </Page>
</template>

<style scoped>
/* The bars have the whole width: they stand, and how long things take is seen as one shape. What follows from them is below. */
.flow { display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; gap: var(--ui-grid-gap); /* Where a card is no box, the ground of a row reaches past its text. */ --ui-list-out: calc(var(--ui-table-bleed) * (1 - var(--ui-card-box))); }
/* Under the line of the tabs, which is its rule. */
.spread { --ui-card-rule: transparent; --ui-card-lead: 0px; }
.flow[data-two] { grid-template-columns: repeat(2, minmax(0, 1fr)); /* Two columns leave no margin for titles. */ --ui-card-title: above; }
.flow[data-two] > .spread { grid-column: 1 / -1; }
</style>
