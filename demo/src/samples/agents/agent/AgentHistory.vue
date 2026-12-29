<script setup lang="ts">
// What has happened to the agent: its versions with what each changed, who did what to it, and what people
// did with its requests. An old version comes back as a draft, never at once.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Activity from '../../../../../ui/blocks/Activity/Activity.vue'
import type { ActivityEntry } from '../../../../../ui/blocks/Activity/activity'
import { useAct } from '../act'
import type { Agent, Id, Version } from '../model'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { changesBetween } from '../rules/changes'
import { wordsOf } from '../rules/desk'
import { get } from '../rules/tables'
import { useStore } from '../store'
import ChangeList from './ChangeList.vue'

const props = defineProps<{ agent: Agent }>()
const { t } = useI18n()
const { state } = useStore()
const { act } = useAct()
const { name } = useWords()
/** Which version did not come back, and why: it is said in its own line, so that no other one comes under the pointer. */
const refused = ref<{ of: Id; text: string } | null>(null)

interface Entry extends ActivityEntry { version?: Version; former?: Version | undefined }
const iso = (at: number): string => new Date(at).toISOString()
const versions = computed(() => state.value.versions.filter((each) => each.agent === props.agent.id).sort((left, right) => right.number - left.number))
const entries = computed<Entry[]>(() => [
  ...versions.value.map((version, at): Entry => {
    const former = versions.value[at + 1]
    return {
      id: version.id, at: iso(version.at), by: name(version.by), what: t('agents.agent.history.version', { n: version.number, object: '{object}' }), text: refused.value?.of === version.id ? refused.value.text : version.note, icon: 'git-merge', version, former,
      ...(version.number === props.agent.live ? { tone: 'success' as const, result: t('agents.agent.history.live') } : {}),
      ...(former && changesBetween(former.setup, version.setup).length > 0 ? { detail: { label: t('agents.agent.history.compare', { n: former.number }) } } : {}),
    }
  }),
  // The line that puts a version live is told by the version.
  ...state.value.entries.filter((entry) => entry.agent === props.agent.id && entry.run === null && !entry.text.startsWith('Put version')).map((entry): Entry => ({ id: entry.id, at: iso(entry.at), by: name(entry.by), what: entry.text.charAt(0).toLowerCase() + entry.text.slice(1) })),
  ...state.value.requests.filter((request) => request.decidedAt !== null && get(state.value, 'runs', request.run).agent === props.agent.id).map((request): Entry => ({
    id: request.id, at: iso(request.decidedAt!), by: name(request.decidedBy), what: t(`agents.agent.history.${request.state}`, { object: '{object}' }), object: { label: wordsOf(request, request.title), to: linkTo('runs.detail', { id: request.run })! },
    ...(request.reason === null ? {} : { text: request.reason }),
  })),
])
async function restore({ id: of }: Version): Promise<void> {
  const why = await act('restoreVersion', { agent: props.agent.id, version: of })
  refused.value = why && { of, text: why.text }
}
</script>

<template>
  <div>
    <Activity :entries="entries" order="newest" :limit="12" :label="t('agents.agent.tab.history')">
      <template #text="{ entry }"><span v-if="entry.id === refused?.of" class="said refused" role="alert">{{ entry.text }}</span><span v-else class="said">{{ entry.text }}</span></template>
      <template #detail="{ entry }"><ChangeList v-if="(entry as Entry).former" :changes="changesBetween((entry as Entry).former!.setup, (entry as Entry).version!.setup)" :before="t('agents.agent.version', { n: (entry as Entry).former!.number })" :after="t('agents.agent.version', { n: (entry as Entry).version!.number })" /></template>
      <template #end="{ entry }"><Button v-if="(entry as Entry).version && (entry as Entry).version!.number !== agent.live" size="sm" variant="ghost" data-action="restoreVersion" @click="restore((entry as Entry).version!)">{{ agent.draft === null ? t('agents.agent.history.restore') : t('agents.agent.history.instead', { n: agent.draft.version }) }}</Button></template>
      <template #empty>{{ t('agents.agent.history.empty') }}</template>
    </Activity>
  </div>
</template>

<style scoped>
.said { white-space: pre-line; }
.refused { color: var(--ui-danger); }
</style>
