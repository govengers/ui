<script setup lang="ts">
// The Desk: whatever needs Maren, in the order it is due, and beside it the one she is deciding on.
import { computed, onScopeDispose, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import Page from '../../../../../ui/Page/Page.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useAct } from '../act'
import type { Request } from '../model'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { byDue } from '../rules/desk'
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

// Side by side from a tablet on; on a phone the list is one screen and the request the next.
const media = matchMedia('(min-width: 48rem)')
const wide = ref(media.matches)
const onWidth = (): void => { wide.value = media.matches }
media.addEventListener('change', onWidth)
onScopeDispose(() => media.removeEventListener('change', onWidth))

const choice = useDesk(wide)
const { desk, rows, chosen, search, choose } = choice
const list = useTemplateRef('list')
const alone = computed(() => !wide.value && chosen.value !== undefined)
/** Nothing to choose from: the reason stands alone, without an empty pane beside it. */
const nothing = computed(() => failed.value || (!loading.value && rows.value.length === 0 && chosen.value === undefined))
const paused = computed(() => state.value.fleet[0]!.paused)

/** After a decision the one that is due next comes up, and the focus goes with it; on a phone the list comes back. */
async function goOn(decided: Request): Promise<void> {
  const { yours } = desk.value
  const next = yours.find((row) => byDue(decided, row.request!) < 0) ?? yours[0]
  if (wide.value) await choose(next?.id ?? null)
  else await router.push(choice.to(null))
  if (next) await list.value?.focus(next.id)
}
function step(by: 1 | -1): void {
  const at = rows.value.findIndex((row) => row.id === chosen.value?.id)
  const next = rows.value[Math.min(rows.value.length - 1, Math.max(0, at + by))]
  if (next === undefined) return
  void choose(next.id).then(() => list.value?.focus(next.id))
}
const find = useTemplateRef<InstanceType<typeof Input>>('find')
useShortcuts(() => t('agents.nav.desk'), () => [
  { keys: ['j', 'arrowdown'], label: t('agents.desk.keys.next'), run: () => step(1), repeat: true },
  { keys: ['k', 'arrowup'], label: t('agents.desk.keys.previous'), run: () => step(-1), repeat: true },
  { keys: 'o', label: t('agents.desk.keys.open'), run: () => { if (chosen.value) void router.push(linkTo('runs.detail', { id: chosen.value.run.id })!) } },
  { keys: '/', label: t('agents.desk.keys.find'), run: () => find.value?.focus() },
])
</script>

<template>
  <Page width="fill" class="desk" data-page="desk.list" :data-nothing="nothing || undefined">
    <div class="panes">
      <div v-show="!alone" class="left">
        <header>
          <h1>{{ t('agents.nav.desk') }}</h1>
          <Input v-if="!failed && (rows.length > 0 || search)" ref="find" v-model="search" type="search" name="find" size="sm" :aria-label="t('agents.desk.find')" :placeholder="t('agents.desk.find')"><template #prefix><Icon name="search" size="sm" /></template></Input>
        </header>
        <DeskLoading v-if="loading" part="list" />
        <EmptyState v-else-if="failed" kind="failed" :title="t('agents.desk.failed.title')" :description="t('agents.desk.failed.text')"><template #action><Button @click="retry">{{ t('agents.desk.failed.retry') }}</Button></template></EmptyState>
        <EmptyState v-else-if="rows.length === 0 && search" :query="search"><template #action><Button @click="search = ''">{{ t('agents.desk.empty.clear') }}</Button></template></EmptyState>
        <DeskEmpty v-else-if="rows.length === 0" />
        <DeskList v-else ref="list" :choice="choice" :beside="wide" />
      </div>
      <div v-if="!nothing && (wide || alone)" class="right">
        <Button v-if="alone" class="back" variant="ghost" :to="choice.to(null)"><template #icon><Icon name="arrow-left" /></template>{{ t('agents.desk.back') }}</Button>
        <DeskLoading v-if="loading" part="request" />
        <EmptyState v-else-if="desk.yours.length === 0 && route.query['item'] === undefined && rows.length > 0 && !search" class="clear" kind="all-clear" :title="paused ? t('agents.desk.empty.paused', { time: time(paused.at) }) : t('agents.desk.empty.yours')" :description="paused ? undefined : t('agents.desk.empty.yoursText', { n: desk.working.length }, desk.working.length)">
          <template v-if="paused" #action><Button data-action="resumeFleet" @click="act('resumeFleet', {})">{{ t('agents.desk.empty.resume') }}</Button></template>
        </EmptyState>
        <RequestPane v-else-if="chosen?.request" :key="chosen.id" :row="(chosen as never)" :heading="alone ? 'h1' : 'h2'" @decided="goOn" />
        <RunPane v-else-if="chosen" :key="`run-${chosen.id}`" :row="chosen" :heading="alone ? 'h1' : 'h2'" />
      </div>
    </div>
  </Page>
</template>

<style scoped>
.desk { --ui-page-p: 0px; --desk-gutter: var(--ui-space-8); }
.panes { display: grid; grid-template-columns: 24rem minmax(0, 1fr); min-block-size: 0; }
.panes > * { min-block-size: 0; min-inline-size: 0; }
.left { display: flex; flex-direction: column; overflow: auto; overscroll-behavior: contain; border-inline-end: var(--ui-border-width) solid var(--ui-divider); --ui-sticky-top: 0px; --ui-sticky-bottom: 0px; }
.right { display: flex; flex-direction: column; background: var(--ui-surface); --ui-sticky-top: 0px; --ui-sticky-bottom: 0px; }
.right > article { flex: 1; }
.left > header { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-6); padding: var(--ui-space-4) var(--ui-space-4) 0; }
h1 { margin: 0; font-family: var(--ui-font-display); font-size: var(--ui-text-xl); font-weight: var(--ui-weight-display); letter-spacing: var(--ui-tracking-display); }
.left > header > :not(h1) { flex: 0 1 13rem; min-inline-size: 0; }
[data-nothing] .panes { grid-template-columns: minmax(0, 1fr); }
[data-nothing] .left { border: 0; }
.left > .ui-empty-state { padding: var(--ui-space-6) var(--ui-space-4); }
.clear { padding: var(--ui-space-8) var(--desk-gutter); }
.back { align-self: flex-start; margin: var(--ui-space-2) var(--ui-space-2) calc(-1 * var(--ui-space-3)); }
@media (max-width: 80rem) { .panes { grid-template-columns: 22rem minmax(0, 1fr); } .desk { --desk-gutter: var(--ui-space-6); } }
@media (max-width: 64rem) { .panes { grid-template-columns: 19rem minmax(0, 1fr); } .desk { --desk-gutter: var(--ui-space-5); } }
@media (max-width: 47.99rem) { .panes { grid-template-columns: minmax(0, 1fr); } .desk { --desk-gutter: var(--ui-space-4); } .left { border: 0; } }
</style>
