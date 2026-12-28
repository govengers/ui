<script setup lang="ts">
// Every January: what may go, what has to stay, and the proof that it was done properly. The list is
// read through page by page beside it; what is left over is destroyed together, and leaves a record.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useLive } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import type { MenuItem } from '../../../../../ui/Menu/Menu.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import type { TableKey } from '../../../../../ui/Table/Table.vue'
import Tabs from '../../../../../ui/Tabs/Tabs.vue'
import DetailDrawer from '../../../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { errorText } from '../../../../../ui/submit'
import { documentAt } from '../document/address'
import OtherDocument from '../parts/OtherDocument.vue'
import { useWords } from '../words'
import { live, type RetentionData, type ShownDocument } from '../world'
import DecideList from './DecideList.vue'
import Destruction from './Destruction.vue'
import DestroyDialog from './DestroyDialog.vue'
import HeldList from './HeldList.vue'
import KeepDialog from './KeepDialog.vue'
import KeptRecord from './KeptRecord.vue'
import RecordList from './RecordList.vue'
import RulesTable from './RulesTable.vue'
import type { Act } from './useKeeping'

const { t } = useI18n()
const route = useRoute()
const words = useWords()

const read = useLive(live.retention)
const destruction = useLive(live.destruction)
const nothing: RetentionData = { groups: [], due: 0, held: 0, next: null, periodEnded: null, decide: [], onHold: [], records: [] }
const data = computed(() => read.data.value ?? nothing)
const error = computed(() => (read.error.value ? errorText(read.error.value, t) : undefined))
const running = computed(() => destruction.data.value?.running != null)

const kinds = ['decide', 'hold', 'rules', 'records'] as const
const kind = computed(() => kinds.find((each) => each === route.query['tab']) ?? 'decide')
const counts = computed(() => ({ decide: data.value.decide.length, hold: data.value.onHold.length, records: data.value.records.length }))
const tabs = computed(() => kinds.map((value) => ({ value, label: t(`documents.retention.tabs.${value}`), to: { query: value === 'decide' ? {} : { tab: value } }, ...(value === 'rules' || read.data.value === undefined ? {} : { count: counts.value[value] }) })))
const subtitle = computed(() => {
  const { due, held, periodEnded } = data.value
  if (periodEnded === null || running.value || counts.value.decide === 0) return undefined
  return [t('documents.retention.over', { n: due, day: words.value.day(periodEnded) }, due), held > 0 ? t('documents.retention.stay', { n: held }, held) : ''].join(' ')
})
const next = computed(() => data.value.next)

// ---- one beside the list ----
const open = ref<TableKey | null>(null)
const rows = computed((): readonly ShownDocument[] => ({ decide: data.value.decide, hold: data.value.onHold, records: data.value.records, rules: [] })[kind.value])
const ids = computed(() => rows.value.map(({ id }) => id))
const item = computed(() => rows.value.find(({ id }) => id === open.value))
watch(kind, () => { open.value = null })
const reading = ref(false)
const page = ref<ShownDocument>()
function show(document: ShownDocument): void {
  page.value = document
  reading.value = true
}

// ---- what is decided ----
const selected = ref<TableKey[]>([])
const keeping = ref(false)
const act = ref<Act>('hold')
const about = ref<readonly ShownDocument[]>([])
function keep(what: Act, documents: readonly ShownDocument[]): void {
  act.value = what
  about.value = documents
  keeping.value = true
}
/** What was decided leaves the list; the next one stands beside it, so that one reads on. */
function kept(): void {
  const gone = about.value.map(({ id }) => id)
  if (open.value !== null && gone.includes(String(open.value))) {
    const at = ids.value.indexOf(String(open.value))
    const left = (list: readonly string[]): string | undefined => list.find((id) => !gone.includes(id))
    open.value = left(ids.value.slice(at + 1)) ?? left(ids.value.slice(0, Math.max(at, 0)).reverse()) ?? null
  }
  selected.value = selected.value.filter((id) => !gone.includes(String(id)))
}
const destroying = ref(false)
const doomed = ref<readonly ShownDocument[]>([])
function destroy(documents: readonly ShownDocument[]): void {
  doomed.value = documents
  destroying.value = true
}
function started(): void {
  open.value = null
  selected.value = []
}

const menuOf = (document: ShownDocument): MenuItem[] => [
  { label: t('documents.retention.keepLonger'), icon: 'calendar', action: 'extendRetention', run: () => keep('longer', [document]) },
  { label: t('documents.retention.placeHold'), icon: 'lock', action: 'placeHold', run: () => keep('hold', [document]) },
]
const deciding = computed(() => open.value !== null && item.value !== undefined && kind.value === 'decide')
useShortcuts(() => t('documents.retention.title'), () => [
  { keys: 'l', label: t('documents.retention.keys.longer'), run: () => keep('longer', [item.value!]), when: deciding.value },
  { keys: 'h', label: t('documents.retention.keys.hold'), run: () => keep('hold', [item.value!]), when: deciding.value },
])
</script>

<template>
  <Page data-page="retention">
    <PageHeader :title="t('documents.retention.title')" :subtitle="subtitle">
      <template v-if="read.loading.value" #subtitle><Skeleton width="min(30rem, 100%)" /></template>
      <template #tabs><Tabs :items="tabs" :model-value="kind" :label="t('documents.retention.title')" /></template>
    </PageHeader>

    <RulesTable v-if="kind === 'rules'" :data="data" :loading="read.loading.value" :error="error" @retry="read.retry" />
    <div v-else class="view">
      <Destruction v-if="kind === 'decide' && destruction.data.value && (running || destruction.data.value.last)" :data="destruction.data.value" @read="show" />
      <EmptyState v-if="kind === 'decide' && read.data.value && !running && data.decide.length === 0" kind="all-clear" :title="next ? t('documents.retention.nothing', { day: words.day(next.day) }) : t('documents.retention.nothingAtAll')" :description="next ? t('documents.retention.nothingText', { n: next.count }, next.count) : undefined" />
      <DetailDrawer v-else-if="!(kind === 'decide' && running)" v-model="open" :ids="ids" :item="item" :target="live['documents.item']" :title="(row) => row.title" :to="(id) => documentAt(String(id))" :gone="t('documents.retention.gone')" sync-query>
        <template #list>
          <DecideList v-if="kind === 'decide'" v-model:open="open" v-model:selected="selected" :data="data" :loading="read.loading.value" :error="error" :menu-of="menuOf" @keep="keep" @destroy="destroy" @retry="read.retry" />
          <HeldList v-else-if="kind === 'hold'" v-model:open="open" :data="data" :loading="read.loading.value" :error="error" @release="keep('release', [$event])" @retry="read.retry" />
          <RecordList v-else v-model:open="open" :data="data" :loading="read.loading.value" :error="error" @retry="read.retry" />
        </template>
        <template #default="{ item: document }"><KeptRecord :document="document" @read="show(document)" /></template>
        <template #actions="{ item: document }">
          <template v-if="document.hold"><Button data-action="releaseHold" @click="keep('release', [document])">{{ t('documents.retention.release') }}</Button></template>
          <template v-else-if="document.due">
            <Button data-action="extendRetention" @click="keep('longer', [document])">{{ t('documents.retention.keepLonger') }}</Button>
            <Button data-action="placeHold" @click="keep('hold', [document])">{{ t('documents.retention.placeHold') }}</Button>
          </template>
        </template>
      </DetailDrawer>
    </div>

    <KeepDialog v-if="about.length > 0" v-model="keeping" :act="act" :documents="about" @done="kept" />
    <DestroyDialog v-model="destroying" :documents="doomed" @started="started" />
    <OtherDocument v-if="page" :id="page.id" :key="page.id" v-model="reading" :title="page.title" />
  </Page>
</template>

<style scoped>
.view { display: grid; gap: var(--ui-space-6); }
.view > * { min-inline-size: 0; }
</style>
