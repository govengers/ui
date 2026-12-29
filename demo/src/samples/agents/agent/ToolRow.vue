<script setup lang="ts">
// One thing an agent can do: alone, only after asking, or never. An amount opens its limit under the switch,
// with what that limit would have done to the last request.
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import MoneyInput from '../../../../../ui/MoneyInput/MoneyInput.vue'
import SegmentedControl from '../../../../../ui/SegmentedControl/SegmentedControl.vue'
import ShareBar from '../../../../../ui/ShareBar/ShareBar.vue'
import type { Agent, Cents, Mode, Setup, ToolRule } from '../model'
import { useWords } from '../parts/words'
import { askedOf, sameRule } from '../rules/changes'
import { fareOf } from '../rules/fares'
import { remarksOn } from '../rules/remarks'
import { replayOf } from '../rules/replay'
import { useStore } from '../store'
import { useChangeWords } from './changeWords'
import RemarkLine from './RemarkLine.vue'

/** `live`: how the rule stands in the version that works now; a new tool has none. */
const props = defineProps<{ tool: ToolRule; live: ToolRule | undefined; agent: Agent; setup: Setup; looked: boolean; error?: string | undefined }>()
const emit = defineEmits<{ change: [mode: Mode, upTo: Cents | null]; /** The refused change once more, as it was asked for. */ retry: [] }>()
const { t } = useI18n()
const { state } = useStore()
const { number, euro, when } = useWords()
const { ruleWords } = useChangeWords()

const changed = computed(() => !sameRule(props.tool, props.live))
const modes = computed(() => (['alone', 'asks', 'never'] as const).map((value) => ({ value, label: t(`agents.agent.mode.${value}`) })))
/** Alone with money always begins with an amount: "any amount" has to be chosen by emptying the field. */
const usual = 10000
const take = (mode: Mode): void => emit('change', mode, mode === 'alone' && props.tool.money ? (props.live?.upTo ?? usual) : null)

const asked = computed(() => {
  const { tool } = props
  if (tool.asked === null) return null
  const { approved, changed: other, declined } = tool.asked
  return { all: askedOf(tool), parts: [
    { key: 'approved', label: t('agents.agent.tool.approved'), value: approved, tone: 'success' as const }, { key: 'changed', label: t('agents.agent.tool.changed'), value: other, tone: 'warning' as const }, { key: 'declined', label: t('agents.agent.tool.declined'), value: declined, tone: 'danger' as const },
  ] }
})
const evidence = computed(() => (props.tool.used === 0 ? t('agents.agent.tool.unused') : asked.value ? t('agents.agent.tool.asked', { n: number(asked.value.all) }, asked.value.all) : t('agents.agent.tool.used', { n: number(props.tool.used) }, props.tool.used)))
const answers = computed(() => asked.value?.parts.filter((part) => part.value > 0).map((part) => `${number(part.value)}\u00a0${part.label}`).join(', '))

/** The amount while it is typed; it counts when somebody is done with it. */
const upTo = ref<Cents | null>(props.tool.upTo)
watch(() => props.tool.upTo, (next) => { upTo.value = next })
function settle(value: Cents | null): void {
  if (value !== props.tool.upTo) emit('change', 'alone', value)
}
/** What stands in the field is no amount: that is not "any amount", so nothing is said about it. */
const unread = ref(false)
const look = ({ target }: Event): void => { const typed = (target as HTMLInputElement).value.trim(); void nextTick(() => { unread.value = typed !== '' && upTo.value === null }) }
/** The last request once more, with the amount that stands in the field. */
const replay = computed(() => {
  if (props.tool.id !== 'pay' || props.tool.mode !== 'alone' || unread.value || props.error !== undefined) return null
  return replayOf(state.value, props.agent.id, { ...props.setup, tools: props.setup.tools.map((tool) => (tool.id === 'pay' ? { ...tool, upTo: upTo.value } : tool)) })
})
const effect = computed(() => {
  const { value } = replay
  if (value === null) return ''
  const { request, lines, alone } = value
  return t(`agents.agent.replay.${request.state === 'pending' ? 'pending' : 'over'}`, { of: lines.length, n: alone.length, time: when(request.askedAt) }, alone.length)
})
const still = computed(() => {
  const asks = replay.value?.asks ?? []
  const [first] = [...asks].sort((left, right) => fareOf(right.party) - fareOf(left.party))
  return first === undefined ? '' : t('agents.agent.replay.asks', { n: asks.length, guest: first.guest, amount: euro(fareOf(first.party)) }, asks.length)
})
/** Who should have got nothing, and would have: worth more than the count. */
const wrong = computed(() => {
  const paid = replay.value?.alone.filter((line) => line.doubt !== null) ?? []
  return paid.length === 0 ? '' : t('agents.test.real.wrong', { guests: paid.map(({ guest }) => guest).join(', '), amount: euro(paid.reduce((sum, { party }) => sum + fareOf(party), 0)) }, paid.length)
})
const remark = computed(() => remarksOn(props.setup).find((each) => each.tool.id === props.tool.id))
</script>

<template>
  <li class="tool" :data-tool="tool.id" :data-changed="changed || undefined" :data-looked="looked || undefined">
    <strong>{{ tool.name }}</strong>
    <div class="evidence">
      <span>{{ evidence }}<template v-if="answers">: {{ answers }}</template></span>
      <ShareBar v-if="asked && asked.all > 0" class="answers" show="bar" :label="t('agents.agent.tool.answers', { tool: tool.name })" :parts="asked.parts" />
      <span v-if="tool.note" class="note">{{ tool.note }}</span>
    </div>
    <SegmentedControl class="mode" size="sm" block :model-value="tool.mode" :options="modes" :label="tool.name" :name="`${tool.id}.mode`" data-action="setTool" @update:model-value="take($event as Mode)" />
    <div v-if="tool.mode === 'alone' && tool.money" class="amount">
      <div class="sentence" @input="look" @focusout="look">
        <span aria-hidden="true">{{ t('agents.agent.tool.aloneTo') }}</span>
        <Field class="limit" :label="t('agents.agent.tool.upTo', { tool: tool.name })" hide-label :error="error"><MoneyInput v-model="upTo" size="sm" :name="`${tool.id}.upTo`" :min="1" :placeholder="t('agents.agent.tool.any')" @change="settle" /></Field>
        <span aria-hidden="true">{{ t('agents.agent.tool.above') }}</span>
      </div>
      <Button v-if="error" class="retry" size="sm" @click="emit('retry')">{{ t('ui.retry') }}</Button>
      <p v-if="effect" class="effect" role="status">{{ [effect, wrong, still].filter(Boolean).join(' ') }}</p>
    </div>
    <p v-if="error && !(tool.mode === 'alone' && tool.money)" class="refused" role="alert">{{ error }} <Button size="sm" @click="emit('retry')">{{ t('ui.retry') }}</Button></p>
    <p v-if="changed" class="was"><span>{{ live ? t('agents.agent.tool.was', { rule: ruleWords(live) }) : t('agents.agent.tool.new') }}</span><Button v-if="live" size="sm" variant="ghost" @click="emit('change', live.mode, live.upTo)"><template #icon><Icon name="undo-2" /></template>{{ t('agents.agent.tool.back') }}</Button></p>
    <RemarkLine v-if="remark" class="remark" :remark="remark" :agent="agent.id" />
  </li>
</template>

<style scoped>
.tool { display: grid; grid-template-columns: var(--tool-columns); align-items: start; gap: var(--ui-space-1) var(--ui-space-6); padding-block: var(--ui-space-3); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.tool:last-child { border-block-end: 0; }
strong { font-weight: var(--ui-weight-medium); padding-block-start: var(--ui-space-1); text-wrap: balance; }
/* The tool somebody was sent here for: its name is marked for a moment. */
.tool[data-looked] > strong { justify-self: start; border-radius: var(--ui-radius-sm); animation: marked calc(8 * var(--ui-duration-slow)) var(--ui-ease-out) backwards; }
@keyframes marked { 0%, 50% { background: var(--ui-accent-soft); box-shadow: 0 0 0 var(--ui-space-1) var(--ui-accent-soft); } }
.evidence { display: grid; gap: var(--ui-space-1); padding-block-start: var(--ui-space-1); color: var(--ui-ink-2); font-size: var(--ui-text-sm); font-variant-numeric: tabular-nums; }
.answers { max-inline-size: 14rem; }
.note { color: var(--ui-muted); }
.amount, .was, .remark, .refused { grid-column: 1 / -1; }
.refused { margin: 0; color: var(--ui-danger); font-size: var(--ui-text-sm); text-align: end; }
.amount { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--ui-space-2) var(--ui-space-6); padding: var(--ui-space-3) var(--ui-space-4); margin-block-start: var(--ui-space-2); border-radius: var(--ui-radius-card); background: var(--ui-surface-2); }
.sentence { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--ui-space-2); }
.limit { inline-size: 9rem; }
.effect { flex: 1 1 18rem; margin: 0; color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.was { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 0 var(--ui-space-2); margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
@container ui-pane (width < 44rem) {
  .tool { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-2); padding-block: var(--ui-space-4); }
  .tool > :is(strong, .evidence) { padding-block-start: 0; }
  .was { justify-content: space-between; }
  .refused { text-align: start; }
}
</style>
