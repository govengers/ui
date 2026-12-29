<script setup lang="ts">
// The step an order stands at, for whoever has gloves on: how far it is, two counters and one large
// button, all of it in sight on a phone. Before it runs the button starts it, in a pause it goes on.
// How much of its time is used stands with the steps.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Card from '../../../../../ui/Card/Card.vue'
import Field from '../../../../../ui/Field/Field.vue'
import { formatNumber } from '../../../../../ui/format'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Meter from '../../../../../ui/Meter/Meter.vue'
import NumberField from '../../../../../ui/NumberField/NumberField.vue'
import RadioGroup from '../../../../../ui/RadioGroup/RadioGroup.vue'
import SegmentedControl from '../../../../../ui/SegmentedControl/SegmentedControl.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useSubmit } from '../../../../../ui/submit'
import { useCommands } from '../commands'
import { ops } from '../data/model'
import { useOutbox } from '../outbox'
import { round } from '../rules/plan'
import { useWords } from '../words'
import type { Making, MakingStep } from '../world/hall'
import PartsMissing from './PartsMissing.vue'
import { usePieces } from './pieces'
import Unsent from './Unsent.vue'
import { useStation } from './useStation'

const props = defineProps<{ making: Making; step: MakingStep }>()
const { t, locale } = useI18n()
const words = useWords()
const send = useCommands()
const outbox = useOutbox()
const n = (value: number): string => formatNumber(value, locale.value)

const id = computed(() => props.making.row.id)
const { doneAt } = useStation(() => props.making, () => props.step)
const made = computed(() => props.step.made)
/** What can still be made: of the order, and with the parts that are there. */
const left = computed(() => Math.max(0, Math.min(props.making.row.quantity, props.step.enough) - made.value))
const open = computed(() => props.making.row.quantity - made.value)
const isFinal = computed(() => open.value === 0)
const blocked = computed(() => props.step.state === 'next' && props.step.enough <= props.step.made)

// ---- the count ----
const { pieces, sent } = usePieces(props.making.row.id, props.step.op)
// All that is left, until somebody says another number: that one stays, also when a colleague reports meanwhile.
const good = computed({
  get: () => (pieces.good === undefined ? left.value : pieces.good === null ? null : Math.min(pieces.good, left.value)),
  set: (value) => { pieces.good = value === left.value ? undefined : value },
})
const scrap = computed({ get: () => pieces.scrap, set: (value) => { pieces.scrap = value } })
const reason = computed({ get: () => pieces.reason, set: (value) => { pieces.reason = value } })
const reasons = computed(() => (['cut', 'material', 'machine'] as const).map((value) => ({ value, label: t(`erp.production.at.reasons.${value}`) })))
/** What is left once this report is in: for whoever does not report all of it. */
const openThen = computed(() => (props.step.state === 'running' && (good.value ?? 0) > 0 ? open.value - (good.value ?? 0) : 0))
/** A scrapped piece takes everything that went into it so far a second time. */
const again = computed(() => {
  const until = ops.indexOf(props.step.op)
  const parts = props.making.steps.slice(0, until + 1).flatMap((step) => step.needs)
  return words.value.list(parts.map((part) => `${words.value.quantity(round(part.per * (scrap.value ?? 0)), part.unit)} ${part.name}`))
})
const count = computed(() => (good.value ?? 0) + (scrap.value ?? 0))
const label = computed(() => {
  if (count.value === 0) return t('erp.production.at.nothing')
  return (scrap.value ?? 0) > 0 ? t('erp.production.at.reportScrap', { good: n(good.value ?? 0), scrap: n(scrap.value ?? 0) }) : t('erp.production.at.report', { n: n(count.value) }, count.value)
})
const { form, busy: sends, done, error, errors } = useSubmit(async () => {
  const clear = sent()
  await outbox.send('reportPieces', id.value, { op: props.step.op, good: good.value ?? 0, scrap: scrap.value ?? 0, reason: (scrap.value ?? 0) === 0 ? '' : reason.value ?? '' }, scrap.value ?? 0)
  clear()
})
/** Also when they were sent from here, and somebody has looked at another step since. */
const busy = computed(() => sends.value || outbox.isOut('reportPieces', id.value))
/** The button offers the next ones at once: a glove that taps twice does not report them, too. */
const report = { ...form, onSubmit: (event: Event): void => { if (done.value || busy.value) event.preventDefault(); else form.onSubmit(event) } }

// ---- the clock ----
const switching = ref(false)
async function turn(name: 'startOperation' | 'pauseOperation', body?: { reason: string }): Promise<void> {
  if (switching.value) return
  switching.value = true
  await saying
  await send(name, { id: id.value, ...(body === undefined ? {} : { body }) })
  switching.value = false
}
const pauses = computed(() => (['break', 'tool', 'material', 'fault'] as const).map((value) => ({ value, label: t(`erp.production.at.pauses.${value}`) })))
/** Why it stands still is written down beside the clock: whoever goes on meanwhile goes on, right after it. */
let saying: Promise<unknown> = Promise.resolve()
const said = computed({
  get: () => props.making.running?.paused?.reason || null,
  set: (value) => { if (value !== null) saying = saying.then(() => send('pauseOperation', { id: id.value, body: { reason: value } })) },
})

const lead = computed(() => {
  const { running } = props.making
  if (props.step.state === 'paused') return words.value.say('erp.production.at.pausedSince', { time: words.value.time(running!.paused!.at) })
  if (props.step.state === 'running') return [words.value.say('erp.production.at.since', { time: words.value.time(running!.since) }), ...(doneAt.value === undefined || isFinal.value ? [] : [words.value.say('erp.production.at.pace', { time: words.value.time(doneAt.value) })])].join(' ')
  return words.value.say('erp.production.at.next', { day: props.step.planned })
})

useShortcuts(() => t('erp.production.title'), () => (props.step.state === 'running' || props.step.state === 'paused'
  ? [{ keys: 'p', label: t('erp.production.at.keys.pause'), run: () => void turn(props.step.state === 'running' ? 'pauseOperation' : 'startOperation', props.step.state === 'running' ? { reason: '' } : undefined) }]
  : []))

const card = useTemplateRef('card')
/** On the first thing to do, else on the step itself: after the last piece no control is left here. */
const focus = (): void => (card.value?.querySelector<HTMLElement>('input, button') ?? card.value)?.focus({ preventScroll: true })
watch(isFinal, async (now) => {
  if (!now || !card.value?.contains(document.activeElement)) return
  await nextTick()
  focus()
})
defineExpose({ focus })
</script>

<template>
  <div ref="card" class="step" tabindex="-1">
    <Card :title="t(`erp.op.${step.op}`)">
      <div class="work">
        <p class="lead">{{ lead }}</p>

        <div class="far">
          <p v-if="isFinal" class="made"><strong class="ui-display">{{ n(made) }}</strong> <span>{{ t('erp.production.at.ofDone', { quantity: n(making.row.quantity) }) }}</span></p>
          <p v-else class="made"><strong class="ui-display">{{ n(open) }}</strong> <span>{{ openThen > 0 ? t('erp.production.at.leftThen', { n: n(openThen) }) : t('erp.production.at.left') }}</span> <span class="done">{{ t('erp.production.at.doneOf', { n: n(made), quantity: n(making.row.quantity) }) }}</span></p>
          <Meter :label="t('erp.production.at.good')" show="bar" :value="made" :limit="making.row.quantity" :preview="step.state === 'running' ? made + (good ?? 0) : undefined" target />
          <p v-if="step.state === 'next'" class="lead">{{ t('erp.production.at.planPace', { n: n(step.hours) }) }}</p>
        </div>

        <PartsMissing v-if="step.enough < making.row.quantity" :step="step" now />

        <form v-if="step.state === 'running' && !isFinal" v-bind="report" class="count">
          <div class="counters">
            <Field :label="t('erp.production.at.good')" hide-label><NumberField v-model="good" name="good" size="xl" block :unit="t('erp.production.at.goodUnit')" :min="0" :max="left" /></Field>
            <Field :label="t('erp.production.at.scrap')" hide-label><NumberField v-model="scrap" name="scrap" size="xl" block :unit="t('erp.production.at.scrapUnit')" :min="0" :max="99" /></Field>
          </div>
          <Field v-if="(scrap ?? 0) > 0" :label="t('erp.production.at.why')" :hint="t('erp.production.at.takes', { parts: again })" :error="errors['reason'] && t('erp.production.at.whyError')" group required><RadioGroup v-model="reason" name="reason" layout="cards" :options="reasons" /></Field>
          <p v-if="error" class="error" role="alert"><Icon name="circle-exclamation-point" size="sm" />{{ error }}</p>
          <div class="buttons">
            <Button type="submit" variant="primary" size="lg" data-action="reportPieces" :loading="busy" :done="done" :disabled="count === 0 && !done">{{ label }}</Button>
            <Button size="lg" data-action="pauseOperation" :disabled="switching" @click="turn('pauseOperation', { reason: '' })"><template #icon><Icon name="pause" /></template>{{ t('erp.production.at.pause') }}</Button>
          </div>
        </form>
        <template v-else-if="step.state === 'paused'">
          <Field :label="t('erp.production.at.whyPause')" optional group><SegmentedControl v-model="said" name="pause" block :options="pauses" /></Field>
          <div class="buttons"><Button variant="primary" size="lg" data-action="startOperation" :loading="switching" @click="turn('startOperation')"><template #icon><Icon name="play" /></template>{{ t('erp.production.at.goOn') }}</Button></div>
        </template>
        <template v-else-if="step.state === 'next' && !blocked">
          <p v-if="!making.row.released" class="lead">{{ t('erp.production.at.notReleased') }}</p>
          <div class="buttons"><Button variant="primary" size="lg" data-action="startOperation" :loading="switching" @click="turn('startOperation')"><template #icon><Icon name="play" /></template>{{ t('erp.production.at.start', { n: n(left) }, left) }}</Button></div>
        </template>

        <Unsent :order="id" :op="step.op" />
      </div>
    </Card>
  </div>
</template>

<style scoped>
.step:focus { outline: none; }
.work, .count { display: grid; gap: var(--ui-space-5); }
.far { display: grid; gap: var(--ui-space-3); }
p { margin: 0; }
.lead { color: var(--ui-ink-2); }
.made { display: flex; flex-wrap: wrap; gap: var(--ui-space-1) var(--ui-space-2); align-items: baseline; font-size: var(--ui-text-lg); }
.made .done { margin-inline-start: auto; color: var(--ui-ink-2); font-size: var(--ui-text-md); }
/* Read at arm's length, from the machine. */
.made strong { font-size: var(--ui-text-3xl); font-variant-numeric: tabular-nums lining-nums; line-height: 1; }
.counters { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); gap: var(--ui-space-4); }
.buttons { display: flex; flex-wrap: wrap; gap: var(--ui-space-3); }
.buttons > :first-child { flex: 1 1 14rem; }
.error { display: flex; gap: var(--ui-space-2); align-items: center; color: var(--ui-danger); }
@media (max-width: 40rem) { .buttons > * { flex: 1 1 100%; } }
</style>
