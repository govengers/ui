<script setup lang="ts">
// What tells you something, when, who always may, and which words and channels are different. Nothing is saved
// by a button: each choice is in force at once, and what it does stands beside it.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Checkbox from '../../../../../../ui/Checkbox/Checkbox.vue'
import Field from '../../../../../../ui/Field/Field.vue'
import RadioGroup from '../../../../../../ui/RadioGroup/RadioGroup.vue'
import TimeField from '../../../../../../ui/TimeField/TimeField.vue'
import TokenField from '../../../../../../ui/TokenField/TokenField.vue'
import { peopleOf } from '../../derive/search'
import { state } from '../../state'
import type { Id, Level } from '../../types'
import Aloud from './Aloud.vue'
import { useAloud } from './aloud'
import OwnRules from './OwnRules.vue'
import { levels, useRules } from './rules'

const { t } = useI18n()
const { rules, idle, shown, prices, setAbout, setHours, setDays, setThrough, setWords } = useRules()
const { sentences, dayName, list } = useAloud()

const about = computed(() => levels.map((value) => ({ value, label: t(`chat.notifications.aboutLevel.${value}`), ...(shown.value.all === 0 ? {} : { detail: t('chat.notifications.of', { n: prices.value[value], all: shown.value.all }) }) })))

// ---- when ----
/** As it stands in the fields: it becomes the rule when the end is after the beginning. */
const from = ref<string | null>(null)
const to = ref<string | null>(null)
watch(() => rules.value.hours, (hours) => { [from.value, to.value] = hours }, { immediate: true })
const turned = computed(() => from.value !== null && to.value !== null && from.value >= to.value)
async function enter(which: 'from' | 'to', time: string | null): Promise<void> {
  // An empty field is no time: the old one stays.
  if (time === null) return
  if (which === 'from') from.value = time
  else to.value = time
  if (turned.value || (from.value === rules.value.hours[0] && to.value === rules.value.hours[1])) return
  // What was not taken does not stand there as if it were in force.
  if (!await setHours(from.value!, to.value!)) [from.value, to.value] = rules.value.hours
}
const last = ref(false)
function tick(days: unknown): void {
  last.value = (days as number[]).length === 0
  if (!last.value) setDays(days as number[])
}

// ---- who and which words ----
const people = computed(() => peopleOf(state).filter(({ id }) => id !== state.me).map((person) => ({ value: person.id, label: person.name, hint: person.role, avatar: true })))
const wordOf = (text: string): { value: string; label: string } => ({ value: text.trim().toLowerCase(), label: text.trim().toLowerCase() })
const listened = computed(() => rules.value.words.map(wordOf))
const wordsHint = computed(() => t(`chat.notifications.${rules.value.about === 'all' ? 'wordsAll' : idle.value ? 'wordsIdle' : 'wordsHint'}`))
/** What is chosen here holds wherever one is, and the numbers are counted in one place: said where there is more than one. */
const places = computed(() => {
  const names = Object.values(state.workspaces).map(({ name }) => name)
  if (names.length < 2) return undefined
  return [t('chat.notifications.aboutIn', { places: list(names) }), shown.value.all > 0 && t('chat.notifications.aboutHere', { here: state.workspaces[state.workspace]!.name })].filter(Boolean).join(' ')
})
</script>

<template>
  <form class="rules" data-action="setNotificationRule" @submit.prevent>
    <p class="aloud"><template v-for="part in sentences" :key="part.key"><Aloud :text="part.text" />{{ ' ' }}</template></p>

    <Field :label="t('chat.notifications.about')" :hint="places" group><RadioGroup name="about" :model-value="rules.about" :options="about" @update:model-value="setAbout($event as Level)" /></Field>

    <div class="when">
      <Field :label="t('chat.notifications.hours')" :error="turned ? t('chat.refused.hours') : undefined" group>
        <div class="times">
          <TimeField name="from" class="time" :aria-label="t('chat.notifications.from')" :model-value="from" @update:model-value="enter('from', $event)" />
          <span aria-hidden="true">{{ t('chat.notifications.to') }}</span>
          <TimeField name="to" class="time" :aria-label="t('chat.notifications.to')" :model-value="to" @update:model-value="enter('to', $event)" />
        </div>
      </Field>
      <Field :label="t('chat.notifications.days')" :error="last ? t('chat.notifications.oneDay') : undefined" group>
        <div class="days"><Checkbox v-for="day in 7" :key="day" name="days" :value="day" :label="dayName(day)" :model-value="[...rules.days]" @update:model-value="tick" /></div>
      </Field>
      <p class="held">{{ t('chat.notifications.hoursHint') }}</p>
    </div>

    <Field :label="t('chat.notifications.through')" :hint="t('chat.notifications.throughHint')">
      <TokenField name="through" :model-value="[...rules.through]" :options="people" :placeholder="t('chat.notifications.throughEmpty')" @update:model-value="setThrough($event as Id[])" />
    </Field>
    <Field :label="t('chat.notifications.words')" :hint="wordsHint">
      <TokenField name="words" :model-value="[...rules.words]" :selected="listened" :create="wordOf" :placeholder="t('chat.notifications.wordsEmpty')" @update:model-value="setWords($event as string[])" />
    </Field>
    <Field :label="t('chat.notifications.own')" group><OwnRules /></Field>
  </form>
</template>

<style scoped>
.rules { container-type: inline-size; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6); max-width: 40rem; }
.aloud { margin: 0; font-size: var(--ui-text-lg); line-height: var(--ui-leading-snug, 1.4); text-wrap: pretty; }
.when { display: flex; flex-wrap: wrap; align-items: start; gap: var(--ui-space-3) var(--ui-space-8); }
.held { flex-basis: 100%; margin: calc(-1 * var(--ui-space-1)) 0 0; color: var(--ui-muted); font-size: var(--ui-text-xs); }
.times, .days { min-height: var(--ui-control-h); align-items: center; }
.times { display: flex; gap: var(--ui-space-2); }
.time { width: 6rem; }
.days { display: flex; flex-wrap: wrap; gap: var(--ui-space-2) var(--ui-space-4); }
/* Without room for all seven the week ends where its line does. */
@container (width < 31rem) { .days { display: grid; grid-template-columns: repeat(5, max-content); } }
@container (width < 21rem) { .days { grid-template-columns: repeat(4, max-content); } }
</style>
