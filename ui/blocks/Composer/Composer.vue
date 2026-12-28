<script setup lang="ts">
// Composer: where a message is written. One box with one focus ring: the text, which grows with its
// lines and then scrolls, what goes along with it (files, a record), the tools and Send, or Stop while
// somebody answers. A sign opens a list (@, #, /). What is written survives a refusal, a closed panel
// and another conversation. How it is sent: sending.ts; the signs: signs.ts; files: files.ts.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import type { IconName } from '../../Icon/icons'
import Menu from '../../Menu/Menu.vue'
import { formatNumber } from '../../format'
import type { Keys } from '../../shortcuts'
import { format, type Format, type Replacement } from '../Markdown/editing'
import ComposerChips from './ComposerChips.vue'
import ComposerList from './ComposerList.vue'
import ComposerTools, { type ComposerTool } from './ComposerTools.vue'
import type { ComposerChip, ComposerSend, ComposerSendOption, ComposerTrigger } from './composer'
import { useFiles } from './files'
import { useSending } from './sending'
import { useSigns } from './signs'

const props = withDefaults(defineProps<{
  /** Who reads it: "Message #deliveries", "Reply to Leyla Sandkamp". The field's name and placeholder. */
  label: string
  /** Sends. The text stays until the promise is answered; when it rejects, it stays with the reason. */
  send: ComposerSend
  /** What holds when Send is pressed and has to stay with the message while it waits: the mode of an agent. It comes back as `message.stamp`. */
  stamp?: unknown
  /** A message needs words: a file or a record alone is not sent. */
  requireText?: boolean | undefined
  /** The name of the call behind `send`, for the agent. */
  action?: string | undefined
  /** The field's `name`. */
  name?: string | undefined
  /** An answer is on its way: Stop takes the place of Send, and a message sent meanwhile waits. */
  answering?: boolean | undefined
  stop?: (() => unknown) | undefined
  stopAction?: string | undefined
  /** The answer failed: what waits goes out only by hand. */
  hold?: boolean | undefined
  /** There is no connection: a message is taken, waits over the field and goes out when it is back. */
  offline?: boolean | undefined
  /** Signs that open a list. */
  triggers?: readonly ComposerTrigger[] | undefined
  /** Files can be attached, pasted and dropped (`files`). A list of types as in `accept` of an input narrows them. */
  attach?: boolean | string | undefined
  /** Buttons and keys for markdown. */
  formats?: readonly Format[] | undefined
  /** Other ways to send, behind an arrow beside Send: "Send and close". */
  sendOptions?: readonly ComposerSendOption[] | undefined
  /** On a touch screen the tools stay while nobody writes: one of them says something that counts. */
  unfolded?: boolean | undefined
  /** Keeps what was written in this browser tab, under this key: the conversation. */
  draftKey?: string | undefined
  /** An existing message is changed: Save and Cancel instead of Send, Escape gives up. */
  editing?: boolean | undefined
  /** The most characters. */
  limit?: number | undefined
  /** Nobody can write here now; says why, in place of the field. */
  closed?: string | undefined
  /** Takes the focus when it appears, except on a touch screen, whose keyboard would cover the page. */
  autofocus?: boolean | undefined
}>(), { name: 'message' })

const text = defineModel<string>({ default: '' })
const chips = defineModel<readonly ComposerChip[]>('chips', { default: () => [] })
const emit = defineEmits<{
  /** Files that were picked, pasted or dropped: upload them and put a chip for each into `chips`. */
  files: [files: File[]]
  /** Try a failed upload again. */
  retry: [chip: string]
  /** The person gave up editing. */
  cancel: []
  /** Arrow up in the empty field: change the last message. */
  last: []
}>()
defineSlots<{ tools?: () => unknown; above?: () => unknown; below?: () => unknown; /** Beside the reason in `closed`. */ closed?: () => unknown }>()

const { t, locale } = useI18n()
const id = useId()
const form = ref<HTMLElement | null>(null)
const field = ref<HTMLTextAreaElement | null>(null)
const picker = ref<HTMLInputElement | null>(null)
const { open, active, late, look, close, reset, choose, onListKey } = useSigns(field, () => props.triggers ?? [], replace, () => void submit())
const { over: dropping, on: drops, picked } = useFiles(form, field, () => props.attach !== undefined && props.attach !== false, (files) => emit('files', files))

const { busy, stopping, failure, waiting, held, leaving, later, over, blank, submit, press, halt, release, reopen, discard, takeBack } = useSending({
  text, chips, field, form, send: (message) => props.send(message), stamp: () => props.stamp, wordy: () => props.requireText === true, closed: () => !!props.closed, stop: () => props.stop, answering: () => props.answering === true, hold: () => props.hold === true,
  offline: () => props.offline === true, limit: () => props.limit, place: () => props.draftKey,
})
// Sent: a list that was open or is still being looked for belongs to words that are gone.
watch(text, (now) => { if (now === '') close() })
watch(() => props.draftKey, reset, { flush: 'sync' })
const stoppable = computed(() => props.answering === true && props.stop !== undefined)
/** Shown when a tenth of the room is left. */
const left = computed(() => (props.limit !== undefined && text.value.length > props.limit * 0.9 ? props.limit - text.value.length : undefined))

/** An edit as if it was typed, so that the browser's own undo knows it. */
function replace(edit: Replacement): void {
  const element = field.value
  if (!element) return
  element.focus()
  element.setSelectionRange(edit.from, edit.to)
  if (!document.execCommand(edit.insert === '' ? 'delete' : 'insertText', false, edit.insert)) {
    element.setRangeText(edit.insert, edit.from, edit.to)
    text.value = element.value
  }
  element.setSelectionRange(edit.start, edit.end)
}
/** A sign for commands stands before everything that is written. */
function sign({ sign, first }: ComposerTrigger): void {
  if (!first) return insert(sign)
  if (!text.value.startsWith(sign)) replace({ from: 0, to: 0, insert: sign, start: sign.length, end: sign.length })
  void look()
}
function insert(words: string): void {
  const element = field.value
  if (!element) return
  const { selectionStart: from, selectionEnd: to, value } = element
  const gap = from > 0 && !/\s/.test(value[from - 1]!) ? ' ' : ''
  const end = from + gap.length + words.length
  replace({ from, to, insert: gap + words, start: end, end })
  void look()
}
function apply(kind: Format): void {
  const element = field.value
  if (element) replace(format(element.value, element.selectionStart, element.selectionEnd, kind))
}

const icons: Record<Format, IconName> = { bold: 'letter-b', italic: 'italic', code: 'code', link: 'link', heading: 'letter-h', quote: 'quote', bullets: 'list', numbers: 'list-ordered', tasks: 'list-checks' }
const words: Record<Format, string> = { bold: 'ui.bold', italic: 'ui.italic', code: 'ui.code', link: 'ui.link', heading: 'ui.heading', quote: 'ui.quote', bullets: 'ui.bulletList', numbers: 'ui.numberedList', tasks: 'ui.taskList' }
const letters: Partial<Record<string, Format>> = { b: 'bold', i: 'italic' }
const keys: Partial<Record<Format, Keys>> = { bold: 'mod+b', italic: 'mod+i' }
const tools = computed<ComposerTool[]>(() => [
  ...(props.attach ? [{ key: 'attach', icon: 'paperclip' as IconName, label: t('ui.composerAttach'), run: () => picker.value?.click() }] : []),
  ...(props.triggers ?? []).filter((trigger) => trigger.icon).map((trigger) => ({ key: trigger.sign, icon: trigger.icon!, label: trigger.label, run: () => sign(trigger) })),
  ...(props.formats ?? []).map((kind) => ({ key: kind, icon: icons[kind], label: t(words[kind]), format: true, keys: keys[kind], run: () => apply(kind) })),
])
/**
 * On a phone the tools fold away while nobody writes. A moment after the focus left, so that what
 * was tapped is still under the finger.
 */
const resting = ref(true)
let fold: ReturnType<typeof setTimeout> | undefined
function onFocus({ type }: FocusEvent): void {
  clearTimeout(fold)
  if (type === 'focusin') resting.value = false
  else fold = setTimeout(() => { resting.value = true }, 400)
}
onBeforeUnmount(() => clearTimeout(fold))

/** On a touch screen Enter is a new line, as in every message there; Send is under the thumb. */
const touch = matchMedia('(hover: none) and (pointer: coarse)').matches

function onKeydown(event: KeyboardEvent): void {
  // 229: the Enter that ends a composition, which Safari reports after its end.
  if (event.isComposing || event.keyCode === 229) return
  const mod = event.metaKey || event.ctrlKey
  const sends = !event.shiftKey && !event.altKey && (mod || !touch)
  if (onListKey(event, sends)) return
  if (event.key === 'Enter' && sends) {
    event.preventDefault()
    void submit()
  } else if (event.key === 'Escape' && props.editing) {
    event.preventDefault()
    event.stopPropagation()
    emit('cancel')
  } else if (event.key === 'ArrowUp' && text.value === '' && !mod && !event.shiftKey && !event.altKey) {
    event.preventDefault()
    emit('last')
  } else if (event.key === 'Backspace' && text.value === '' && chips.value.length > 0) {
    chips.value = chips.value.slice(0, -1)
  } else if (mod && !event.shiftKey && !event.altKey) {
    const kind = letters[event.key.toLowerCase()]
    if (!kind || !props.formats?.includes(kind)) return
    event.preventDefault()
    apply(kind)
  }
}

function focus(): void {
  const element = field.value
  element?.focus()
  element?.setSelectionRange(element.value.length, element.value.length)
}
onMounted(() => {
  if (props.autofocus && !touch) focus()
})
watch(() => props.editing, (now) => { if (now) void nextTick(focus) })

/** Those that send go the way of Send; nothing to send, nothing to choose. */
const ways = computed(() => props.sendOptions?.map(({ send, ...item }) => (send ? { ...item, disabled: item.disabled || blank.value, run: () => void submit(send) } : item)) ?? [])
/** What each of them waits for, where it is something else than for the one above. */
const waits = computed(() => waiting.value.map((message) => ({ message, when: props.offline ? 'ui.composerOffline' : props.answering && !held.has(message) ? 'ui.composerNext' : 'ui.composerHeld' }))
  .map((one, index, all) => ({ ...one, when: one.when === all[index - 1]?.when ? undefined : t(one.when) })))

defineExpose({
  focus,
  insert,
  /** Sends what stands there, also another way: a time that was picked. Answers whether it was taken. */
  submit: (by?: ComposerSend) => submit(by),
  pick: () => picker.value?.click(),
  /** What waits goes back into the field: it was meant for a conversation that is no longer here. */
  takeBack,
})
</script>

<template>
  <div class="ui-composer">
    <slot name="above" />
    <div v-if="closed" class="ui-composer__closed"><p>{{ closed }}</p><slot name="closed" /></div>
    <form
      v-else ref="form" class="ui-composer__box" :data-state="dropping ? 'over' : failure || over > 0 ? 'failed' : undefined" :data-resting="(resting && blank && !unfolded) || undefined" :data-tools="tools.length > 0 || $slots.tools !== undefined || editing || undefined" novalidate
      @submit.prevent.stop="submit()" @focusin="onFocus" @focusout="onFocus" @dragenter="drops.dragenter" @dragover="drops.dragover" @dragleave="drops.dragleave" @drop="drops.drop"
    >
      <ul v-if="waiting.length > 0" class="ui-composer__waiting" role="list">
        <li v-for="({ message, when }, index) in waits" :key="index">
          <Icon name="corner-down-right" size="sm" />
          <p><span v-if="when" class="ui-composer__when">{{ when }}</span> {{ message.text || message.chips.map((chip) => chip.label).join(', ') }}</p>
          <Button v-if="!offline && !answering" size="sm" :loading="message === leaving" @click="release(message)">{{ t('ui.composerSendNow') }}</Button>
          <Button size="sm" variant="ghost" :label="t('ui.composerReopen')" :disabled="message === leaving" @click="reopen(message)"><template #icon><Icon name="pencil" /></template></Button>
          <Button size="sm" variant="ghost" :label="t('ui.composerDiscard')" :disabled="message === leaving" @click="discard(message)"><template #icon><Icon name="x" /></template></Button>
        </li>
      </ul>
      <ComposerChips v-if="chips.length > 0" class="ui-composer__chips" :chips="chips" @remove="chips = chips.filter((chip) => chip.id !== $event)" @retry="emit('retry', $event)" />
      <div class="ui-composer__grow" :data-text="text">
        <textarea
          ref="field" v-model="text" class="ui-composer__field" :name="name" rows="1" :placeholder="label" :aria-label="label" :aria-describedby="failure || over > 0 ? `${id}-failure` : undefined" :aria-invalid="over > 0 || undefined"
          :aria-autocomplete="triggers?.length ? 'list' : undefined" :aria-haspopup="triggers?.length ? 'listbox' : undefined"
          :aria-controls="open ? `${id}-list` : undefined" :aria-activedescendant="open ? `${id}-list-${active}` : undefined"
          @keydown="onKeydown" @input="look" @click="look" @keyup.left.right.home.end="look" @blur="close" @paste="drops.paste"
        />
      </div>
      <div v-if="tools.length > 0 || $slots.tools" class="ui-composer__tools">
        <ComposerTools v-if="tools.length > 0" :tools="tools" />
        <slot name="tools" />
      </div>
      <div class="ui-composer__send">
        <span v-if="left !== undefined && left >= 0" class="ui-composer__left">{{ formatNumber(left, locale) }}</span>
        <template v-if="editing">
          <Button size="sm" variant="ghost" @click="emit('cancel')">{{ t('ui.cancel') }}</Button>
          <Button size="sm" type="submit" variant="primary" :data-action="action" data-composer-send :loading="busy">{{ t('ui.save') }}</Button>
        </template>
        <template v-else>
          <Button v-if="stoppable && !blank" size="sm" :label="t('ui.composerQueue')" :loading="later !== undefined" @mousedown.prevent @click="submit(); field?.focus()"><template #icon><Icon name="arrow-up" /></template></Button>
          <!-- One button for Send and Stop, in one place. A press leaves the focus in the text, and with it a phone's keyboard open. -->
          <Button
            size="sm" class="ui-composer__button" :variant="!stoppable && blank ? 'ghost' : 'primary'" data-composer-send :data-action="stoppable ? stopAction : action"
            :label="stoppable ? t('ui.stop') : t('ui.send')" :loading="stoppable ? stopping : busy || later !== undefined" @mousedown.prevent @click="stoppable ? halt() : press()"
          ><template #icon><Icon :name="stoppable ? 'circle-stop' : 'arrow-up'" /></template></Button>
          <Menu v-if="ways.length > 0 && !stoppable" :items="ways" :label="t('ui.composerMore')">
            <template #trigger="{ toggle, expanded }"><Button size="sm" variant="ghost" :label="t('ui.composerMore')" v-bind="expanded" @click="toggle"><template #icon><Icon name="chevron-down" /></template></Button></template>
          </Menu>
        </template>
      </div>
      <p v-if="dropping" class="ui-composer__drop"><Icon name="paperclip" />{{ t('ui.composerDrop') }}</p>
      <ComposerList v-if="open" :id="`${id}-list`" :label="open.at.trigger.label" :options="open.options" :active="active" :query="open.at.query" :more="open.more" :late="late" :anchor="form" @choose="choose" @close="close" />
      <input v-if="attach" ref="picker" type="file" hidden multiple :accept="typeof attach === 'string' ? attach : undefined" @change="picked">
    </form>
    <p v-if="failure" :id="`${id}-failure`" class="ui-composer__failure" role="alert"><Icon name="circle-exclamation-point" size="sm" /><span>{{ failure }}</span></p>
    <p v-else-if="over > 0" :id="`${id}-failure`" class="ui-composer__failure"><Icon name="circle-exclamation-point" size="sm" /><span>{{ t('ui.composerTooLong', { n: formatNumber(over, locale) }, over) }}</span></p>
    <p v-else-if="later" class="ui-composer__note" role="status">{{ t('ui.composerUploading') }}</p>
    <slot name="below" />
  </div>
</template>

<style scoped src="./Composer.css"></style>
