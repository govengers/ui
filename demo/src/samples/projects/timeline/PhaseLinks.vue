<script setup lang="ts">
// What a phase starts after, and what waits for it, each with the room between them. A link is made and
// cut here; one that would close a circle is refused in words. Dates that are tried count here already.
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Combobox from '../../../../../ui/Combobox/Combobox.vue'
import { afterPress } from '../../../../../ui/Field/validity'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { useCommands } from '../commands'
import { addDays, countWorkdays, type Day } from '../days'
import { useDirectory } from '../directory'
import type { Phase } from '../model'
import { comesAfter, type Step } from '../rules/push'
import { useWords } from '../words'
import { usePlan } from './plan'

const props = defineProps<{ phase: Phase }>()
defineEmits<{ open: [id: string] }>()
const { t } = useI18n()
const words = useWords()
const { projectOf } = useDirectory()
const { linkPhases } = useCommands()
const { now, steps, phases, nameOf } = usePlan()
/** As it stands with what is tried. */
const own = computed(() => now.value.find(({ id }) => id === props.phase.id) ?? props.phase)

const worked = (days: number): string => t('projects.request.slackDays', { n: days }, days)
/** The room between the end of one and the start of the next: "5 working days later". */
function room(end: Day, next: Step): string {
  const first = next.gate ? addDays(next.start, 1) : next.start
  if (end >= first) return t('projects.phase.tooEarly', { days: worked(countWorkdays(first, end)) })
  const days = countWorkdays(addDays(end, 1), addDays(first, -1))
  return days === 0 ? t('projects.phase.nextNone') : t('projects.phase.next', { days: worked(days) })
}
const before = computed(() => props.phase.after.flatMap((id) => now.value.find((step) => step.id === id) ?? []))
const behind = computed(() => now.value.filter((step) => step.after.includes(props.phase.id)).map((step) => ({ step, room: room(own.value.end, step), late: own.value.end >= (step.gate ? addDays(step.start, 1) : step.start) })))

const adding = ref(false)
const field = useTemplateRef<{ focus: () => void }>('field')
async function begin(): Promise<void> {
  adding.value = true
  await nextTick()
  field.value?.focus()
}
/** Everything but itself, what it starts after already, and what comes after it. */
const options = computed(() => phases.value.filter(({ id }) => id !== props.phase.id && !props.phase.after.includes(id) && !comesAfter(steps.value, id, props.phase.id)).map(({ id, name, project }) => ({ value: id, label: name, hint: projectOf(project) })))
async function add(id: string | number | null): Promise<void> {
  if (id === null) return
  adding.value = false
  await linkPhases(props.phase, { id: String(id), name: nameOf(String(id)) })
}
</script>

<template>
  <section class="links">
    <h3>{{ t('projects.phase.after') }}<Button v-if="!adding && !phase.done" size="sm" variant="ghost" :label="t('projects.phase.addAfter')" @click="begin"><template #icon><Icon name="plus" /></template></Button></h3>
    <ul v-if="before.length > 0">
      <li v-for="step in before" :key="step.id">
        <button type="button" class="name" @click="$emit('open', step.id)">{{ nameOf(step.id) }}</button><span :data-late="step.end >= own.start || undefined">{{ t('projects.phase.ends', { day: words.day(step.end) }) }}</span>
        <Button size="sm" variant="ghost" :label="t('projects.phase.unlink', { phase: nameOf(step.id) })" data-action="linkPhases" @click="linkPhases(phase, { id: step.id, name: nameOf(step.id) }, true)"><template #icon><Icon name="x" /></template></Button>
      </li>
    </ul>
    <Combobox v-if="adding" ref="field" :model-value="null" :options="options" name="after" :aria-label="t('projects.phase.addAfter')" :placeholder="t('projects.phase.find')" @update:model-value="add" @focusout="afterPress(() => { adding = false })" />
    <p v-else-if="before.length === 0" class="none">{{ t('projects.phase.afterNone') }}</p>
  </section>
  <section class="links">
    <h3>{{ t('projects.phase.holds') }}</h3>
    <ul v-if="behind.length > 0" class="behind">
      <li v-for="{ step, room: later, late } in behind" :key="step.id"><button type="button" class="name" @click="$emit('open', step.id)">{{ nameOf(step.id) }}</button><span :data-late="late || undefined">{{ later }}</span></li>
    </ul>
    <p v-else class="none">{{ t('projects.phase.holdsNone') }}</p>
  </section>
</template>

<style scoped>
.links { display: grid; gap: var(--ui-space-1); }
h3 { display: flex; align-items: center; justify-content: space-between; min-height: var(--ui-control-h-sm); font-size: var(--ui-text-sm); }
ul { display: grid; margin: 0; padding: 0; list-style: none; }
li { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: var(--ui-space-2); min-height: var(--ui-control-h-sm); }
li > span, .none { color: var(--ui-muted); }
li > [data-late] { color: var(--ui-danger); }
.behind > li { grid-template-columns: minmax(0, 1fr) auto; }
.name { min-height: var(--ui-control-h-sm); padding: 0; border: 0; background: none; color: var(--ui-ink); text-align: start; text-decoration: underline; text-decoration-color: var(--ui-border-strong); text-underline-offset: 0.2em; }
@media (hover: hover) { .name:hover { text-decoration-color: currentColor; } }
@media (pointer: coarse) { .name { min-height: var(--ui-touch-min); } }
</style>
