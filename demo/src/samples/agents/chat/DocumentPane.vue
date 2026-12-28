<script setup lang="ts">
// A document an agent wrote: any of its versions, two of them beside each other, and below it the field
// for what is to be different. A notice is sent from here, which is a request on the Desk.
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import Chart from '../../../../../ui/Chart/Chart.vue'
import CopyButton from '../../../../../ui/CopyButton/CopyButton.vue'
import Menu, { type MenuEntry } from '../../../../../ui/Menu/Menu.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import ValuePicker from '../../../../../ui/ValuePicker/ValuePicker.vue'
import Composer from '../../../../../ui/blocks/Composer/Composer.vue'
import type { ComposerChip, ComposerTrigger } from '../../../../../ui/blocks/Composer/composer'
import Diff from '../../../../../ui/blocks/Diff/Diff.vue'
import { accepted, useAct } from '../act'
import type { Thread } from '../model'
import { useWords } from '../parts/words'
import { isAnswering, isMine, sendOf } from '../rules/chat'
import { compareTables } from '../rules/compareTables'
import { blocksOf, plainOf, pointsOf } from '../rules/documents'
import { exampleFor } from '../rules/revise'
import { riskSum } from '../data/saturday'
import { get } from '../rules/tables'
import { useStore } from '../store'
import DocumentTabs from './DocumentTabs.vue'
import DocumentText from './DocumentText.vue'
import SentNote from './SentNote.vue'
import TableChanges from './TableChanges.vue'
import type { Chat, Opened } from './useChat'

const props = defineProps<{ opened: Extract<Opened, { kind: 'document' }>; thread: Thread; chat: Chat; /** Nothing stands beside it: it heads the page. */ alone: boolean }>()
const { t } = useI18n()
const router = useRouter()
const { state, lostSince } = useStore()
const { act } = useAct()
const { name, when, price } = useWords()

const doc = computed(() => props.opened.doc)
const version = computed(() => props.opened.version)
const isNewest = computed(() => version.value.n === doc.value.versions.at(-1)!.n)
const before = computed(() => doc.value.versions[version.value.n - 2])
const mine = computed(() => isMine(state.value, props.thread))
const answering = computed(() => isAnswering(state.value, props.thread.id))
const agent = computed(() => get(state.value, 'agents', props.thread.agent))
const versionName = (n: number): string => t('agents.chat.document.version', { n })
const picked = computed({ get: () => version.value.n, set: (n) => { void router.replace(props.chat.toDocument(doc.value.id, n, props.opened.compare)) } })
const versions = computed(() => [...doc.value.versions].reverse().map(({ n, what, at, by }) => ({ value: n, label: versionName(n), note: `${what}, ${name(by)}, ${when(at)}` })))
/** A table is compared as a table, everything else as a text. */
const table = computed(() => (props.opened.compare && before.value ? compareTables(before.value.markdown, version.value.markdown) : null))
const compare = (on: boolean): void => { void router.replace(props.chat.toDocument(doc.value.id, version.value.n, on)) }

function download(): void {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([version.value.markdown], { type: 'text/markdown' }))
  link.download = `${doc.value.title.replace(/[^\p{L}\d]+/gu, ' ').trim()}, ${versionName(version.value.n)}.md`
  link.click()
  URL.revokeObjectURL(link.href)
}
const problem = ref<string>()
const run = async (call: ReturnType<typeof act>): Promise<void> => { problem.value = (await call)?.text }
/** The way to the Desk takes the place of the button, and the focus. */
const sent = useTemplateRef<InstanceType<typeof SentNote>>('sent')
async function ask(): Promise<void> {
  await run(act('requestSend', { document: doc.value.id }))
  await nextTick()
  if (!problem.value) sent.value?.focus()
}
const menu = computed<MenuEntry[]>(() => [
  { label: t('agents.chat.document.download'), icon: 'download', run: download },
  ...(mine.value && !isNewest.value ? [{ label: t('agents.chat.document.take', { n: version.value.n }), icon: 'undo-2' as const, action: 'takeVersion', run: async () => { await run(act('takeVersion', { document: doc.value.id, version: version.value.n })); if (!problem.value) picked.value = doc.value.versions.at(-1)!.n } }] : []),
])

// ---- what is to be different ----
const chips = ref<readonly ComposerChip[]>([])
const field = useTemplateRef<InstanceType<typeof Composer>>('field')
function pick(passage: string): void {
  chips.value = [{ id: passage, label: passage.replace(/\s+/g, ' '), icon: 'quote' }]
  field.value?.focus()
}
/** Without a pointer a passage is taken from this list. */
const passages = computed<ComposerTrigger[]>(() => [{ sign: '@', label: t('agents.chat.document.passage'), icon: 'quote', options: version.value.markdown.split(/\n{2,}/).map(plainOf).filter((part) => part !== '' && !part.startsWith('|') && part !== '---').map((part) => ({ value: part, label: part, run: () => pick(part) })) }])
const wish = ({ text, chips: [passage] }: { text: string; chips: readonly ComposerChip[] }): Promise<void> => accepted(act('reviseDocument', { document: doc.value.id, wish: text, ...(passage ? { passage: passage.id } : {}) }))
const placeholder = computed(() => t(`agents.chat.document.wish.${exampleFor(doc.value) ?? 'any'}`))

// ---- sending ----
const request = computed(() => sendOf(state.value, doc.value.id))
const canSend = computed(() => mine.value && doc.value.kind === 'notice' && isNewest.value && request.value?.state !== 'pending' && request.value?.state !== 'approved')
const points = computed(() => (doc.value.kind === 'fuel' ? pointsOf(version.value.markdown) : []))
</script>

<template>
  <PaneHead :level="alone ? 1 : 2" :title="doc.title" :subtitle="doc.versions.length > 1 ? t('agents.chat.document.by', { what: version.what, name: name(version.by), when: when(version.at) }) : `${name(version.by)}, ${when(version.at)}`">
    <template #actions><CopyButton :value="version.markdown" :label="t('agents.chat.document.copy')" icon-only size="md" /><Menu :items="menu" :label="t('agents.chat.document.menu')" /></template>
  </PaneHead>
  <DocumentTabs :chat="chat" :thread="thread" />
  <div v-if="doc.versions.length > 1" class="versions">
    <ValuePicker v-model="picked" outline :label="t('agents.chat.document.versionOf', { title: doc.title })" :options="versions" />
    <Button v-if="before" size="sm" variant="ghost" :aria-pressed="opened.compare" @click="compare(!opened.compare)">{{ t('agents.chat.document.compare', { n: before.n }) }}</Button>
  </div>
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  <TableChanges v-if="table" :table="table" :label="t('agents.chat.document.compared', { title: doc.title, before: before!.n, after: version.n })" />
  <Diff v-else-if="opened.compare && before" :before="blocksOf(before.markdown)" :after="blocksOf(version.markdown)" :before-label="versionName(before.n)" :after-label="versionName(version.n)" layout="unified" :list="false" />
  <template v-else>
    <Chart v-if="points.length > 1" class="chart" type="line" fit :label="doc.title" :categories="points.map(({ label }) => ({ key: label, label, short: label.slice(0, 3) }))" :series="[{ key: 'price', label: t('agents.chat.document.price'), values: points.map(({ value }) => value) }]" :format="price" size="sm" :by="t('agents.chat.document.month')" />
    <DocumentText :version="version" :level="alone ? 2 : 3" :before="before" :picks="mine && isNewest" @pick="pick" />
  </template>
  <PaneFoot v-if="mine" class="foot">
    <!-- In the place of the button that asked for it. -->
    <SentNote v-if="request" ref="sent" class="sent" :request="request" />
    <template v-if="canSend"><Button data-action="requestSend" :disabled="answering" @click="ask">{{ t('agents.chat.document.send', { n: riskSum('bookings') }) }}</Button><span>{{ t('agents.chat.document.sendFirst') }}</span></template>
    <Composer
      v-if="isNewest" ref="field" v-model:chips="chips" class="wish" name="wish" :label="placeholder" :send="wish" action="reviseDocument" :answering="answering" :stop="() => act('cancelAnswer', { thread: thread.id })" stop-action="cancelAnswer" :offline="lostSince !== null"
      :triggers="doc.kind === 'notice' || doc.kind === 'text' ? passages : []" :draft-key="`tillerway.${doc.id}`" :closed="agent.paused === null ? undefined : t('agents.chat.document.paused', { name: agent.name })"
    />
    <p v-else>{{ t('agents.chat.document.old', { n: version.n }) }}<Button size="sm" @click="picked = doc.versions.at(-1)!.n">{{ t('agents.chat.document.newest') }}</Button></p>
  </PaneFoot>
</template>

<style scoped>
.versions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); margin-block-end: var(--ui-space-4); }
.chart { margin-block-end: var(--ui-space-4); }
.sent { flex: 1 1 100%; }
.problem { color: var(--ui-danger); font-size: var(--ui-text-sm); }
.wish { flex: 1 1 100%; min-inline-size: 0; }
.foot > :is(p:not(.sent), span) { margin: 0; color: var(--ui-muted); }
.foot > p:not(.sent) { flex: 1; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-2); }
</style>
