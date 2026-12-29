<script setup lang="ts">
// The talk beside its conversation: who is in it and who speaks, the file everybody looks at, and notes that
// stay when it is over. Its bar stands at the foot meanwhile, and nowhere else. No sound, camera or screen is used.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Avatar from '../../../../../ui/Avatar/Avatar.vue'
import Button from '../../../../../ui/Button/Button.vue'
import { useConfirm } from '../../../../../ui/Dialog/confirm'
import Field from '../../../../../ui/Field/Field.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Menu, { type MenuItem } from '../../../../../ui/Menu/Menu.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { useAct } from '../act'
import { inviteToHuddle, saveHuddleNotes, shareInHuddle } from '../commands/huddle'
import { strangersTo } from '../derive/files'
import { isChannel, personOf } from '../derive/places'
import { peopleOf } from '../derive/search'
import { state } from '../state'
import { useTalking } from '../talking'
import type { Id } from '../types'
import { useWords } from '../words'
import FilePicture from './FilePicture.vue'
import FilesLarge from './FilesLarge.vue'
import HuddleBar from './HuddleBar.vue'
import PickFile from './PickFile.vue'
import { useReaders } from './recipients'

const emit = defineEmits<{ /** Into the field of the conversation. */ write: [] }>()
const { t, locale } = useI18n()
const words = useWords()
const { ask, quietly } = useAct()
const confirm = useConfirm()
const readers = useReaders()
const talking = useTalking()
const { talk, speaker } = talking

/** Everybody who is in it, who is called, and who did not come. */
const people = computed(() => {
  const one = talk.value
  if (one === undefined) return []
  const at = state.conversations[one.id]
  const called = one.state === 'calling' && at?.kind === 'direct' ? at.people : one.invited ?? []
  const row = (id: Id, is?: 'speaks' | 'muted' | 'rings' | 'missed') => ({ id, name: id === state.me ? words.who(id) : personOf(state, id).name, face: personOf(state, id).name, is })
  return [
    ...one.people.filter((id) => id !== state.me).map((id) => row(id, speaker.value === id ? 'speaks' : undefined)),
    row(state.me, one.muted ? 'muted' : speaker.value === state.me ? 'speaks' : undefined),
    ...called.map((id) => row(id, 'rings')),
    ...(one.missed ?? []).map((id) => row(id, 'missed')),
  ]
})
const invitable = computed<MenuItem[]>(() => peopleOf(state).filter(({ id }) => id !== state.me && !talk.value?.people.includes(id) && !talk.value?.invited?.includes(id))
  .sort((one, other) => Number(other.presence === 'online') - Number(one.presence === 'online'))
  .map(({ id, name, status, presence }) => ({ label: name, hint: status ?? t(`ui.${presence}`), action: 'inviteToHuddle', run: () => void invite(id) })))

const file = computed(() => (talk.value?.file === undefined ? undefined : state.files[talk.value.file]))
const shows = computed(() => file.value && t(talk.value?.fileBy === state.me ? 'chat.huddle.youShow' : 'chat.huddle.shown', { name: words.short(talk.value?.fileBy ?? state.me), file: file.value.name }))
const picking = ref(false)
const large = ref<Id>()
/** A file of a private channel is not shown to somebody outside it without a word, as it is not sent there either. In a channel all its members find it with the huddle, also those who are not in it. */
async function share(id: Id): Promise<void> {
  const show = (): unknown => ask(() => shareInHuddle({ file: id }))
  const { id: room = '', people = [], invited = [] } = talk.value ?? {}
  const at = state.conversations[room]
  const lets = strangersTo(state, id, [...people, ...invited, ...(isChannel(at) ? at.members : [])])
  if (lets === undefined) return quietly(show)
  const file = state.files[id]!.name
  const place = words.where(lets.channel.id)
  const text = isChannel(at) ? t('chat.huddle.letOutRoom', { place, room: words.where(room), readers: readers(room) ?? '' }) : t('chat.huddle.letOutText', { place, names: list(lets.people) }, lets.people.length)
  await confirm({ title: t('chat.huddle.letOut', { file }), text, action: t('chat.huddle.letOutAction'), call: 'shareInHuddle', run: show })
}
async function invite(person: Id): Promise<void> {
  const lets = file.value && strangersTo(state, file.value.id, [person])
  if (!lets) return quietly(() => inviteToHuddle({ person }))
  const name = words.short(person)
  await confirm({ title: t('chat.huddle.letIn', { name }), text: t('chat.huddle.letInText', { name, file: file.value!.name, place: words.where(lets.channel.id) }), action: t('chat.huddle.letInAction'), call: 'inviteToHuddle', run: () => ask(() => inviteToHuddle({ person })) })
}
const stopShowing = (): void => void quietly(() => shareInHuddle({ file: null }))
const list = (people: readonly Id[]): string => new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(people.map(words.short))

const notes = computed({
  get: () => state.notes[talk.value?.id ?? '']?.text ?? '',
  set: (text) => { const id = talk.value?.id; if (id !== undefined) void quietly(() => saveHuddleNotes({ conversation: id, text })) },
})
const leaveMessage = (): void => { void talking.leave(); emit('write') }
</script>

<template>
  <template v-if="talk">
    <PaneHead :title="talking.titleOf(talk)" />
    <div class="talk" :data-huddle="talk.state">
      <template v-if="talk.state === 'unanswered'">
        <p>{{ t('chat.huddle.unansweredText') }}</p>
        <div class="acts"><Button variant="primary" @click="leaveMessage">{{ t('chat.huddle.leaveMessage') }}</Button><Button data-action="startHuddle" @click="talking.start(talk.id)">{{ t('chat.huddle.again') }}</Button></div>
      </template>
      <template v-else>
        <section>
          <ul :aria-label="t('chat.huddle.people')">
            <li v-for="person in people" :key="person.id" :data-is="person.is">
              <Avatar :name="person.face" size="sm" aria-hidden="true" />
              <span class="name">{{ person.name }}</span>
              <span v-if="person.is" class="is"><span v-if="person.is === 'speaks'" class="voice" aria-hidden="true"><i /><i /><i /></span><Icon v-else-if="person.is === 'muted'" name="mic-off" size="sm" />{{ t(`chat.huddle.${person.is}`) }}</span>
            </li>
          </ul>
          <p v-if="talk.state === 'running' && people.length === 1" class="alone">{{ t('chat.huddle.alone') }}</p>
          <Menu v-if="talk.state === 'running'" :items="invitable" :label="t('chat.huddle.invite')" align="start">
            <template #trigger="{ toggle, expanded }"><Button size="sm" variant="ghost" class="more" v-bind="expanded" @click="toggle"><template #icon><Icon name="plus" /></template>{{ t('chat.huddle.invite') }}</Button></template>
          </Menu>
        </section>
        <section v-if="talk.state === 'running'">
          <template v-if="file">
            <h3>{{ shows }}</h3>
            <button type="button" class="picture" :aria-label="t('chat.huddle.look', { file: file.name })" :data-lightbox="file.id" @click="large = file.id"><FilePicture :file="file" /></button>
          </template>
          <div class="acts">
            <Button size="sm" data-action="shareInHuddle" @click="picking = true"><template #icon><Icon name="image" /></template>{{ t(file ? 'chat.huddle.showOther' : 'chat.huddle.show') }}</Button>
            <Button v-if="file && talk.fileBy === state.me" size="sm" variant="ghost" data-action="shareInHuddle" @click="stopShowing">{{ t('chat.huddle.stop') }}</Button>
          </div>
        </section>
        <Field v-if="talk.state === 'running'" :label="t('chat.huddle.notes')" :hint="t('chat.huddle.notesHint')"><Textarea v-model="notes" name="huddleNotes" :rows="4" /></Field>
      </template>
      <p class="sample">{{ t('chat.huddle.sample') }}</p>
    </div>
    <PaneFoot v-if="talk.state !== 'unanswered'">
      <HuddleBar class="own" here />
    </PaneFoot>
    <PickFile v-model="picking" :title="t('chat.huddle.show')" @choose="share" />
    <FilesLarge v-model="large" :files="file ? [file.id] : []" :label="shows ?? ''" />
  </template>
</template>

<style scoped>
.talk { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-5); }
.talk p { margin: 0; }
section { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-2); justify-items: start; }
ul { width: 100%; margin: 0; padding: 0; list-style: none; }
li { display: flex; align-items: center; gap: var(--ui-space-3); min-height: var(--ui-control-h); }
.name { flex: 1; min-width: 0; overflow: hidden; font-weight: var(--ui-weight-medium); text-overflow: ellipsis; white-space: nowrap; }
.is { display: inline-flex; flex: none; align-items: center; gap: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
[data-is="speaks"] .is { color: var(--ui-ink); }
.more { margin-inline-start: calc(-1 * var(--ui-space-2)); }
.acts { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
h3 { width: 100%; margin: 0; font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); overflow-wrap: anywhere; }
.picture { display: block; width: 100%; max-height: 16rem; padding: 0; overflow: hidden; border: 0; border-radius: var(--ui-radius-control); background: var(--ui-sunk); cursor: zoom-in; }
.picture:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
.alone, .sample { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.own { flex: 1; }
/* Three bars at three heights; the word beside them says it without the movement. */
.voice { display: inline-flex; align-items: center; gap: 2px; height: var(--ui-icon-sm); color: var(--ui-success); }
.voice i { width: 0.2rem; height: 100%; border-radius: var(--ui-radius-pill); background: currentColor; scale: 1 0.4; }
.voice i:nth-child(2) { scale: 1 0.9; }
.voice i { animation: voice calc(var(--ui-moves) * 0.9s) var(--ui-ease) infinite alternate; }
.voice i:nth-child(2) { animation-duration: calc(var(--ui-moves) * 0.7s); }
.voice i:nth-child(3) { animation-duration: calc(var(--ui-moves) * 1.1s); }
@keyframes voice { from { scale: 1 0.25; } to { scale: 1 1; } }
</style>
