<script setup lang="ts">
// Profit and loss, and every account with what moved on it: two ways to ask the same months, so the
// one that was chosen goes along from tab to tab.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import ColumnsPicker from '../../../../../ui/blocks/ColumnsPicker/ColumnsPicker.vue'
import type { ColumnChoice } from '../../../../../ui/blocks/ColumnsPicker/columns'
import { labelOf } from '../../../../../ui/blocks/PeriodPicker/period'
import PeriodPicker from '../../../../../ui/blocks/PeriodPicker/PeriodPicker.vue'
import { useMedia } from '../../../../../ui/media'
import { useShortcuts } from '../../../../../ui/shortcuts'
import Tabs from '../../../../../ui/Tabs/Tabs.vue'
import { firstMonth, runningMonth, useBookPeriod, usePeriodMarks, workingMonth } from '../parts/period'
import ReadFailed from '../parts/ReadFailed.vue'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { reading } from '../state/start'
import AccountsView from './reports/AccountsView.vue'
import ResultView from './reports/ResultView.vue'

const { t, locale } = useI18n()
const route = useRoute()
const { date, monthYear } = useWords()
const marks = usePeriodMarks()

const tab = computed(() => (route.name === 'reports.accounts' ? 'reports.accounts' : 'reports'))
const kinds = computed(() => (tab.value === 'reports' ? ['month'] as const : ['month', 'quarter', 'year'] as const))
const { period, known, go } = useBookPeriod(() => kinds.value)
const tabs = computed(() => (['reports', 'reports.accounts'] as const).map((value) => ({
  // As it was asked for: the quarter that was chosen for the accounts is still there after a look at one of its months.
  value, label: t(`accounting.title.${value === 'reports' ? 'reports' : 'accounts'}`), to: linkTo(value, {}, typeof route.query['period'] === 'string' ? { period: route.query['period'] } : {}),
})))

const picker = useTemplateRef('picker')
const view = useTemplateRef<{ save: () => void; /** There is nothing to take along. */ nothing: boolean; choice?: ColumnChoice; absent?: readonly string[] }>('view')
/** On a phone the table has one column of figures. */
const wide = useMedia('(min-width: 40rem)')
useShortcuts(() => t('accounting.reports.title'), () => [
  // Not with Alt: on Windows and Linux that is Back and Forward of the browser.
  { keys: 'shift+arrowleft', label: t('accounting.reports.keys.previous'), run: () => picker.value?.step(-1) },
  { keys: 'shift+arrowright', label: t('accounting.reports.keys.next'), run: () => picker.value?.step(1) },
])
</script>

<template>
  <Page :data-page="tab === 'reports' ? 'reports.result' : 'reports.accounts'" :data-title="`${t(tab === 'reports' ? 'accounting.title.reports' : 'accounting.title.accounts')}, ${labelOf(period, t, locale)}`">
    <PageHeader :title="t('accounting.reports.title')" :actions="known ? [{ label: t('accounting.reports.export'), icon: 'download', disabled: reading === 'loading' || view?.nothing, run: () => view?.save() }] : []">
      <template #actions>
        <PeriodPicker ref="picker" :model-value="period" :kinds="kinds" :marks="marks" :min="firstMonth()" :max="runningMonth()" :label="t('accounting.reports.picker')" @update:model-value="go($event)" />
        <ColumnsPicker v-if="view?.choice && wide" :choice="view.choice" :absent="view.absent" />
      </template>
      <template #tabs><Tabs :items="tabs" :model-value="tab" /></template>
    </PageHeader>
    <ReadFailed />
    <EmptyState v-if="!known" :title="t('accounting.reports.outside.title', { year: period.slice(0, 4) })" :description="period.slice(0, 7) < firstMonth() ? t('accounting.reports.outside.before', { date: date(`${firstMonth()}-01`) }) : t('accounting.reports.outside.after')">
      <template #action><Button @click="go(workingMonth())">{{ t('accounting.reports.outside.to', { month: monthYear(workingMonth()) }) }}</Button></template>
    </EmptyState>
    <ResultView v-else-if="tab === 'reports'" ref="view" :month="period" @month="go($event)" />
    <AccountsView v-else ref="view" :period="period" />
  </Page>
</template>
