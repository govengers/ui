<script setup lang="ts">
// Where one writes in a conversation or a thread: the field, what goes along with it, a question to one
// person instead of a message, a time at which it goes out, and why nobody can write here.
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Checkbox from '../../../../../ui/Checkbox/Checkbox.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Tooltip from '../../../../../ui/Tooltip/Tooltip.vue'
import Composer from '../../../../../ui/blocks/Composer/Composer.vue'
import type { ComposerMessage, ComposerSend, ComposerSendOption, ComposerTrigger } from '../../../../../ui/blocks/Composer/composer'
import { usePhone } from '../../../../../ui/media'
import { useNow } from '../../../../../ui/now'
import { useAct } from '../act'
import { joinChannel } from '../commands/channels'
import { scheduleMessage } from '../commands/write'
import { laterTimes } from '../derive/later'
import { memberCount, personIn } from '../derive/places'
import { state } from '../state'
import type { Talk } from '../talk'
import { momentOf } from '../time'
import type { Channel, Id, Message, Moment, Place } from '../types'
import { useWords } from '../words'
import AskDecision from './AskDecision.vue'
import { useAttached } from './attached'
import OffHours from './OffHours.vue'
import PickTime from './PickTime.vue'
import ScheduledRows from './ScheduledRows.vue'

const props = defineProps<{ talk: Talk; place: Place; signs: readonly ComposerTrigger[]; /** More ways to send, before "send later". */ sendOptions?: ComposerSendOption[] | undefined }>()
const emit = defineEmits<{ /** Up in the empty field: change the last message. */ last: [] }>()

const { t } = useI18n()
const words = useWords()
const { ask, act } = useAct()
const composer = useTemplateRef<InstanceType<typeof Composer>>('composer')
const { chips, take, filesOf, settled } = useAttached(props.talk, () => props.place)
const draft = computed({ get: () => props.talk.draft.value, set: (text) => { props.talk.draft.value = text } })
/** Its tools stand in one line there: whoever types with a thumb sets nothing in bold. */
const phone = usePhone()
const inThread = computed(() => props.place.thread !== undefined)
const channel = computed<Channel | undefined>(() => { const at = props.talk.conversation.value; return at?.kind === 'channel' ? at : undefined })

/** Whoever reads this alone: it matters whether they work now. */
const person = computed(() => personIn(state, props.place.conversation))

/** Who ticks it means this one reply in this one thread. */
const ticked = ref<Record<Id, boolean>>({})
const inChannel = computed({ get: () => ticked.value[props.talk.id.value] === true, set: (now) => { ticked.value[props.talk.id.value] = now } })
/** Who reads it was settled when it was sent; what is ticked while its files come is meant for the next one. */
async function send({ text, chips: sent, stamp }: ComposerMessage): Promise<void> {
  const id = props.talk.id.value
  await ask(() => props.talk.send({ text, files: filesOf(sent), alsoInChannel: stamp === true }))
  if (stamp === true) ticked.value[id] = false
}

// ---- later ----
const minute = useNow('minute')
const time = useTemplateRef<InstanceType<typeof PickTime>>('time')
const empty = computed(() => draft.value.trim() === '' && chips.value.length === 0)
const sendAt = (at: Moment): ComposerSend => async ({ text, chips: sent, stamp }) => {
  const id = props.talk.id.value
  await act(t('chat.send.planned', { when: words.at(at) }), () => scheduleMessage({ place: props.place, text, files: filesOf(sent), alsoInChannel: stamp === true, at }), 'throw')
  if (stamp === true) ticked.value[id] = false
}
const later = (at: Moment): void => void composer.value?.submit(sendAt(at))
const options = computed<ComposerSendOption[]>(() => [
  ...(props.sendOptions ?? []),
  ...laterTimes(momentOf(minute.value)).filter(({ kind }) => kind !== 'in1h').map(({ kind, at }): ComposerSendOption => ({ label: t(`chat.send.${kind}`, { time: words.clock(at) }), icon: 'clock', action: 'scheduleMessage', send: sendAt(at) })),
  { label: t('chat.item.pick'), icon: 'calendar', disabled: empty.value, run: () => time.value?.open() },
])

const asking = ref(false)
/** A question that was not taken: it is asked again with all that stood in it. */
const refused = ref<Message>()
function askAgain(message: Message | undefined): void {
  refused.value = message
  asking.value = true
}

const closed = computed(() => {
  const why = props.talk.closed.value
  if (why === undefined) return undefined
  const poster = channel.value?.postOnly?.[0]
  return t(`chat.closed.${why}`, { name: poster === undefined ? '' : words.who(poster) })
})
/** From reading to writing: the field stands where the Button was. */
async function join(): Promise<void> {
  const id = props.place.conversation
  if (!await act(t('chat.channels.wasJoined', { name: words.where(id) }), () => joinChannel({ id }))) return
  await nextTick()
  composer.value?.focus()
}

defineExpose({
  focus: () => composer.value?.focus(),
  /** `then` follows once it has left the field, also when it waited for its files. */
  submit: (then?: () => void) => composer.value?.submit(then && (async (message) => { await send(message); then() })),
  attach: () => composer.value?.pick(),
  ask: askAgain,
  /** Files that were let go somewhere else on the page. */
  take(files: readonly File[]): void {
    if (props.talk.closed.value !== undefined) return
    void take(files)
    composer.value?.focus()
  },
})
</script>

<template>
  <Composer
    ref="composer" :key="talk.id.value" v-model="draft" v-model:chips="chips" :closed="closed" :name="inThread ? 'reply' : 'message'" :label="words.readers(talk.conversation.value, inThread, talk.messages.value.length === 0)"
    :send="send" :stamp="inChannel" action="sendMessage" :triggers="signs" attach :autofocus="inThread && talk.messages.value.length < 2" :formats="phone ? [] : ['bold', 'italic', 'link']" :send-options="options" @files="take" @last="emit('last')"
  >
    <template v-if="talk.closed.value === 'notMember'" #closed><Button size="sm" variant="primary" data-action="joinChannel" @click="join">{{ t('chat.channels.join') }}</Button></template>
    <template #above><OffHours v-if="person" :person="person" :ready="!empty" @send="later" /><ScheduledRows :place="place" @back="talk.takeBack($event); inChannel = $event.alsoInChannel === true; composer?.focus()" /></template>
    <template #tools><Button size="sm" variant="ghost" class="ask" data-action="requestDecision" @mousedown.prevent @click="askAgain(undefined)"><template #icon><Icon name="circle-question-mark" /></template><span class="word">{{ t('chat.ask.open') }}</span><Tooltip :text="t('chat.ask.hint')" /></Button></template>
    <template v-if="inThread && channel" #below><Checkbox v-model="inChannel" class="also" size="sm" name="alsoInChannel" :label="t('chat.send.also', { name: `#${channel.name}` })" :description="inChannel ? t('chat.send.alsoRead', memberCount(channel)) : undefined" /></template>
  </Composer>
  <PickTime ref="time" :title="t('chat.send.pickTitle')" :go="t('chat.send.pickAction')" action="scheduleMessage" @choose="later" />
  <AskDecision v-model="asking" :place="place" :draft="draft" :files="chips.filter(({ error }) => error === undefined).map(({ label }) => label)" :take="settled" :again="refused" />
</template>

<style scoped>
.also { margin-block-start: var(--ui-space-2); }
/* On a phone it comes with the tools of the field: until somebody writes the room belongs to the messages. */
@media (pointer: coarse) { :deep(.ui-composer__box[data-resting]) ~ .also:not(:focus-within, :has(:checked)) { display: none; } }
/* Beside the signs of the other tools its word finds room only in a wide field. */
.ask { color: var(--ui-muted); }
:deep(.ui-composer__box) { container: composer / inline-size; }
@container composer (width < 30rem) { .word { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; } }
</style>
