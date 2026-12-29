<script setup lang="ts">
// What can be done with one message: a mark, an answer in a thread, keep it for later, and the rest
// behind the dots. Only what works for this message is offered.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Menu, { type MenuItem } from '../../../../../ui/Menu/Menu.vue'
import ReactionPicker from '../../../../../ui/ReactionBar/ReactionPicker.vue'
import { toast } from '../../../../../ui/Toast/toast'
import { useAct } from '../act'
import { pinMessage } from '../commands/channels'
import { setOutcome } from '../commands/decide'
import { snoozeItem } from '../commands/triage'
import { deleteMessage } from '../commands/write'
import { standsFor } from '../derive/catchup'
import { isSettled, openAt } from '../derive/decisions'
import { isChannel, messagesAt, placeOf } from '../derive/places'
import { firstSentence } from '../derive/text'
import { addressOf } from '../places'
import { state } from '../state'
import type { Id, Message, Moment } from '../types'
import { useWords } from '../words'
import LaterMenu from './LaterMenu.vue'
import { chosenMarks, useReact } from './reactions'

const props = defineProps<{ message: Message; /** In a thread: its replies cannot be answered in a thread of their own. */ thread?: Id | undefined }>()
const emit = defineEmits<{ edit: []; unread: [] }>()

const { t } = useI18n()
const router = useRouter()
const { act } = useAct()
const words = useWords()
const react = useReact()

const own = computed(() => props.message.from === state.me)
/** Its time, when a question for you is put aside with it: Later keeps to it. */
const due = computed(() => { const at = standsFor(state, props.message); return at && openAt(state, at)?.decision.until })
/** In a thread nobody has answered there is nothing to have unread. */
const answered = computed(() => props.thread !== props.message.id || messagesAt(state, { conversation: props.message.in, thread: props.message.id }).length > 0)
const isOutcome = computed(() => props.thread !== undefined && state.threads[props.thread]?.outcome?.message === props.message.id)
const more = computed<MenuItem[]>(() => [
  ...(props.thread !== undefined && props.thread !== props.message.id && props.message.state === undefined && props.message.text !== ''
    ? [isOutcome.value
        ? { label: t('chat.outcome.remove'), icon: 'flag' as const, action: 'setOutcome', run: () => void act(t('chat.outcome.removed'), () => setOutcome({ thread: props.thread!, message: null })) }
        : { label: t('chat.outcome.set'), icon: 'flag' as const, action: 'setOutcome', run: () => void act(t('chat.outcome.wasSet', { text: firstSentence(props.message.text) }), () => setOutcome({ thread: props.thread!, message: props.message.id })) }]
    : []),
  ...(isChannel(state.conversations[props.message.in]) && props.message.state === undefined
    ? [{ label: t(props.message.pinned ? 'chat.talk.unpin' : 'chat.talk.pin'), icon: 'pin' as const, action: 'pinMessage', run: () => void act(t(props.message.pinned ? 'chat.talk.unpinned' : 'chat.talk.pinnedNow'), () => pinMessage({ id: props.message.id, pinned: !props.message.pinned })) }]
    : []),
  { label: t('chat.talk.copyLink'), icon: 'link', run: copyLink },
  ...(answered.value ? [{ label: t('chat.item.unreadFrom'), icon: 'circle-dot' as const, action: 'markUnread', run: () => emit('unread') }] : []),
  // A question stands as it was put, and once it is answered it stays: others act on it.
  ...(own.value && props.message.decision === undefined ? [{ label: t(props.message.call ? 'chat.huddle.editNotes' : 'chat.talk.edit'), icon: 'pencil' as const, run: () => emit('edit') }] : []),
  ...(own.value && !isSettled(props.message) ? [{ label: '-' }, { label: t('chat.talk.remove'), icon: 'trash' as const, danger: true, action: 'deleteMessage', run: () => void act(t('chat.talk.removed'), () => deleteMessage({ id: props.message.id })) }] : []),
])
async function copyLink(): Promise<void> {
  const { href } = router.resolve(addressOf(placeOf(props.message), props.message.id))
  const copied = await navigator.clipboard.writeText(new URL(href, location.href).href).then(() => true, () => false)
  toast({ message: t(copied ? 'chat.talk.copied' : 'chat.talk.notCopied'), variant: copied ? undefined : 'danger' })
}
const later = (until: Moment | undefined): void => void act(
  until === undefined ? t('chat.kept.open') : t('chat.kept.back', { when: words.at(until) }),
  () => snoozeItem({ message: props.message.id, until }),
)
const picker = useTemplateRef<InstanceType<typeof ReactionPicker>>('picker')
const laterMenu = useTemplateRef<InstanceType<typeof LaterMenu>>('laterMenu')
const openThread = (): void => void router.push(addressOf({ conversation: props.message.in, thread: props.message.thread ?? props.message.id }))
defineExpose({ react: () => picker.value?.open(), later: () => laterMenu.value?.open(), openThread })
</script>

<template>
  <ReactionPicker ref="picker" :chosen="chosenMarks(message)" action="toggleReaction" @pick="react(message.id, $event)" />
  <Button v-if="thread === undefined" size="sm" variant="ghost" :label="t('chat.talk.answer')" @click="openThread"><template #icon><Icon name="reply" /></template></Button>
  <LaterMenu ref="laterMenu" size="sm" short :due="due" @choose="later" />
  <Menu :items="more" :label="t('chat.talk.more')">
    <template #trigger="{ toggle, expanded }"><Button size="sm" variant="ghost" :label="t('chat.talk.more')" v-bind="expanded" @click="toggle"><template #icon><Icon name="ellipsis" /></template></Button></template>
  </Menu>
</template>
