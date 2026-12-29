<script setup lang="ts">
// The Fleet: every agent on one line, what it did, does and will do by itself. What is pressed opens beside it.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import { dateOf } from '../../../../../ui/dates'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import SegmentedControl from '../../../../../ui/SegmentedControl/SegmentedControl.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { formatDateTime } from '../../../../../ui/format'
import { useWide } from '../parts/media'
import { useWords } from '../parts/words'
import { lanesOf } from '../rules/fleet'
import { day as oneDay, startOfDay } from '../rules/time'
import { useReading, useStore } from '../store'
import FleetLanes from './FleetLanes.vue'
import FleetList from './FleetList.vue'
import FleetRules from './FleetRules.vue'
import FleetSide from './FleetSide.vue'
import PauseDialog from './PauseDialog.vue'
import { useFacts } from './facts'
import { firstDay, useFleet, views } from './useFleet'

const { t, locale } = useI18n()
const { state, late } = useStore()
const { date, dates } = useWords()
const { loading, failed, retry } = useReading()
const wide = useWide('48rem')
const fleet = useFleet()
const { view, day, item, rule, range, isNow, hasBefore, step, goToday, now } = fleet

const lanes = computed(() => lanesOf(state.value, range.value.from, range.value.to, now.value.getTime(), late.value))
const facts = useFacts(fleet, loading, wide)
/** While it rests the shell says so on every page, with the way back. */
const paused = computed(() => state.value.fleet[0]!.paused)
const pausing = ref(false)

/** The lanes name the day themselves: over them the days around today are said as one says them. */
const heading = computed(() => {
  const { from, to } = range.value
  if (view.value === 'week') return dates(from, to - oneDay / 2)
  const away = Math.round((from - startOfDay(now.value.getTime())) / oneDay)
  if (!wide.value || Math.abs(away) > 1) return formatDateTime(dateOf(day.value), locale.value, { weekday: 'long', day: 'numeric', month: 'long' })
  const said = new Intl.RelativeTimeFormat(locale.value, { numeric: 'auto' }).format(away, 'day')
  return said.charAt(0).toLocaleUpperCase(locale.value) + said.slice(1)
})
const week = computed(() => view.value === 'week')
const before = computed(() => (hasBefore.value ? t(week.value ? 'agents.fleet.previousWeek' : 'agents.fleet.previousDay') : t('agents.fleet.nothingBefore', { date: date(dateOf(firstDay).getTime()) })))
const after = computed(() => t(week.value ? 'agents.fleet.nextWeek' : 'agents.fleet.nextDay'))
/** On a phone one thing at a time: the day, then what was pressed. */
const pane = computed<'main' | 'side'>({ get: () => (item.value === undefined ? 'main' : 'side'), set: (next) => { if (next === 'main') item.value = undefined } })

useShortcuts(() => t('agents.nav.fleet'), () => view.value === 'rules' ? [] : [
  { keys: 'p', label: t('agents.fleet.keys.previous'), run: () => step(-1), repeat: true },
  { keys: 'n', label: t('agents.fleet.keys.next'), run: () => step(1), repeat: true },
  { keys: 't', label: t('agents.fleet.keys.today'), run: goToday },
  ...(item.value === undefined ? [] : [{ keys: 'escape' as const, label: t('agents.fleet.keys.close'), run: () => { item.value = undefined } }]),
])
</script>

<template>
  <Page width="fill" class="fleet" data-page="fleet.day">
    <PageHeader
      :title="t('agents.fleet.title')" :facts="state.agents.length > 0 && !failed ? facts : []" :loading="loading ? 'facts' : false"
      :actions="state.agents.length === 0 || paused !== null ? [] : [{ label: t('agents.fleet.pause'), icon: 'pause', run: () => { pausing = true } }]"
    />
    <EmptyState v-if="state.agents.length === 0" class="none" kind="first-use" :title="t('agents.fleet.empty.title')" :description="t('agents.fleet.empty.text')" />
    <Panes v-else v-model="pane" class="panes" :main="{ label: t('agents.fleet.title'), min: 30 }" :side="{ label: t(item?.startsWith('S-') ? 'agents.fleet.planned.side' : 'agents.fleet.run.side'), size: 24, min: 20, max: 34, closes: true, of: item }" covers="opened" remember="agents.fleet" @close="item = undefined">
      <template #main>
        <div class="bar">
          <div v-if="view !== 'rules'" class="when">
            <Button variant="ghost" size="sm" :label="before" :disabled="!hasBefore" v-bind="hasBefore ? {} : { reason: before }" keys="p" @click="step(-1)"><template #icon><Icon name="chevron-left" /></template></Button>
            <Button variant="ghost" size="sm" :label="after" keys="n" @click="step(1)"><template #icon><Icon name="chevron-right" /></template></Button>
            <h2 aria-live="polite">{{ heading }}</h2>
            <Button v-if="!isNow" size="sm" @click="goToday">{{ t('agents.fleet.today') }}</Button>
          </div>
          <h2 v-else>{{ t('agents.fleet.rules.title') }}</h2>
          <SegmentedControl v-model="view" size="sm" name="view" :label="t('agents.fleet.view.label')" :options="views.map((value) => ({ value, label: t(`agents.fleet.view.${value}`) }))" />
        </div>
        <FleetRules v-if="view === 'rules'" v-model:rule="rule" :loading="loading" :error="failed" @retry="retry" />
        <EmptyState v-else-if="failed" kind="failed" :title="t('agents.fleet.failed')"><template #action><Button @click="retry">{{ t('ui.retry') }}</Button></template></EmptyState>
        <FleetLanes v-else-if="wide" :lanes="lanes" :fleet="fleet" :loading="loading" />
        <FleetList v-else :lanes="lanes" :fleet="fleet" :loading="loading" />
        <PauseDialog v-model="pausing" />
      </template>
      <template v-if="item !== undefined && !loading && !failed" #side><FleetSide :id="item" :fleet="fleet" /></template>
    </Panes>
  </Page>
</template>

<style scoped>
.bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-3) var(--ui-space-6); margin-block-end: var(--ui-space-4); }
.when { display: flex; align-items: center; gap: var(--ui-space-1); min-inline-size: 0; }
h2 { margin: 0; font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); font-variant-numeric: tabular-nums; }
.when h2 { margin-inline: var(--ui-space-2) var(--ui-space-3); }
@media (max-width: 47.99rem) { .bar { flex-direction: column-reverse; align-items: stretch; } }
</style>
