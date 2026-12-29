<script setup lang="ts">
// What waits, the person's own work, what is stuck in the team: three short groups in one list. A row
// shows its entry beside the list, or as a page of its own where there is no room.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import ItemList, { type ItemGroup, type ListItem } from '../../../../../ui/ItemList/ItemList.vue'
import { useDirectory } from '../directory'
import { useTalk } from '../issue/talk'
import Mark from '../Mark.vue'
import type { Issue } from '../model'
import Said from '../parts/Said.vue'
import Who from '../parts/Who.vue'
import { effortOf } from '../rules/issues'
import type { Request } from '../rules/today'
import type { TodayRead } from '../server/reads'
import { useWords } from '../words'
import { aboutOf, type Item } from './items'

const props = defineProps<{ today: TodayRead | undefined; items: readonly Item[]; /** Nothing stands beside it. */ alone: boolean }>()
const current = defineModel<string | null>({ required: true })
const { t, locale } = useI18n()
const { firstNameOf } = useDirectory()
const words = useWords()
const talk = useTalk()

type Row = ListItem & { of: Item }
const phaseOf = (request: Request) => (request.kind === 'dates' ? props.today?.dates[request.proposal] : undefined)
/** Begun and not sent, it is seen from the other entries, too. */
const isBegun = (item: Item): boolean => item.key !== current.value && talk.of(aboutOf(item)).word.trim() !== ''
/** "Waits for HW-88 from Matteo", and at the end of the line its own day, as everywhere: when the other one is due stands in the pane. */
function waiting({ id, due }: Pick<Issue, 'id' | 'due'>): Pick<Row, 'end' | 'text' | 'note'> {
  const others = props.today?.records[id]?.waits ?? []
  return {
    end: id,
    text: t('projects.today.waitsFor', { others: new Intl.ListFormat(locale.value).format(others.map((other) => (other.assignee === null ? other.id : t('projects.today.from', { issue: other.id, name: firstNameOf(other.assignee) })))) }),
    ...(due === null ? {} : { note: t('projects.today.due', { day: words.day(due) }) }),
  }
}
function rowOf(item: Item): Row {
  const { key, request, issue, section } = item
  const row = { id: key, of: item, to: { query: { item: key }, replace: !props.alone } }
  if (request) {
    const phase = phaseOf(request)
    return { ...row, title: t(`projects.today.${request.kind}`, { name: firstNameOf(request.by), phase: phase?.phaseName ?? '' }), text: phase?.projectName ?? (request.kind === 'dates' ? '' : request.title), end: words.since(request.at), ...(isBegun(item) ? { note: t('projects.today.begun') } : {}) }
  }
  return { ...row, title: issue!.title, ...(section === 'blocked' ? waiting(issue!) : { end: issue!.estimate === null ? t('projects.noEstimate') : words.days(issue!.estimate) }) }
}
const groups = computed((): ItemGroup<Row>[] => {
  const { today } = props
  if (today === undefined) return []
  const labels = { request: '', work: t('projects.today.workHead', { day: today.until === null ? '' : words.day(today.until) }), blocked: today.team === null ? t('projects.today.blockedOwn') : t('projects.today.blockedHead', { team: t(`projects.teams.${today.team}`) }) }
  return (['request', 'work', 'blocked'] as const).map((id) => ({ id, label: labels[id], count: false, items: props.items.filter(({ section }) => section === id).map(rowOf) }))
})
const list = useTemplateRef<{ focus: (key?: string) => void }>('list')
defineExpose({ focus: (key?: string) => list.value?.focus(key) })
</script>

<template>
  <ItemList ref="list" v-model="current" :label="t('projects.today.list')" :groups="groups" :follow="!alone" :loading="today === undefined" :level="2">
    <template #lead="{ item: { of: { request, issue, section } } }">
      <Who v-if="request" :id="request.by" aria-hidden="true" />
      <Mark v-else-if="section === 'blocked'" kind="blocked" value="blocked" bare />
      <Mark v-else kind="status" :value="issue!.status" bare />
    </template>
    <template #end="{ item }"><time v-if="item.of.request" :datetime="item.of.request.at" :title="words.exact(item.of.request.at)">{{ item.end }}</time><template v-else>{{ item.end }}</template></template>
    <template #text="{ item }"><Said :text="item.text ?? ''" /></template>
    <template #groupEnd="{ group }"><span v-if="group.id === 'work'" class="sum">{{ words.effort(effortOf(today!.work)) }}</span></template>
  </ItemList>
</template>

<style scoped>
.sum { color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
