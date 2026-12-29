<script setup lang="ts">
// What waits, the person's own work, what is stuck in the team: three short lists under one set of
// keys. A row shows its entry beside the list, or as a page of its own where there is no room.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useDirectory } from '../directory'
import Mark from '../Mark.vue'
import Said from '../parts/Said.vue'
import Who from '../parts/Who.vue'
import { effortOf } from '../rules/issues'
import type { Request } from '../rules/today'
import type { TodayRead } from '../server/reads'
import { useWords } from '../words'
import type { Item } from './items'

const props = defineProps<{ today: TodayRead; items: readonly Item[]; /** The key of the entry beside it, when there is one. */ current: string | undefined }>()
defineEmits<{ pick: [key: string] }>()
const { t } = useI18n()
const { firstNameOf } = useDirectory()
const words = useWords()

const says = (request: Request): string => t(`projects.today.${request.kind}`, { name: firstNameOf(request.by), phase: request.kind === 'dates' ? props.today.dates[request.proposal]?.phaseName ?? '' : '' })
const about = (request: Request): string => (request.kind === 'dates' ? props.today.dates[request.proposal]?.projectName ?? '' : request.title)
const of = (section: Item['section']): Item[] => props.items.filter((item) => item.section === section)
const until = computed(() => (props.today.until === null ? '' : words.day(props.today.until)))
/** "FW-214 waits for HW-88 from Matteo, due today" */
function waiting(id: string): string {
  const others = (props.today.records[id]?.waits ?? []).map((other) => [other.assignee === null ? other.id : t('projects.today.from', { issue: other.id, name: firstNameOf(other.assignee) }), ...(other.due === null ? [] : [t('projects.today.due', { day: words.day(other.due) })])].join(', '))
  return t('projects.today.waitsFor', { issue: id, others: others.join('; ') })
}
</script>

<template>
  <nav class="list" :aria-label="t('projects.today.list')">
    <section v-if="today.requests.length > 0" class="requests">
      <h2 class="ui-visually-hidden">{{ t('projects.today.waitingHead') }}</h2>
      <TransitionGroup name="ui-list" tag="ul">
        <li v-for="item in of('request')" :key="item.key">
          <RouterLink :to="{ query: { item: item.key } }" class="row" :data-row="item.key" :aria-current="item.key === current || undefined" :tabindex="current === undefined || item.key === current ? 0 : -1" @click.capture.prevent.stop="$emit('pick', item.key)">
            <Who :id="item.request!.by" aria-hidden="true" />
            <span class="what"><strong>{{ says(item.request!) }}</strong><span class="title">{{ about(item.request!) }}</span></span>
            <time :datetime="item.request!.at" :title="words.exact(item.request!.at)">{{ words.since(item.request!.at) }}</time>
          </RouterLink>
        </li>
      </TransitionGroup>
    </section>

    <section v-if="today.work.length > 0">
      <h2>{{ t('projects.today.workHead', { day: until }) }}<span class="sum">{{ words.effort(effortOf(today.work)) }}</span></h2>
      <TransitionGroup name="ui-list" tag="ul">
        <li v-for="item in of('work')" :key="item.key">
          <RouterLink :to="{ query: { item: item.key } }" class="row" :data-row="item.key" :aria-current="item.key === current || undefined" :tabindex="current === undefined || item.key === current ? 0 : -1" @click.capture.prevent.stop="$emit('pick', item.key)">
            <Mark kind="status" :value="item.issue!.status" bare />
            <span class="what">{{ item.issue!.title }}</span>
            <span class="end">{{ item.issue!.estimate === null ? t('projects.noEstimate') : words.days(item.issue!.estimate) }}</span>
          </RouterLink>
        </li>
      </TransitionGroup>
    </section>

    <section v-if="today.blocked.length > 0">
      <h2>{{ today.team === null ? t('projects.today.blockedOwn') : t('projects.today.blockedHead', { team: t(`projects.teams.${today.team}`) }) }}</h2>
      <TransitionGroup name="ui-list" tag="ul">
        <li v-for="item in of('blocked')" :key="item.key">
          <RouterLink :to="{ query: { item: item.key } }" class="row" :data-row="item.key" :aria-current="item.key === current || undefined" :tabindex="current === undefined || item.key === current ? 0 : -1" @click.capture.prevent.stop="$emit('pick', item.key)">
            <Mark kind="blocked" value="blocked" bare />
            <span class="what"><span>{{ item.issue!.title }}</span><span class="title"><Said :text="waiting(item.issue!.id)" /></span></span>
          </RouterLink>
        </li>
      </TransitionGroup>
    </section>
  </nav>
</template>

<style scoped>
.list { display: grid; align-content: start; gap: var(--ui-space-6); }
ul { position: relative; display: grid; margin: 0; padding: 0; list-style: none; }
li { width: 100%; }
h2 { display: flex; justify-content: space-between; gap: var(--ui-space-3); margin-block-end: var(--ui-space-2); padding-inline: var(--ui-space-3); font-size: var(--ui-text-md); }
.sum { font-family: var(--ui-font-sans); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); letter-spacing: normal; }
.row {
  display: grid;
  grid-template-columns: 1.75rem minmax(0, 1fr) auto;
  align-items: start;
  gap: var(--ui-space-3);
  min-height: var(--ui-touch-min);
  padding: var(--ui-space-2) var(--ui-space-3);
  border-radius: var(--ui-radius-control);
  color: var(--ui-ink);
  font-size: var(--ui-text-sm);
  text-decoration: none;
}
.requests .row { padding-block: var(--ui-space-3); }
.row > .mark { min-height: 1lh; justify-self: center; }
.what { display: grid; gap: var(--ui-space-1); min-width: 0; overflow-wrap: anywhere; }

strong { font-weight: var(--ui-weight-semibold); }
.title, time, .end { color: var(--ui-muted); }
time, .end { white-space: nowrap; }
.row:focus-visible { outline-offset: calc(var(--ui-space-1) * -1); }
@media (hover: hover) { .row:hover { background: var(--ui-surface-2); } }
.row[aria-current] { background: var(--ui-selected-page); color: var(--ui-on-selected); }
.row[aria-current] :is(.title, time, .end) { color: inherit; }
</style>
