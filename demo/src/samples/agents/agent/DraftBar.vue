<script setup lang="ts">
// How far a draft is from going live: what it changes, whether exactly this has been tested, and the one
// next step. Nothing goes live from a switch.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import Menu from '../../../../../ui/Menu/Menu.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import Sheet from '../../../../../ui/Sheet/Sheet.vue'
import { useAct, type Refused } from '../act'
import PublishDialog from '../parts/PublishDialog.vue'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { useTesting } from '../tests/useTesting'
import ChangeList from './ChangeList.vue'
import { useChangeWords } from './changeWords'
import type { OpenAgent } from './useAgent'

const props = defineProps<{ open: OpenAgent }>()
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { act } = useAct()
const { run, busy } = useTesting()
const { time, euro } = useWords()
const { sidesOf } = useChangeWords()
const { agent, changes, set, stand, test, verdict, testPrice } = props.open
const refused = ref<Refused | null>(null)
const seeing = ref(false)
const publishing = ref(false)

const draft = computed(() => agent.value?.draft ?? null)
const about = computed(() => {
  switch (stand.value) {
    case 'running': return t('agents.agent.draftBar.running')
    case 'tested': return t('agents.agent.draftBar.tested', { time: time(test.value!.startedAt), n: verdict.value!.right, of: verdict.value!.tested })
    case 'changed': return t('agents.agent.draftBar.changed', { time: time(test.value!.startedAt) })
    case 'free': return t('agents.agent.draftBar.free')
    default: return t('agents.agent.draftBar.untested')
  }
})
const toTest = computed(() => (set.value === undefined ? undefined : linkTo('tests.detail', { id: set.value.id })))
async function testIt(): Promise<void> {
  const here = route.fullPath
  refused.value = await run(set.value!.id)
  if (refused.value === null && toTest.value && route.fullPath === here) await router.push(toTest.value)
}
/** One that was never live is gone with its draft. */
const discardLabel = computed(() => t(agent.value?.live === 0 ? 'agents.agent.draftBar.remove' : 'agents.agent.draftBar.discard'))
async function discard(): Promise<void> {
  const { id } = agent.value!
  refused.value = await act('discardDraft', { agent: id })
  if (refused.value === null && agent.value === undefined) await router.replace(linkTo('agents')!)
}
</script>

<template>
  <Transition name="draft">
    <PaneFoot v-if="draft" class="draft">
      <p class="about" :role="refused ? 'alert' : 'status'"><strong>{{ t('agents.agent.draftBar.title', { version: draft.version, n: changes.length }, changes.length) }}</strong> <span :data-refused="refused !== null || undefined">{{ refused?.text ?? about }}</span></p>
      <div class="acts">
        <Button class="aside" variant="ghost" @click="seeing = true">{{ t('agents.agent.draftBar.see') }}</Button>
        <Button class="aside" variant="ghost" data-action="discardDraft" @click="discard">{{ discardLabel }}</Button>
        <Menu class="folded" :label="t('agents.agent.draftBar.more')" :items="[{ label: t('agents.agent.draftBar.see'), icon: 'file-diff', run: () => { seeing = true } }, { label: discardLabel, icon: 'undo-2', action: 'discardDraft', run: () => void discard() }]" />
        <Button v-if="stand === 'running' || stand === 'tested'" :variant="stand === 'running' ? 'primary' : 'secondary'" :to="toTest!" data-link="test">{{ t('agents.agent.draftBar.toTest') }}</Button>
        <Button v-if="stand === 'tested' || stand === 'free'" variant="primary" @click="publishing = true">{{ t('agents.agent.publish.open', { n: draft.version }) }}</Button>
        <Button v-else-if="stand !== 'running'" variant="primary" data-action="runTest" :loading="busy" @click="testIt">{{ t('agents.agent.draftBar.test', { cost: euro(testPrice) }) }}</Button>
      </div>
      <Sheet v-model="seeing" size="lg" :title="t('agents.agent.draftBar.title', { version: draft.version, n: changes.length }, changes.length)" :description="agent!.name"><ChangeList :changes="changes" v-bind="sidesOf(agent!)" /></Sheet>
      <PublishDialog v-model="publishing" :agent="agent!.id" />
    </PaneFoot>
  </Transition>
</template>

<style scoped>
.draft { justify-content: space-between; animation: rise var(--ui-duration) var(--ui-ease-out) backwards; }
.draft-leave-active { transition: opacity var(--ui-duration-fast) var(--ui-ease-out), translate var(--ui-duration-fast) var(--ui-ease-out); }
.draft-leave-to { opacity: 0; translate: 0 var(--ui-travel-sm); }
@keyframes rise { from { transform: translateY(calc(var(--ui-travel) * var(--ui-moves))); opacity: 0; } }
.about { margin: 0; flex: 1 1 16rem; min-inline-size: 0; font-size: var(--ui-text-sm); color: var(--ui-ink-2); font-variant-numeric: tabular-nums; }
strong { display: block; color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
[data-refused] { color: var(--ui-danger); }
.acts { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
.folded { display: none; }
/* On a phone the bar holds the one step; the rest is behind its menu. */
@container ui-pane (width < 36rem) {
  .acts { flex: 1 1 100%; }
  .acts > .aside { display: none; }
  .folded { display: inline-flex; }
  .acts > :last-child { flex: 1; }
}
</style>
