<script setup lang="ts">
// The Desk: whatever needs Maren, in the order it is due, and beside it the one she is deciding on.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../../ui/Page/Page.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useAct } from '../act'
import type { Request } from '../model'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { byDue, wordsOf } from '../rules/desk'
import { useReading, useStore } from '../store'
import DeskEmpty from './DeskEmpty.vue'
import DeskList from './DeskList.vue'
import DeskLoading from './DeskLoading.vue'
import RequestPane from './RequestPane.vue'
import RunPane from './RunPane.vue'
import { useDesk } from './useDesk'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { state } = useStore()
const { act } = useAct()
const { time } = useWords()
const { loading, failed, retry } = useReading()

const panes = useTemplateRef<InstanceType<typeof Panes>>('panes')
/** On a phone the list is one screen and the request the next. */
const single = computed(() => panes.value?.room === 'narrow')
const choice = useDesk(computed(() => !single.value))
const { desk, chosen, choose, search } = choice
const pane = computed<'list' | 'main'>({
  get: () => (single.value && (loading.value || chosen.value === undefined) ? 'list' : 'main'),
  set: (next) => { if (next === 'list' && single.value) void choose(null) },
})
const paused = computed(() => state.value.fleet[0]!.paused)
/** Everything is answered, and nobody asked to see one of the others. */
const clear = computed(() => desk.value.yours.length === 0 && route.query['item'] === undefined && !search.value)

/** Two tabs with two requests are told apart by what stands on them. */
const title = computed(() => {
  const row = route.query['item'] === undefined || loading.value ? undefined : chosen.value
  return [...(row ? [row.request ? wordsOf(row.request, row.request.title) : row.run.title] : []), t('agents.nav.desk')].join(', ')
})

const list = useTemplateRef('list')
/** After a decision the one that is due next comes up, and the focus goes with it; on a phone the list comes back. */
async function goOn(decided: Request): Promise<void> {
  // Somebody may have gone on to another one while the answer was on its way: that one stays.
  if (typeof route.query['item'] === 'string' && route.query['item'] !== decided.id) return
  const { yours } = desk.value
  const next = yours.find((row) => byDue(decided, row.request!) < 0) ?? yours[0]
  await choose(single.value ? null : next?.id ?? null)
  if (next) await list.value?.focus(next.key)
}
useShortcuts(() => t('agents.nav.desk'), () => [
  { keys: 'o', label: t('agents.desk.keys.open'), run: () => { if (chosen.value) void router.push(linkTo('runs.detail', { id: chosen.value.run.id })!) } },
])
</script>

<template>
  <Page width="fill" data-page="desk.list" :data-title="title">
    <EmptyState v-if="failed" page kind="failed" :title="t('agents.desk.failed.title')" :description="t('agents.desk.failed.text')"><template #action><Button @click="retry">{{ t('ui.retry') }}</Button></template></EmptyState>
    <DeskEmpty v-else-if="state.agents.length === 0" />
    <Panes v-else ref="panes" v-model="pane" covers="opened" remember="tillerway.desk" :list="{ label: t('agents.nav.desk'), size: 23, min: 17, max: 32 }" :main="{ label: t('agents.desk.open'), of: chosen?.key, min: 24 }">
      <template #list><DeskList ref="list" :choice="choice" :loading="loading" :single="single" /></template>
      <template #main>
        <DeskLoading v-if="loading" />
        <EmptyState v-else-if="clear" class="clear" kind="all-clear" :title="paused ? t('agents.desk.empty.paused', { time: time(paused.at) }) : t('agents.desk.empty.yours')" :description="paused ? undefined : t('agents.desk.empty.yoursText', { n: desk.working.length }, desk.working.length)">
          <template v-if="paused" #action><Button data-action="resumeFleet" @click="act('resumeFleet', {})">{{ t('agents.desk.empty.resume') }}</Button></template>
        </EmptyState>
        <RequestPane v-else-if="chosen?.request" :key="chosen.id" :row="(chosen as never)" :single="single" @decided="goOn" />
        <RunPane v-else-if="chosen" :key="`run-${chosen.id}`" :row="chosen" :single="single" />
        <!-- The search has found nothing, and the list says so. -->
        <EmptyState v-else class="clear" :title="t('agents.desk.empty.unopened')" />
      </template>
    </Panes>
  </Page>
</template>

<style scoped>
.clear { margin-block: auto; }
</style>
