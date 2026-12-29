<script lang="ts">
export interface Choice { microphone?: string | undefined; pictures: boolean }
</script>
<script setup lang="ts">
// CommentaryStart: what goes along, which microphone, and what was not handed over the last time.
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Checkbox from '../../Checkbox/Checkbox.vue'
import Field from '../../Field/Field.vue'
import Select from '../../Select/Select.vue'
import { formatTime, formatDate } from '../../format'
import { picturable } from './pictures'
import type { State, Trouble } from './recorder'
import { microphones, type Microphone } from './voice'

defineProps<{ state: State }>()
const emit = defineEmits<{ start: [choice: Choice]; handOver: [id: string]; forget: [id: string] }>()
const { t, locale } = useI18n()

const store = 'ui.commentary.choice'
const remembered = (): Partial<Choice> => { try { return JSON.parse(localStorage.getItem(store) ?? '{}') as Partial<Choice> } catch { return {} } }
const kept = remembered()
const pictures = ref(picturable() && kept.pictures !== false)
const found = ref<Microphone[]>([])
const microphone = ref(kept.microphone ?? '')
onMounted(async () => { found.value = await microphones() })
/** One that was unplugged since is no choice. */
const chosen = computed({ get: () => (found.value.some(({ id }) => id === microphone.value) ? microphone.value : ''), set: (id) => { microphone.value = String(id ?? '') } })

function start(): void {
  const choice = { microphone: chosen.value || undefined, pictures: pictures.value }
  try { localStorage.setItem(store, JSON.stringify(choice)) } catch { /* Asked again the next time. */ }
  emit('start', choice)
}
const reasons: Record<Trouble, string> = { 'denied': 'ui.commentaryDenied', 'no-microphone': 'ui.commentaryNoMicrophone', 'no-sound': 'ui.commentaryNoSound', 'no-recorder': 'ui.commentaryNoRecorder', 'gone': 'ui.commentaryGone', 'failed': 'ui.commentaryFailed', 'kept': 'ui.commentaryKept' }
</script>

<template>
  <form class="ui-commentary-start" @submit.prevent="start">
    <p>{{ t('ui.commentaryHow') }}</p>
    <div v-for="head in state.left" :key="head.id" class="ui-commentary-start__left">
      <p>{{ t('ui.commentaryLeft', { date: formatDate(head.startedAt, locale), time: formatTime(head.startedAt, locale) }) }}</p>
      <Button size="sm" @click="emit('handOver', head.id)">{{ t('ui.commentaryHandOver') }}</Button>
      <Button size="sm" variant="ghost" @click="emit('forget', head.id)">{{ t('ui.delete') }}</Button>
    </div>
    <Field v-if="found.length > 1" v-slot="field" :label="t('ui.commentaryMicrophone')">
      <Select v-bind="field" v-model="chosen" name="microphone" size="sm" :options="[{ value: '', label: t('ui.commentaryUsual') }, ...found.map(({ id, name }) => ({ value: id, label: name }))]" />
    </Field>
    <Checkbox v-if="picturable()" v-model="pictures" name="pictures" :label="t('ui.commentaryPictures')" :description="t('ui.commentaryPicturesHint')" />
    <p v-if="state.trouble" class="ui-commentary-start__trouble" role="alert">{{ t(reasons[state.trouble]) }}</p>
    <Button type="submit" variant="primary" block data-action="startCommentary" :loading="state.phase === 'starting'">{{ t('ui.commentaryStart') }}</Button>
  </form>
</template>

<style scoped>
.ui-commentary-start { display: grid; gap: var(--ui-space-4); max-inline-size: 20rem; font-size: var(--ui-text-sm); }
.ui-commentary-start > p:first-child { color: var(--ui-ink-2); }
.ui-commentary-start__left { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); padding: var(--ui-space-3); border-radius: var(--ui-radius-control); background: var(--ui-surface-2); }
.ui-commentary-start__left > p { flex: 1 1 100%; }
.ui-commentary-start__trouble { color: var(--ui-danger); }
</style>
