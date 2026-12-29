<script setup lang="ts">
// One production order for whoever stands at the machine: what do I make, how many are left, and one
// large button to report them. The step that runs is open; any other can be looked at beside it.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import Badge from '../../../../../ui/Badge/Badge.vue'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Card from '../../../../../ui/Card/Card.vue'
import DescriptionList from '../../../../../ui/DescriptionList/DescriptionList.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import { formatNumber } from '../../../../../ui/format'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Page from '../../../../../ui/Page/Page.vue'
import type { PageAction } from '../../../../../ui/PageHeader/PageActions.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import RecordNav from '../../../../../ui/blocks/RecordNav/RecordNav.vue'
import { errorText } from '../../../../../ui/submit'
import { backTo } from '../../../../../ui/way'
import { makingMarks } from '../marks'
import RecordHistory from '../RecordHistory.vue'
import { useOutbox } from '../outbox'
import { recordRoute } from '../records'
import { useWords } from '../words'
import { live } from '../world'
import AtWork from './AtWork.vue'
import FrameDrawing from './FrameDrawing.vue'
import MoveDialog from './MoveDialog.vue'
import { withCounted } from './pieces'
import StepAhead from './StepAhead.vue'
import StepList from './StepList.vue'
import StepParts from './StepParts.vue'
import Unsent from './Unsent.vue'
import { useMaking } from './useMaking'

const props = defineProps<{ id: string }>()
const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const words = useWords()
const act = useMaking()

const read = useLive(live.making, () => ({ id: props.id }))
const outbox = useOutbox()
/**
 * Undefined while it loads, null when there is no such order. What was counted here and has not arrived yet
 * counts already, in every part of the page: the step, the list of steps, what is left to cut and what is left in the racks.
 */
const making = computed(() => {
  const { value } = read.data
  if (!value) return value
  if (value.row.id !== props.id) return undefined
  const waiting = outbox.of('reportPieces', props.id).filter((each) => each.refused === undefined)
  return { ...value, steps: value.steps.map((step) => withCounted(step, waiting.filter((each) => each.body.op === step.op).map((each) => each.body))) }
})
const row = computed(() => making.value?.row)
/** What is made is its name: "MO-2207, 8 Lift bench 1500 × 750", the size on one line. */
const title = computed(() => (row.value === undefined ? props.id : `${props.id}, ${t('erp.production.makes', { quantity: row.value.quantity, name: row.value.name.replaceAll(' × ', '\u00a0×\u00a0') })}`))
const mark = computed(() => row.value && makingMarks[row.value.state])
/** Where it stands. Which step waits is said with it: the one before that can go on. */
const state = computed(() => {
  const waits = row.value?.state === 'waits' ? row.value.steps.find((each) => each.waitsFor.length > 0) : undefined
  return waits === undefined ? mark.value && t(mark.value.word) : words.value.say('erp.production.at.stepWaits', { op: waits.op })
})

// ---- which step is looked at ----
const chosen = computed({
  get: (): string | null => {
    const asked = route.query['step']
    return making.value?.steps.find((step) => step.op === asked)?.op ?? row.value?.op ?? null
  },
  // The step it stands at is the plain address: when it is done, the page goes on with the next one.
  set: (op) => void router.replace({ query: op === null || op === row.value?.op ? {} : { step: op } }),
})
const step = computed(() => making.value?.steps.find((each) => each.op === chosen.value))
const work = useTemplateRef('work')
const place = useTemplateRef<HTMLElement>('place')
/** On a phone the step stands above the list it was chosen from. */
function bringUp(): void {
  if (place.value && place.value.getBoundingClientRect().top < 0) place.value.scrollIntoView({ block: 'start' })
}
// The last piece of a step was reported: its form is gone, the next step stands in its place, also for
// whoever came by an address that names the step.
watch(() => row.value?.op, async (now, before) => {
  if (before === undefined || now === before) return
  const wasHere = place.value?.contains(document.activeElement)
  if (route.query['step'] === before) await router.replace({ query: {} })
  if (!wasHere) return
  await nextTick()
  work.value?.focus()
})

const facts = computed(() => {
  const { order = null, customerName = null, promised = null, ships = '', daysLate = 0 } = row.value ?? {}
  const kept = promised === null ? [] : [ships === promised ? t('erp.asPromised') : words.value.say('erp.production.look.promised', { day: promised })]
  return [
    { label: t('erp.production.at.facts.customer'), value: row.value && (order === null ? t('erp.production.columns.stock') : t('erp.production.at.forOrder', { order, customer: customerName })), ...(order === null ? {} : { to: recordRoute(order) }) },
    { label: t('erp.production.at.facts.ships'), value: ships === '' ? undefined : [words.value.weekday(ships), ...(daysLate > 0 ? [t('erp.daysLate', { n: daysLate }, daysLate)] : kept)].join(', '), ...(daysLate > 0 ? { tone: 'danger' as const } : {}) },
  ]
})
const drawing = ref(false)
const actions = computed((): PageAction[] => {
  if (making.value === undefined || making.value === null) return []
  return [
    { label: t('erp.production.at.drawing', { drawing: making.value.frame.drawing }), icon: 'file-text', run: () => { drawing.value = true } },
    // Beside the step that is looked at it means that one, too.
    ...act.menu.value(making.value.row, step.value === undefined || step.value.op === making.value.row.op ? undefined : step.value.op, making.value.releasable).map((item) => ({ ...item, folded: true })),
  ]
})
const sizes = computed(() => {
  const frame = making.value?.frame
  if (!frame) return []
  const mm = (n: number): string => t('erp.production.at.mm', { n: formatNumber(n, locale.value) })
  return frame.cuts.map((cut) => ({ key: cut.name, label: t(`erp.production.at.cut.${cut.name}`), value: `${cut.pieces} × ${mm(cut.length)}` }))
})
const failed = computed(() => read.error.value !== undefined)
</script>

<template>
  <Page width="page" data-page="production.detail">
    <PageHeader :title="title" :back="backTo('production', '/production', id)" :back-label="t('erp.production.at.back')" :facts="making === null || failed && !making ? [] : facts" :actions="actions" :loading="making === undefined && !failed">
      <template #nav><RecordNav of="production" :id="id" :target="live.production" :to="(other: string) => ({ name: 'production.detail', params: { id: other } })" /></template>
      <template v-if="mark" #status><Badge :variant="mark.tone"><template #icon><Icon :name="mark.icon" size="sm" /></template>{{ state }}</Badge></template>
    </PageHeader>
    <Banner :open="failed && !!making" variant="danger">{{ t('erp.production.failed') }}<template #action><Button size="sm" @click="read.retry">{{ t('ui.retry') }}</Button></template></Banner>

    <EmptyState v-if="making === null" kind="not-found" :title="t('erp.production.look.gone', { order: id })" :description="t('erp.production.at.goneText')"><template #action><Button :to="{ name: 'production.board', query: { view: 'list' } }">{{ t('erp.production.at.all') }}</Button></template></EmptyState>
    <EmptyState v-else-if="failed && !making" kind="failed" :title="t('erp.production.at.notRead', { order: id })" :description="errorText(read.error.value, t)"><template #action><Button @click="read.retry">{{ t('ui.retry') }}</Button></template></EmptyState>
    <div v-else class="order">
      <div class="side">
        <StepList v-model="chosen" class="steps" :making="making" @open="bringUp" />
        <Card v-if="making" :title="t('erp.history.title')" class="past"><RecordHistory :id="id" /></Card>
      </div>
      <div class="main">
        <div ref="place" class="work">
          <Card v-if="!making"><Skeleton shape="figure" /><Skeleton shape="rect" height="var(--ui-space-16)" /></Card>
          <Card v-else-if="!step">
            <EmptyState kind="all-clear" :title="t('erp.production.at.finished', { quantity: making.row.quantity, name: making.row.name })" :description="making.saleReady === null ? t('erp.production.at.finishedStock') : t(making.saleReady ? 'erp.production.at.finishedFor' : 'erp.production.at.finishedWaits', { order: making.row.order })">
              <template v-if="making.row.order" #action><Button :to="recordRoute(making.row.order)">{{ t('erp.production.at.toOrder', { order: making.row.order }) }}</Button></template>
            </EmptyState>
            <Unsent :order="id" />
          </Card>
          <AtWork v-else-if="step.op === making.row.op" ref="work" :key="`${id} ${step.op}`" :making="making" :step="step" />
          <StepAhead v-else :making="making" :step="step" @now="chosen = making.row.op" @move="act.asked.value = { order: making.row, op: step.op }" />
        </div>
        <StepParts v-if="making && step" class="parts" :making="making" :step="step" />
      </div>
    </div>

    <Dialog v-if="making" v-model="drawing" size="lg" :title="t('erp.production.at.drawing', { drawing: making.frame.drawing })" :description="t('erp.production.at.revision', { revision: making.frame.revision })">
      <div class="drawing"><FrameDrawing :frame="making.frame" :name="making.row.name" /><DescriptionList :items="[{ key: 'frame', label: t('erp.production.at.frame'), value: t('erp.production.at.tube') }, ...sizes]" /></div>
    </Dialog>
    <MoveDialog v-model="act.asked.value" :move="act.move" />
  </Page>
</template>

<style scoped>
.order { display: grid; grid-template-columns: minmax(18rem, 2fr) minmax(0, 5fr); gap: var(--ui-space-6); align-items: start; }
.side, .main { display: grid; gap: var(--ui-space-6); min-width: 0; }
.work { min-width: 0; scroll-margin-block-start: var(--ui-space-16); }
.drawing { display: grid; gap: var(--ui-space-6); }
/* On a phone and an upright tablet: the step first, then the others, then what to fetch. */
@media (max-width: 56rem) {
  /* The keys go the way the eyes do, in the browsers that can. */
  .order { display: flex; flex-direction: column; align-items: stretch; reading-flow: flex-visual; }
  .side, .main { display: contents; }
  .work { order: 1; }
  .steps { order: 2; }
  .parts { order: 3; }
  .past { order: 4; }
}
</style>
