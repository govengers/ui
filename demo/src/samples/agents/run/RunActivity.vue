<script setup lang="ts">
// What a run did and is doing, the oldest first, with a word to it at the end; beside it its plan and what it has changed.
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import Activity from '../../../../../ui/blocks/Activity/Activity.vue'
import type { Run } from '../model'
import { goesOnIn, hears, isWorking, isYours } from '../rules/runs'
import { isKept, stepsOf } from '../rules/trace'
import { useStore } from '../store'
import FileLines from './FileLines.vue'
import OutputLines from './OutputLines.vue'
import RunAct from './RunAct.vue'
import RunFiles from './RunFiles.vue'
import RunPlan from './RunPlan.vue'
import TellBox from './TellBox.vue'
import ToldLine from './ToldLine.vue'
import type { RunEntry } from './entries'
import { useFollow } from './follow'
import { useEntries } from './useEntries'
import { useRetry } from './useRetry'

const props = defineProps<{ run: Run; loading: boolean }>()
const { t } = useI18n()
const route = useRoute()
const { retry: tryFrom } = useRetry()
const { state } = useStore()

const works = computed(() => isWorking(props.run))
const entries = useEntries(() => props.run)
/** Where trying again makes sense: at the last thing that went wrong, as long as neither the run itself nor somebody else has done it since. */
const lastFailure = computed(() => {
  if (works.value || goesOnIn(state.value, props.run.id).length > 0) return undefined
  const steps = stepsOf(state.value, props.run)
  const failed = steps.filter((step) => step.state === 'failed').at(-1)
  return failed === undefined || steps.slice(steps.indexOf(failed)).some((step) => step.state === 'done' && step.doing === failed.doing) ? undefined : failed.id
})
const refused = ref('')
async function retry(step: string): Promise<void> { refused.value = (await tryFrom(props.run.id, step))?.text ?? '' }

/** A word to it, as long as it reads one. When it is over while somebody writes, their words stay, and sending says why it cannot. */
const listens = computed(() => hears(state.value, props.run))
const words = ref('')
const kept = ref(false)
watch(listens, (now) => { kept.value = !now && words.value.trim() !== '' })

const pane = ref<'main' | 'side'>('main')
const counted = computed(() => props.run.plan.filter((step) => step.state !== 'dropped'))
const done = computed(() => counted.value.filter((step) => step.state === 'done').length)
/** What it does now says the line over it; on a phone the bar of the plan says how far it is and what comes, or where it stands and for whom. */
const ahead = computed(() => {
  const { plan, state: now } = props.run
  const stands = plan.find((step) => step.state === 'doing')?.text
  if (stands !== undefined && isYours(props.run)) return t('agents.run.planYours', { step: stands })
  if (stands !== undefined && now === 'stopped') return t('agents.run.planStopped', { step: stands })
  const next = plan.find((step) => step.state === 'open')?.text
  return next === undefined || !works.value ? undefined : t('agents.run.planNext', { step: next })
})
const hasSide = computed(() => props.run.plan.length + props.run.files.length > 0)

/** One that is asked for by its address may be an old one: then all of them stand there. */
const limit = computed(() => (route.query['step'] === undefined ? 14 : entries.value.length))
const story = useTemplateRef<HTMLElement>('story')
const tell = useTemplateRef<InstanceType<typeof TellBox>>('tell')
useFollow(story, { starts: () => works.value && route.query['step'] === undefined, under: () => tell.value?.$el })
/** From the trace, or from a link: the step that is meant stands open. */
async function showStep(): Promise<void> {
  const step = route.query['step']
  if (typeof step !== 'string' || props.loading) return
  await nextTick()
  const entry = story.value?.querySelector<HTMLElement>(`[data-entry="${CSS.escape(step)}"]`)
  entry?.querySelector('details')?.setAttribute('open', '')
  entry?.scrollIntoView({ block: 'center' })
}
onMounted(showStep)
watch(() => [route.query['step'], props.loading], showStep)

/** From entry to entry, over those that have something behind them; Enter opens it. */
function go(by: 1 | -1): void {
  const all = [...story.value?.querySelectorAll<HTMLElement>('[data-entry] summary') ?? []]
  const at = all.indexOf(document.activeElement as HTMLElement)
  const next = all[at < 0 ? (by > 0 ? 0 : all.length - 1) : Math.min(all.length - 1, Math.max(0, at + by))]
  next?.focus()
  next?.closest('[data-entry]')?.scrollIntoView({ block: 'nearest' })
}
useShortcuts(() => t('agents.run.activity'), () => [
  { keys: 'j', label: t('agents.run.keys.next'), run: () => go(1), repeat: true },
  { keys: 'k', label: t('agents.run.keys.previous'), run: () => go(-1), repeat: true },
])
</script>

<template>
  <Panes v-model="pane" :main="{ label: t('agents.run.activity'), min: 26 }" :side="{ label: t(run.plan.length > 0 ? 'agents.desk.run.plan' : 'agents.run.files'), size: 20, min: 16, max: 28 }" covers="opened" remember="agents.run">
    <template #main="{ room }">
      <PaneHead v-if="room === 'narrow' && hasSide" :title="t('agents.run.planAt', { done, of: counted.length })" v-bind="ahead === undefined ? {} : { subtitle: ahead }" />
      <div ref="story" class="story">
        <p v-if="refused" class="refused" role="alert">{{ refused }}</p>
        <Activity class="log" :entries="loading ? [] : entries" :loading="loading" :limit="limit" :label="t('agents.desk.run.so')">
          <template #text="{ entry }"><span :class="{ back: !entry.by }">{{ entry.text }}</span></template>
          <template #detail="{ entry }">
            <FileLines v-if="(entry as RunEntry).files?.length" :files="(entry as RunEntry).files!" />
            <OutputLines v-else :lines="(entry as RunEntry).output!" :label="entry.detail!.label" :tail="entry.running || entry.tone === 'danger'" />
          </template>
          <template #end="{ entry }"><Button v-if="entry.id === lastFailure" size="sm" data-action="retryFrom" @click="retry(entry.id)">{{ t('agents.run.retry') }}</Button></template>
        </Activity>
        <p v-if="!loading && !isKept(state, run)" class="gone">{{ t('agents.trace.gone') }}</p>
      </div>
      <PaneFoot v-if="(listens || kept || run.told) && !loading"><TellBox v-if="listens || kept" ref="tell" v-model="words" :run="run" /><ToldLine v-else :run="run" /></PaneFoot>
    </template>
    <template v-if="hasSide" #side="{ room }">
      <!-- It covers the header: what one can do about the run comes along. -->
      <PaneHead v-if="room === 'narrow'" :title="run.title"><template #actions><RunAct v-if="!loading" :run="run" @refused="(why) => { refused = why }" /></template></PaneHead>
      <div class="side">
        <p v-if="room === 'narrow' && refused" class="refused" role="alert">{{ refused }}</p>
        <RunPlan v-if="run.plan.length > 0" :run="run" :loading="loading" />
        <RunFiles v-if="run.files.length > 0 && !loading" :files="run.files" :title="run.title" />
      </div>
    </template>
  </Panes>
</template>

<style scoped>
.story { flex: 1; display: grid; align-content: start; gap: var(--ui-space-4); }
/* One right edge with the field under it. */
.story > .log { max-inline-size: var(--ui-content-max); }
.side { display: grid; gap: var(--ui-space-8); }
.back { color: var(--ui-muted); overflow-wrap: anywhere; }
.gone { margin: 0; max-inline-size: var(--ui-content-max); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.refused { margin: 0; color: var(--ui-danger); }
</style>
