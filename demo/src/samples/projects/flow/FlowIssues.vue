<script setup lang="ts">
// Below the bars: what is open for longer than 85 of 100 took, the oldest first, and what holds it up; all that
// is open while too few are finished to say what takes long.
// With a bar chosen it is the issues of that bar, with how much was planned for them.
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Card from '../../../../../ui/Card/Card.vue'
import ItemList, { type ItemGroup, type ListItem } from '../../../../../ui/ItemList/ItemList.vue'
import { hold } from '../../../../../ui/focus'
import { useDirectory } from '../directory'
import { useOpening } from '../issue/opening'
import { useStanding } from '../parts/standing'
import type { Issue } from '../model'
import { isOpen } from '../rules/issues'
import { formatNumber } from '../../../../../ui/format'
import type { FlowReport } from '../rules/pace'
import { useWords } from '../words'

const props = defineProps<{ flow: FlowReport | undefined; team: string }>()
/** The key of the chosen bar. */
const days = defineModel<string | null>('days', { required: true })
const { t, locale } = useI18n()
const { firstNameOf } = useDirectory()
const words = useWords()
const { open, to, shows } = useOpening()
const { and } = useStanding()

function rowOf(issue: Issue): ListItem {
  const { id, title, assignee, status, age, finished, estimate, waitsFor, holdsUp, due, reviewer } = issue
  const row = { id, title, text: [id, firstNameOf(assignee)].filter(Boolean).join(', '), to: to(id) }
  // In a bar of many lengths each says its own.
  if (!isOpen(issue)) return { ...row, end: words.day(finished!), note: [bar.value?.more && words.days(age ?? 0), estimate !== null && t('projects.flow.planned', { days: words.days(estimate) })].filter(Boolean).join(', ') || undefined }
  // What it waits for, else who waits for it, and until when: which of them to see to first.
  const stands = waitsFor.length > 0 ? t('projects.cycle.waits', { others: and(waitsFor) }) : holdsUp.length > 0 ? t('projects.standing.holds', { others: and(holdsUp) }, holdsUp.length) : status === 'review' && reviewer ? t('projects.flow.review', { name: firstNameOf(reviewer) }) : t('projects.flow.doing')
  return {
    ...row, end: words.days(age ?? 0), tone: waitsFor.length > 0 || holdsUp.length > 0 || (due !== null && due <= words.today.value) ? 'warning' : undefined,
    note: due === null ? stands : `${stands}, ${t('projects.today.due', { day: words.day(due) })}`,
  }
}
const bar = computed(() => props.flow?.spread.find((each) => String(each.days) === days.value))
const groups = computed((): ItemGroup[] => (bar.value === undefined ? [{ id: 'late', label: '', items: (props.flow?.late ?? []).map(rowOf) }] : [
  { id: 'open', label: t('projects.flow.open'), items: bar.value.running.map(rowOf) },
  { id: 'finished', label: t('projects.flow.counted'), items: bar.value.finished.map(rowOf) },
]))
const list = useTemplateRef<{ focus: (id: string) => void }>('list')
shows({ ids: () => groups.value.flatMap(({ items }) => items.map(({ id }) => id)), focus: (id) => list.value?.focus(id) })
const most = computed(() => props.flow?.most ?? null)
const length = (days: number): string => (bar.value?.more ? t('projects.flow.more', { days: words.ofDays(days) }) : words.ofDays(days))
const title = computed(() => (props.flow === undefined ? t('projects.flow.back') : days.value !== null ? t('projects.flow.took', { days: length(Number(days.value)) }) : most.value === null ? t('projects.flow.open') : t('projects.flow.late', { days: words.ofDays(most.value) })))
const about = computed(() => (props.flow === undefined || days.value !== null || most.value === null ? undefined : t('projects.flow.lateText', { done: formatNumber(props.flow.within, locale.value), of: formatNumber(props.flow.finished, locale.value) })))
const shown = computed(() => (bar.value === undefined ? '' : `${title.value}: ${t('projects.issues', { n: bar.value.running.length + bar.value.finished.length }, bar.value.running.length + bar.value.finished.length)}`))
/**
 * On a phone the list a bar is pressed for lies below the screen: its heading comes to the middle, with the first of them under it. Pressed
 * with a key, the focus goes there as well, or it would be left above the screen; and it stays there when the Button that leads back goes.
 */
const card = useTemplateRef<{ $el: HTMLElement }>('card')
watch(days, async (now) => {
  await nextTick()
  const heading = card.value?.$el.querySelector('h2')
  if (now === null && document.activeElement === document.body) return void (heading && hold(heading, true))
  if (now === null || !heading || heading.getBoundingClientRect().bottom < window.innerHeight * 0.8) return
  if (document.activeElement?.matches(':focus-visible')) hold(heading, true)
  heading.scrollIntoView({ block: 'center', behavior: Number(getComputedStyle(heading).getPropertyValue('--ui-motion')) > 0 ? 'smooth' : 'instant' })
})
</script>

<template>
  <p class="ui-visually-hidden" aria-live="polite">{{ shown }}</p>
  <Card v-if="flow === undefined || most !== null || days !== null || flow.late.length > 0" ref="card" class="issues" flush :title="title" :description="about">
    <template v-if="days !== null" #actions><Button size="sm" variant="ghost" @click="days = null">{{ t(most === null ? 'projects.flow.open' : 'projects.flow.back') }}</Button></template>
    <ItemList ref="list" class="rows" :label="title" :groups="groups" :of="`${team} ${days}`" :loading="flow === undefined" :loading-rows="3" :model-value="open" :follow="false">
      <template #empty>{{ days === null ? t('projects.flow.lateNone') : t('projects.flow.tookNone', { days: words.days(Number(days)) }) }}</template>
    </ItemList>
  </Card>
</template>

<style scoped>
/* Whose it is stays whole beside what holds it up. */
.rows { --ui-list-text: auto; }
</style>
