<script setup lang="ts">
// One limit: its field, and what the number in it would have done this month. It is set by a press or Enter,
// never by leaving the field: a limit that stops runs should not come about by the way.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import MoneyInput from '../../../../../ui/MoneyInput/MoneyInput.vue'
import NumberField from '../../../../../ui/NumberField/NumberField.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import type { Agent } from '../model'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { effectOf, type Limit } from '../rules/limits'
import { useStore } from '../store'
import { useChangeWords } from './changeWords'

const props = defineProps<{ agent: Agent; limit: Limit | 'budget'; value: number | null; suggested?: number | undefined; error?: string | undefined; set: (value: number | null) => Promise<boolean> }>()
defineSlots<{ effect?: (props: { value: number | null }) => unknown }>()
const { t } = useI18n()
const { state, now } = useStore()
const { number } = useWords()
const { limitWords } = useChangeWords()

const typed = ref<number | null>(props.suggested !== undefined && Number.isFinite(props.suggested) && props.suggested > 0 ? props.suggested : props.value)
watch(() => props.value, (next) => { typed.value = next })
const open = computed(() => typed.value !== props.value || (typed.value === null && !blank.value))
const sending = ref(false)
/** What stands in the field, also where it is no number: "5+" is not an empty field, and takes no limit away. */
const form = useTemplateRef<HTMLFormElement>('form')
const blank = ref(typed.value === null)
const look = (): void => { blank.value = form.value!.querySelector('input')!.value.trim() === '' }
watch(typed, look, { flush: 'post' })
async function send(value: number | null): Promise<void> {
  if (value === props.value && (value !== null || blank.value)) return
  if (value === null && !blank.value && !form.value!.checkValidity()) return
  sending.value = true
  await props.set(value)
  sending.value = false
}
/** What Save means while a number waits here: this one. */
useShortcuts(() => props.agent.name, () => [{ keys: 'mod+s', label: t('agents.agent.save'), when: open.value, run: () => form.value?.requestSubmit(), inFields: true }], { listed: false })
const isMoney = computed(() => props.limit === 'perRun' || props.limit === 'budget')
const effect = computed(() => (props.limit === 'budget' ? null : effectOf(state.value, props.agent.id, props.limit, typed.value, now())))
const words = computed(() => {
  const { value } = effect
  if (value === null || props.limit === 'budget') return ''
  if (value.most === null) return t('agents.agent.limit.noRuns')
  if (typed.value === null || value.stopped.length === 0) {
    const key = props.limit === 'sameStep' && value.most.value === 1 ? 'once' : props.limit
    return t(`agents.agent.limit.most.${key}`, { of: number(value.of), value: limitWords(props.limit, value.most.value) })
  }
  return t('agents.agent.limit.stops', { n: number(value.stopped.length), of: number(value.of) }, value.stopped.length)
})
</script>

<template>
  <form ref="form" class="limit" :data-limit="limit" novalidate @input="look" @submit.prevent="send(typed)">
    <Field :label="t(`agents.agent.limit.${limit}`)" :error="error">
      <MoneyInput v-if="isMoney" v-model="typed" :name="limit" :placeholder="t('agents.agent.limit.none')" />
      <NumberField v-else v-model="typed" :name="limit" block :min="1" :step="limit === 'minutes' ? 5 : 1" :unit="typed === null ? undefined : t(`agents.agent.limit.unit.${limit}`)" :placeholder="t('agents.agent.limit.none')" />
    </Field>
    <div class="effect">
      <slot name="effect" :value="typed">
        <span role="status">{{ words }} <RouterLink v-if="typed !== null && effect!.stopped[0]" :to="linkTo('runs.detail', { id: effect!.stopped[0].id })!">{{ effect!.stopped[0].title }}</RouterLink></span>
      </slot>
      <div v-if="open || (value !== null && limit !== 'budget')" class="acts">
        <template v-if="open">
          <Button type="submit" size="sm" variant="primary" :data-action="limit === 'budget' ? 'setBudget' : 'setLimit'" :loading="sending">{{ typed === null ? t(blank ? 'agents.agent.limit.remove' : 'agents.agent.save') : t('agents.agent.limit.set', { value: limitWords(limit === 'budget' ? 'perRun' : limit, typed) }) }}</Button>
          <Button size="sm" variant="ghost" @click="typed = value">{{ t('agents.desk.act.cancel') }}</Button>
        </template>
        <Button v-else class="off" size="sm" variant="ghost" data-action="setLimit" @click="send(null)">{{ t('agents.agent.limit.remove') }}</Button>
      </div>
    </div>
  </form>
</template>

<style scoped>
.limit { display: grid; grid-template-columns: 14rem minmax(0, 1fr); align-items: end; gap: var(--ui-space-2) var(--ui-space-8); padding-block: var(--ui-space-4); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.effect { display: grid; align-content: center; gap: var(--ui-space-2); min-block-size: var(--ui-control-h); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.acts { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
/* Its words stand on the edge of the sentence over them. */
.off { margin-inline-start: calc(-1 * (var(--ui-space-3) + var(--ui-border-width))); }
@container ui-pane (width < 40rem) { .limit { grid-template-columns: minmax(0, 1fr); } }
</style>
