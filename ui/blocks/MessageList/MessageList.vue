<script setup lang="ts" generic="Message extends ListMessage">
// MessageList: a conversation somebody reads while it goes on. Days, groups of one person, the line
// where the new ones begin, who is typing, older pages upwards and a way back to the end. The line
// being read never moves by itself (reading.ts), the keys walk the messages (walk.ts), a screen
// reader hears each message once (said.ts). It holds no messages: it draws what it gets.
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, onUpdated, provide, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../Banner/Banner.vue'
import Button from '../../Button/Button.vue'
import EmptyState from '../../EmptyState/EmptyState.vue'
import Icon from '../../Icon/Icon.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import { hold } from '../../focus'
import { useMedia } from '../../media'
import { messageContext } from './context'
import MessageDays from './MessageDays.vue'
import { leavePlace, placeLeft } from './places'
import { nearEnd, useReading } from './reading'
import { arrivals, type ListMessage, type MessageAuthor } from './rows'
import { mostSaid, spokenText } from './said'
import { useWalk } from './walk'

const props = withDefaults(defineProps<{
  /** Oldest first. A message keeps its `id` from the moment it is written, also when the server answers. */
  messages: readonly Message[]
  /** Name and picture of who wrote it, by the message's `from`. */
  authorOf: (from: string) => MessageAuthor
  /** The conversation's accessible name: "Messages in harbour-museum". */
  label: string
  /** The reader: the `from` of their own messages. */
  me?: string | undefined
  /** rows: everybody alike, with picture and name. turns: two who talk, your words in a box at the end. */
  variant?: 'rows' | 'turns' | undefined
  /** The first message that is new to the reader; the line stands above it until this goes. */
  newFrom?: string | undefined
  /** Who is writing right now, by name. */
  typing?: readonly string[] | undefined
  /** Whether there are earlier messages; without it the list starts at its first one. */
  older?: 'more' | 'loading' | 'failed' | undefined
  loading?: boolean | undefined
  /** Why nothing could be read, as a sentence; what was read before stays. */
  error?: string | undefined
  /** The message that is meant right now: its thread is open, a search led here. */
  marked?: string | undefined
  /** The first message of a thread: whoever answers themselves stands there with name and picture again. */
  opening?: string | undefined
  /** The conversation: opened again, it is where the reader left it, as long as nothing came since. */
  placeKey?: string | undefined
  /** What waits for the reader at the end: it stands on the way down, in place of "Jump to latest". */
  waits?: string | undefined
  /** Minutes one name and time stand for. */
  groupMinutes?: number | undefined
}>(), { variant: 'rows', groupMinutes: 5 })

/** The message the keys are on, for shortcuts of the page. */
const current = defineModel<string>('current')
const emit = defineEmits<{
  /** The reader comes near the first message: load the page before it. */
  older: []
  /** The first read failed and is wanted again. */
  reload: []
  /** Mark read, on the line of the new ones. */
  read: []
  /** The newest message has stood in front of the reader for a second. */
  seen: [id: string]
  /** Send a refused message again, under the same id. */
  retry: [id: string]
  /** Take a refused message back into the composer. */
  recall: [id: string]
  /** Escape on a message. */
  leave: []
}>()
defineSlots<{
  author?: (scope: { author: MessageAuthor; message: Message }) => unknown
  text?: (scope: { message: Message }) => unknown
  extras?: (scope: { message: Message }) => unknown
  actions?: (scope: { message: Message }) => unknown
  start?: () => unknown
  empty?: () => unknown
  end?: () => unknown
}>()

const { t, locale } = useI18n()
const instance = getCurrentInstance()
const canRecall = computed(() => instance?.vnode.props?.['onRecall'] !== undefined)

const own = (message: Message): boolean => props.me !== undefined && message.from === props.me

const typists = computed(() => {
  const names = props.typing ?? []
  if (names.length === 0) return ''
  if (names.length > 2) return t('ui.messageTypingMany', { n: names.length })
  return t('ui.messageTyping', { names: new Intl.ListFormat(locale.value).format(names) }, names.length)
})

const box = ref<HTMLElement | null>(null)
const content = ref<HTMLElement | null>(null)
const room = ref<HTMLElement | null>(null)
const before = ref<HTMLElement | null>(null)
const after = ref<HTMLElement | null>(null)
const live = shallowRef<HTMLCollectionOf<Element>>()
const { atEnd, far, onScroll, toEnd, toRow, toTop, settle } = useReading({ box, content, room, whole: () => props.variant === 'turns' || props.newFrom !== undefined, rows: () => (live.value ??= box.value?.getElementsByClassName('ui-message')), settled: () => { ask(); look() } })
// At once, not when the browser has laid it out: where a line goes before another comes it moves the place up, and that would look like a reader.
onUpdated(settle)
const { isActive, isOpen, toggle, row, slip, on } = useWalk({ box, edges: { before, after }, current, leave: () => emit('leave') })

/** Under this width of its own, in px, the pictures are small. */
const slim = 480
const narrow = ref(false)
const fresh = ref<string>()
const meant = ref<string>()
const last = computed(() => props.messages.at(-1)?.id)
/** The Tab key comes to the message the keys were on, else to the first new one, else to the newest. */
const stop = computed(() => [current.value, props.newFrom].find((id) => id !== undefined && props.messages.some((message) => message.id === id)) ?? last.value)

provide(messageContext, { isActive, isOpen, toggle, touch: useMedia('(any-pointer: coarse)'), stop, marked: computed(() => props.marked), fresh, meant, narrow })

/** Two that read the same are two: each is an element of its own, so that the second is heard, too. */
const said = shallowRef({ nth: 0, text: '' })
const unseen = ref(0)
let ids: string[] = []
/** What a message was the last time: whether it was whole, and whether it was refused. */
let known = new Map<string, { whole: boolean; broken: boolean; failed: boolean }>()
let arrivedAt = Number.NEGATIVE_INFINITY

/** So long after it was opened a link may still say where one begins to read, in ms: that is no way from anywhere. */
const beginning = 300
let openedAt = Number.NEGATIVE_INFINITY
/** Where somebody starts to read: where they left when nothing came since, at the line of the new ones, else at the end. */
async function open(): Promise<void> {
  unseen.value = 0
  openedAt = performance.now()
  await nextTick()
  const left = placeLeft(props.placeKey, last.value)
  const there = left && row(left.id)
  if (there) return toRow(there, { below: left.below })
  toEnd()
  const line = content.value?.querySelector('[data-news]')
  if (line && box.value && line.getBoundingClientRect().top < box.value.getBoundingClientRect().top + 16) toRow(line, { below: box.value.clientHeight * 0.1 })
}

/** Another conversation comes: whatever its messages are called, it is opened and not read out. */
let another = false
watch(() => props.placeKey, (_, before) => {
  leavePlace(before, box.value, ids.at(-1), atEnd.value)
  another = true
  ids = []
  known = new Map()
  told = undefined
}, { flush: 'sync' })
onBeforeUnmount(() => leavePlace(props.placeKey, box.value, ids.at(-1), atEnd.value))

// A copy of the list: an application may put a message into the one it has given.
watch([() => props.messages.slice(), () => props.loading], async ([messages], [, loaded]) => {
  // The first words in a conversation that stood here empty; more at once is one that was opened.
  const begins = !another && ids.length === 0 && loaded === false && messages.length > 0 && messages.length <= mostSaid
  const came = begins ? messages : arrivals(ids, messages)
  const was = known
  another = false
  ids = messages.map((message) => message.id)
  known = new Map(messages.map((message) => [message.id, { whole: message.streaming !== true, broken: message.broken === true, failed: message.state === 'failed' }]))
  if (came === undefined) return open()
  const mine = came.some(own)
  const others = came.filter((message) => !own(message))
  // Read before the new rows push the end away.
  const stays = !mine && !atEnd.value
  const single = came.length === 1 && performance.now() - arrivedAt > 300
  if (came.length > 0) arrivedAt = performance.now()
  fresh.value = single && !stays ? came[0]!.id : undefined
  if (stays) unseen.value += others.length
  await nextTick()
  if (mine) {
    unseen.value = 0
    if (props.variant === 'turns') toTop(row(came.filter(own).at(-1)!.id))
    else toEnd(true)
  }
  // Whole now, and not before: each is said once. More than a few are counted.
  const table = (n: number): string => t('ui.messageTable', { n })
  const whole = messages.filter((message) => !own(message) && message.streaming !== true && (was.get(message.id)?.whole !== true || (was.get(message.id)!.broken && !message.broken)) && (was.has(message.id) || came.includes(message)))
  const refused = messages.filter((message) => message.state === 'failed' && was.get(message.id)?.failed === false)
  const words = (message: Message): string => (props.variant === 'turns' || own(message) ? spokenText(row(message.id), table) : `${props.authorOf(message.from).name}: ${spokenText(row(message.id), table)}`)
  const heard = [...refused.map(words), ...(whole.length > mostSaid ? [t('ui.messagesNew', { n: whole.length }, whole.length)] : whole.map(words))]
  if (heard.length > 0) said.value = { nth: said.value.nth + 1, text: heard.join(' ') }
}, { immediate: true, flush: 'post' })
watch(atEnd, (there) => { if (there) unseen.value = 0 })

// Seen: the newest one, a second in front of somebody. A list in a tab that is not shown, or further down the page, is in front of nobody.
// One that is still written is seen once it is whole.
const whole = computed(() => { const newest = props.messages.at(-1); return newest?.streaming === true ? undefined : newest?.id })
/** So much of the newest may be out of sight, in px: its lower padding. */
const edge = 16
let timer: ReturnType<typeof setTimeout> | undefined
/** The message whose second runs. */
let looked: string | undefined
let told: string | undefined
let inSight = typeof IntersectionObserver === 'undefined'
const sight = inSight ? undefined : new IntersectionObserver((entries) => {
  inSight = entries.at(-1)?.isIntersecting ?? false
  look()
})
function look(): void {
  const id = whole.value
  const element = box.value
  // Where the end stands, not whether the list goes along: a finger may hold it, and what came is still below.
  const there = id !== undefined && id !== told && atEnd.value && inSight && !document.hidden && element !== null && nearEnd(element.scrollTop, element.scrollHeight, element.clientHeight, edge)
  if (there && looked === id) return
  clearTimeout(timer)
  looked = there ? id : undefined
  if (there) timer = setTimeout(() => {
    looked = undefined
    told = id
    emit('seen', id)
  }, 1000)
}
watch([atEnd, whole, () => props.placeKey], look, { flush: 'post' })
onMounted(() => {
  look()
  if (after.value) sight?.observe(after.value)
  document.addEventListener('visibilitychange', look)
  narrow.value = (box.value?.clientWidth ?? slim) < slim
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  clearTimeout(rest)
  document.removeEventListener('visibilitychange', look)
  sight?.disconnect()
})

// Earlier messages: asked for one screen before the first one comes into sight, once per page.
let asked = false
watch([() => props.older, () => props.messages[0]?.id], () => { asked = false })
function ask(): void {
  const element = box.value
  if (asked || props.older !== 'more' || !element || element.scrollTop >= element.clientHeight) return
  asked = true
  emit('older')
}

/** Somebody goes through the messages: the day comes along, until a moment after they stopped. */
let rest: ReturnType<typeof setTimeout> | undefined
function moving(): void {
  const element = box.value
  if (!element || atEnd.value) return
  element.dataset['moving'] = ''
  clearTimeout(rest)
  rest = setTimeout(() => { delete element.dataset['moving'] }, 1200)
}

function onScrolled(): void {
  if (onScroll()) moving()
  ask()
  look()
  if (box.value) narrow.value = box.value.clientWidth < slim
}

/** Retry goes with its press: the focus waits on the first message, or on the list where there is none. */
function again(event: MouseEvent, what: 'older' | 'reload'): void {
  const target = box.value?.querySelector<HTMLElement>('[data-message]') ?? box.value
  if (event.currentTarget === document.activeElement && target) hold(target, true)
  if (what === 'older') emit('older')
  else emit('reload')
}

function jump(): void {
  toEnd()
  // The button goes; the focus stays in the conversation.
  if (last.value !== undefined) row(last.value)?.focus({ preventScroll: true })
}

/** The message somebody was led to is tinted for a moment: with the pointer nothing else tells which of them it is. */
function tint(id: string): void {
  if (meant.value !== id) return void (meant.value = id)
  // Once more: without its class for a frame, so that it plays again.
  meant.value = undefined
  requestAnimationFrame(() => (meant.value = id))
}
function onAnimationend(event: AnimationEvent): void {
  if (event.target instanceof Element && event.target.matches('.ui-message')) meant.value = undefined
}

defineExpose({
  /** To the newest message. */
  toEnd: () => toEnd(),
  /** To one message, with the focus on it: from a search, a link, the first new one. `false` leaves the focus where it is: in a list beside it. */
  show(id: string, focus = true): boolean {
    const element = row(id)
    if (!element) return false
    const [inner, outer] = [element.getBoundingClientRect(), box.value!.getBoundingClientRect()]
    // One that is in sight stays where it is: nothing moves under somebody's eyes.
    if (inner.top < outer.top || inner.bottom > outer.bottom) {
      slip()
      toRow(element, { glides: performance.now() - openedAt > beginning })
    }
    tint(id)
    if (focus) element.focus({ preventScroll: true })
    return true
  },
  /** The focus on the message the keys were on, or the first new one, or the newest. */
  focus: () => { if (stop.value !== undefined) row(stop.value)?.focus() },
})
</script>

<template>
  <div class="ui-messages" :data-variant="variant">
    <span ref="before" tabindex="-1" class="ui-messages__edge" />
    <div ref="box" class="ui-messages__box" role="log" aria-live="off" :aria-label="label" :aria-busy="loading || older === 'loading' || undefined" @scroll.passive="onScrolled" @animationend="onAnimationend" v-on="on">
      <div ref="room"><div ref="content" class="ui-messages__content">
        <Banner v-if="error" variant="danger" class="ui-messages__error" data-messages-line>{{ error }}<template #action><Button size="sm" @click="again($event, 'reload')">{{ t('ui.retry') }}</Button></template></Banner>
        <div v-if="loading && messages.length === 0" class="ui-messages__loading">
          <div v-for="(width, index) in ['82%', '38%', '64%', '90%', '46%', '71%']" :key="index" class="ui-messages__ghost">
            <Skeleton v-if="variant === 'rows'" shape="circle" :width="narrow ? '1.75rem' : '2.5rem'" /><Skeleton :lines="index % 3 === 0 ? 3 : 2" :width="width" />
          </div>
        </div>
        <template v-else-if="messages.length > 0">
          <div v-if="older" class="ui-messages__older" data-messages-line>
            <p v-if="older === 'failed'">{{ t('ui.messagesOlderFailed') }} <Button size="sm" @click="again($event, 'older')">{{ t('ui.retry') }}</Button></p>
            <div v-else-if="older === 'loading'" class="ui-messages__ghost"><Skeleton v-if="variant === 'rows'" shape="circle" :width="narrow ? '1.75rem' : '2.5rem'" /><Skeleton :lines="2" width="58%" /></div>
          </div>
          <div v-else data-messages-line><slot name="start" /></div>
          <MessageDays
            :messages="messages" :author-of="authorOf" :me="me" :turns="variant === 'turns'" :new-from="newFrom" :opening="opening" :group-minutes="groupMinutes" :has-actions="$slots.actions !== undefined" :can-recall="canRecall"
            @read="emit('read')" @retry="emit('retry', $event)" @recall="emit('recall', $event)"
          >
            <template #author="scope"><slot name="author" v-bind="scope">{{ scope.author.name }}</slot></template>
            <template #text="scope"><slot name="text" v-bind="scope">{{ scope.message.text }}</slot></template>
            <template #extras="scope"><slot name="extras" v-bind="scope" /></template>
            <template #actions="scope"><slot name="actions" v-bind="scope" /></template>
          </MessageDays>
        </template>
        <div v-else-if="!error" class="ui-messages__empty"><slot name="empty"><EmptyState icon="message-square" :title="t('ui.messagesEmpty')" /></slot></div>
        <div data-messages-end><slot name="end" /></div>
        <p v-if="variant === 'rows' || typists" class="ui-messages__typing"><template v-if="typists"><span class="ui-messages__dots" aria-hidden="true"><span /><span /><span /></span>{{ typists }}</template></p>
      </div></div>
    </div>
    <Transition name="ui-messages-jump">
      <!-- A line of its own: over the messages it covered the words and the buttons that stand last. -->
      <div v-if="unseen > 0 || far" class="ui-messages__below">
        <Button size="sm" variant="ghost" class="ui-messages__jump" @click="jump"><template #icon><Icon name="arrow-down" /></template>{{ waits ?? (unseen > 0 ? t('ui.messagesNew', { n: unseen }, unseen) : t('ui.jumpToLatest')) }}</Button>
      </div>
    </Transition>
    <span ref="after" tabindex="-1" class="ui-messages__edge" />
    <p class="ui-visually-hidden" aria-live="polite"><span :key="said.nth">{{ said.text }}</span></p>
  </div>
</template>

<style scoped src="./MessageList.css"></style>
