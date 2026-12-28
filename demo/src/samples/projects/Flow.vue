<script setup lang="ts">
// Flow: how long issues take, said in one sentence and proved by the bars, which open ones already
// take longer, and how much is finished per cycle. A bar shows its issues in the list below; the bar,
// the team and the open issue stand in the address.
import { computed, useTemplateRef, type ComponentPublicInstance } from 'vue'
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
import { useWords } from './words'
import { live } from './world'

const { t, locale } = useI18n()
const words = useWords()
const { explain } = useCommands()
const { query, write } = useAddress()

/** With less an issue is a page of its own. */
const whole = useTemplateRef<ComponentPublicInstance>('whole')
const wide = useRoom(computed(() => whole.value?.$el ?? null), 40)
const { to: toIssue, shows } = provideOpening(() => !wide.value)

const team = useTab('team', ['all', ...teams])
const { data: flow, loading, error, retry } = useLive(live.flow, () => ({ team: team.value === 'all' ? undefined : team.value }))
/** All teams: the numbers on the tabs, and the cycles. */
const all = useLive(live.flow, () => ({}))
const counts = useLive(live.issueCounts)
const finished = computed(() => all.data.value?.spread.flatMap((each) => each.finished))

const bins = computed(() => (flow.value?.spread ?? []).map(({ days, finished }) => ({ key: String(days), to: days, label: words.days(days), short: String(days), count: finished.length })))
const marks = computed(() => {
  const { half, most } = flow.value ?? {}
  return half == null || most == null ? [] : [{ value: half, label: t('projects.flow.half', { days: words.ofDays(half) }) }, { value: most, label: t('projects.flow.most', { days: words.ofDays(most) }) }]
})
const running = computed(() => (flow.value?.spread ?? []).flatMap(({ days, running }) => running.map(({ id }) => ({ key: id, label: id, value: days, to: toIssue(id) }))))
shows({ ids: () => running.value.map(({ key }) => key), beside: true })
/** The chosen bar, as long as this team has it. */
const chosen = computed({
  get: () => bins.value.find(({ key }) => key === textIn(query.value, 'days'))?.key ?? null,
  set: (key: string | null) => write({ days: key ?? undefined }),
})

const nothing = computed(() => flow.value !== undefined && flow.value.finished === 0)
const issues = (n: number): string => t('projects.issues', { n }, n)
const title = computed(() => {
  if (flow.value === undefined) return t('projects.nav.flow')
  const { finished, half, most } = flow.value
  if (half === null || most === null) return t('projects.flow.few', { issues: issues(finished) }, finished)
  return t('projects.flow.title', { half: words.ofDays(half), most: formatNumber(most, locale.value) })
})
const subtitle = computed(() => (flow.value?.since ? t('projects.flow.since', { issues: issues(flow.value.finished), day: words.day(flow.value.since) }) : undefined))
const note = computed(() => (flow.value && flow.value.half === null ? t('projects.flow.tooFew', { n: flow.value.finished, enough }) : undefined))
const tabs = computed(() => (['all', ...teams] as const).map((value) => ({ value, label: value === 'all' ? t('projects.flow.allTeams') : t(`projects.teams.${value}`), count: value === 'all' ? finished.value?.length : finished.value?.filter((issue) => issue.team === value).length })))
</script>

<template>
  <Page :width="wide ? 'fill' : 'full'" data-page="flow">
    <EmptyState v-if="nothing && all.data.value?.finished === 0" page kind="first-use" :title="t('projects.flow.none')" :description="t('projects.flow.noneText', { n: enough })">
      <template v-if="counts.data.value?.cycles.current" #action><Button variant="primary" :to="to('cycle')!">{{ t('projects.cycle.running', { number: counts.data.value.cycles.current }) }}</Button></template>
    </EmptyState>
    <template v-else>
      <PageHeader :title="title" :subtitle="subtitle" :loading="!flow && !error">
        <template #tabs><Tabs v-model="team" :items="tabs" :label="t('projects.flow.teams')" /></template>
      </PageHeader>
      <Banner v-if="error && !flow" variant="danger">{{ explain(error) }}<template #action><Button size="sm" data-action="retry" @click="retry()">{{ t('ui.retry') }}</Button></template></Banner>
      <IssuePane v-else ref="whole">
        <template #list>
          <div class="flow">
            <div class="figures" data-panes>
              <Card>
                <Distribution v-model="chosen" :label="t('projects.flow.label')" :axis="t('projects.flow.axis')" :counted="t('projects.flow.counted')" :open-label="t('projects.flow.open')" :bins="bins" :marks="marks" :open="running" :note="note" height="clamp(8rem, 22dvh, 12rem)" :loading="loading" :error="error ? explain(error) : undefined" @retry="retry()" />
              </Card>
              <FlowIssues v-model:days="chosen" :flow="flow" :team="team" />
              <PerCycle class="cycles" :flow="all.data.value" />
            </div>
          </div>
        </template>
      </IssuePane>
    </template>
  </Page>
</template>

<style scoped>
/* The page stands: the figures scroll beside the issue that is open, whose answers stay in sight. */
.flow {
  container: flow / inline-size;
  height: 100%;
  overflow-y: auto;
  /* Where a card is no box, the ground of a row reaches past its text. */
  --ui-list-out: calc(var(--ui-table-bleed) * (1 - var(--ui-card-box)));
  margin-inline: calc(-1 * var(--ui-list-out));
  padding-inline: var(--ui-list-out);
}
.figures { display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; gap: var(--ui-grid-gap); max-width: 100rem; }
/* As wide as an issue beside the list: when one opens it takes the place of the cycles, and the bars stay where they are. */
@container flow (min-width: 56rem) {
  .figures { grid-template-columns: minmax(0, 1fr) calc(clamp(20rem, 34%, 26rem) + var(--ui-space-6) - var(--ui-grid-gap)); }
  /* The line of the tabs is the rule of both columns. */
  .cycles { grid-area: 1 / 2 / span 2; --ui-card-rule: transparent; --ui-card-lead: 0px; }
}
</style>
