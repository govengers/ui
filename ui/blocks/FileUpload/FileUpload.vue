<script setup lang="ts" generic="Params extends object, Response, Query extends object, Row extends UploadRow">
// FileUpload: a place to drop, paste and choose files, and the list of them: each on its way with its
// share, to be stopped, tried again or taken away, and those the server has. What happens to a file is
// useUploads.ts, the merging of both lists uploads.ts, the dropping ui/fileDrop.ts, a row is a FileTile.
import { computed, nextTick, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ListResponse, LiveTarget, MutationTarget, UploadTarget } from '@/api/runtime'
import { useLiveConnection, useLiveList, type UseLiveListOptions } from '@/api/vue'
import Button from '../../Button/Button.vue'
import { useConfirm } from '../../Dialog/confirm'
import FileTile from '../../FileTile/FileTile.vue'
import { typeNames, usePictures } from '../../FileTile/file'
import { rememberFocus } from '../../focus'
import { formatBytes, formatDate } from '../../format'
import Icon from '../../Icon/Icon.vue'
import ProgressBar from '../../ProgressBar/ProgressBar.vue'
import { vWithin } from '../../rows'
import Skeleton from '../../Skeleton/Skeleton.vue'
import { errorText } from '../../submit'
import { useUndo } from '../../undo'
import DropOverlay from './DropOverlay.vue'
import FileDropzone from './FileDropzone.vue'
import { families, useUploads, type SendFile } from './useUploads'
import type { Entry, UploadRow } from './uploads'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  /** The upload descriptor, e.g. `uploads.uploadFile`, or a function that sends one file. */
  upload: UploadTarget<Params, Response, string> | SendFile<Response>
  params?: Params | undefined
  /** The files that are there: a live read, or rows the page holds. A live read is read once. */
  files?: LiveTarget<Query, ListResponse<Row>> | readonly Row[] | undefined
  /** The filter document of the live read, e.g. the files of one customer. Read once. */
  filter?: unknown
  /** Types that are taken; those of the descriptor without it. */
  accept?: readonly string[] | undefined
  /** Bytes per file. */
  maxSize?: number | undefined
  /** Files in the list, those on their way included; 1 makes the picker single. */
  maxFiles?: number | undefined
  /** Takes a file away by `{ id }`, or a function; without it those that are there stay. It asks first, except for what was added in this visit. */
  remove?: MutationTarget<{ id: string }, undefined, unknown> | ((id: string) => Promise<unknown>) | undefined
  /** The way back from `remove`: then nothing is asked, and a toast takes it back. Needs `provideUndo()` in the application. */
  restore?: MutationTarget<{ id: string }, undefined, unknown> | ((id: string) => Promise<unknown>) | undefined
  /** The name of the file input, the field the agent sets. */
  name: string
  /** `zone` while there is none and `line` above a list, unless one is set. */
  shape?: 'zone' | 'line' | 'button' | undefined
  /** In place of "Choose files". */
  label?: string | undefined
  /** The whole window takes files, and says so with this sentence: "Drop to add to Contracts / Leases". */
  anywhere?: boolean | string | undefined
  disabled?: boolean | undefined
  /** What the server's words for a state mean: `{ scanning: 'Looking for viruses' }`. */
  statusLabels?: Readonly<Record<string, string>> | undefined
  /** `@open`: a press on a file that is there, for a Lightbox. Without it a file with a `url` is a link to it. */
  onOpen?: ((file: Row) => void) | undefined
}>(), { anywhere: false })
const emit = defineEmits<{
  /** One file is there; the answer of the server. */
  uploaded: [response: Response]
  /** One that was there is gone, by its X or because the next one took its place: for a form that keeps the ids. */
  removed: [id: string]
  /** At least one is on its way, or none any more: a form waits with Send. */
  busy: [busy: boolean]
}>()

const { t, locale } = useI18n()
const id = useId()
const isLive = props.files !== undefined && !Array.isArray(props.files)
const live = isLive ? useLiveList(props.files as LiveTarget<Query, ListResponse<Row>>, (props.filter === undefined ? {} : { filter: props.filter }) as UseLiveListOptions<Query>) : undefined
const rows = computed(() => (live ? live.items.value : (props.files as readonly Row[] | undefined)))
type Call = NonNullable<typeof props.remove>
const connection = [props.remove, props.restore].some((call) => call && typeof call !== 'function') ? useLiveConnection() : undefined
const byId = (call: Call | undefined): ((id: string) => Promise<unknown>) | undefined => (call === undefined || typeof call === 'function' ? call : (id) => connection!.value.call(call, { id }, undefined))
const removeRow = computed(() => byId(props.remove))

/** Not known yet, or not to be had: no list is then no "there is nothing". */
const waits = computed(() => live?.loading.value ?? false)
const lost = computed(() => live?.error.value && errorText(live.error.value, t))
async function readAgain(): Promise<void> {
  const back = rememberFocus()
  live?.retry()
  await nextTick()
  back()
}

const { entries, all, busy, full, arrived, accept, add, retry, retryAll, remove, take: takeAway, back: bringBack } = useUploads<Params, Response>(() => ({
  upload: props.upload, params: props.params, accept: props.accept, maxSize: props.maxSize, maxFiles: props.maxFiles,
  rows: rows.value as readonly UploadRow[] | undefined, unknown: waits.value || Boolean(lost.value),
  remove: removeRow.value, done: (response) => emit('uploaded', response), removed: (id) => emit('removed', id),
}))
watch(busy, (runs) => emit('busy', runs))
const pictureOf = usePictures(() => entries.value.flatMap(({ key, upload }) => (upload?.file ? [[key, upload.file] as const] : [])), () => entries.value.map(({ key }) => key))

const shaped = computed(() => props.shape ?? (entries.value.length === 0 && !waits.value && !lost.value ? 'zone' : 'line'))
const isFull = computed(() => props.maxFiles !== undefined && props.maxFiles > 1 && entries.value.filter(({ status }) => status !== 'failed' && status !== 'refused').length >= props.maxFiles)
const bytes = (size: number): string => formatBytes(size, locale.value)
const hint = computed(() => {
  const types = typeNames(accept.value, families(t))
  const text = [
    types.length > 0 ? new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(types) : undefined,
    props.maxSize === undefined ? undefined : t('ui.maxFileSize', { max: bytes(props.maxSize) }),
    props.maxFiles !== undefined && props.maxFiles > 1 ? t('ui.atMostFiles', { n: props.maxFiles }) : undefined,
  ].filter(Boolean).join(', ')
  return text.charAt(0).toUpperCase() + text.slice(1)
})
const words = computed(() => props.label ?? (props.maxFiles === 1 && entries.value.some(({ status }) => status === 'ready') ? t('ui.chooseOther') : undefined))

/** The line about all of them stays once it is there, and says how it ended: if it went with the last file, every row would move up under the pointer. */
const told = ref(false)
watch(() => all.value.files + all.value.refused, (files) => { told.value = files > 1 || (told.value && files > 0) })
/** One that was never sent is one that is not there: three of four with a tick would send somebody home without the fourth. */
const count = computed(() => {
  const { files, there, failed, refused } = all.value
  if (!busy.value && failed + refused === 0) return t('ui.filesDone', { n: there }, there)
  return [t('ui.filesOf', { done: there, n: files + refused }), failed > 0 ? t('ui.filesFailed', { n: failed }) : undefined, refused > 0 ? t('ui.filesRefused', { n: refused }) : undefined].filter(Boolean).join(', ')
})
const ended = computed(() => (busy.value ? undefined : all.value.failed + all.value.refused > 0 ? 'failed' : 'done'))
const retryable = computed(() => entries.value.filter(({ status, upload }) => status === 'failed' && upload?.retryable).length)

/** Twelve can be looked over; two hundred are a page of their own, that comes when somebody wants it. */
const most = 12
const allShown = ref(false)
/** A live read answers so many and no more; what lies behind them is said, not kept quiet. */
const beyond = computed(() => Math.max(0, (live?.total.value ?? 0) - (live?.items.value.length ?? 0)))
const shown = computed(() => (allShown.value || entries.value.length <= most + 1 ? entries.value : entries.value.slice(0, most)))

const settled = (entry: Entry): boolean => !['waiting', 'sending', 'failed', 'refused'].includes(entry.status)
function stateOf(entry: Entry): 'waiting' | 'sending' | 'checking' | 'done' | undefined {
  if (entry.status === 'waiting' || entry.status === 'sending') return entry.status
  if (settled(entry) && entry.status !== 'ready') return props.statusLabels?.[entry.status] ? undefined : 'checking'
  return entry.own !== undefined && arrived.has(entry.own) ? 'done' : undefined
}
function detailOf(entry: Entry): string {
  const said = entry.status === 'ready' ? undefined : props.statusLabels?.[entry.status]
  return [bytes(entry.size), said ?? (entry.row?.createdAt ? formatDate(entry.row.createdAt, locale.value) : undefined)].filter(Boolean).join(', ')
}
const removable = (entry: Entry): boolean => !settled(entry) || (!props.disabled && removeRow.value !== undefined && entry.id !== undefined) || (rows.value === undefined && entry.upload !== undefined)
const removeWords = (entry: Entry): string => t(entry.status === 'waiting' || entry.status === 'sending' ? 'ui.cancelFile' : 'ui.removeFile', { name: entry.name })
const named = computed(() => ({ upload: typeof props.upload === 'function' ? undefined : props.upload.name, remove: typeof props.remove === 'function' ? undefined : props.remove?.name }))

// What the person does moves the rows; a file a colleague adds is simply there.
const moving = ref(false)
let rest: ReturnType<typeof setTimeout> | undefined
function mine(act: () => void): void {
  moving.value = true
  clearTimeout(rest)
  rest = setTimeout(() => { moving.value = false }, 600)
  act()
}
function take(files: Iterable<File>, unread: readonly string[] = []): void {
  if (!props.disabled) mine(() => add(files, unread))
}
const confirm = useConfirm()
const undo = props.restore === undefined ? undefined : useUndo()
/**
 * X on what is on its way, was refused or came in this visit takes it away: the person still has it. A file
 * that was there before goes with a way back, or after a question where there is none, also when it was picked once more.
 */
async function away(entry: Entry): Promise<void> {
  const back = rememberFocus()
  let gone: Promise<unknown> | undefined
  const id = !entry.earlier || removeRow.value === undefined ? undefined : entry.id
  if (id === undefined) mine(() => { gone = remove(entry) })
  else if (undo) {
    const restore = byId(props.restore)!
    mine(() => { gone = undo.change({ text: t('ui.fileRemoved', { name: entry.name }), do: () => takeAway(entry), undo: async () => { await restore(id); bringBack(id) } }) })
  } else {
    gone = confirm({ title: t('ui.fileRemoveAsk', { name: entry.name }), text: t('ui.fileRemoveText'), action: t('ui.fileRemoveYes'), danger: true, call: named.value.remove, run: () => { mine(() => { gone = takeAway(entry) }); return gone } })
  }
  await gone
  await nextTick()
  back()
}
/** The Button goes with the press; the line that says how it goes on takes the focus. */
const line = ref<HTMLElement | null>(null)
function againAll(): void {
  retryAll()
  line.value?.focus()
}
/** Retry goes with the press: the focus stays on the row, whose words say how it goes on. */
function again(entry: Entry, event: Event): void {
  const row = (event.currentTarget as Element).closest<HTMLElement>('.ui-file-upload__row')
  if (entry.upload) retry(entry.upload)
  if (entry.upload?.state !== 'failed') row?.focus()
}

/** Said once for what the person cannot see happen: not every percent, and not each file of ten. */
const news = ref('')
watch(() => [busy.value, all.value.there, entries.value.filter(({ status }) => status === 'failed' || status === 'refused').map(({ key }) => key).join()] as const, ([runs, there, wrong], [, , before]) => {
  if (wrong !== before && wrong !== '') {
    news.value = entries.value.filter(({ key, error }) => error && !before.split(',').includes(key)).map(({ name, error }) => `${name}: ${error}`).join(' ')
  } else if (!runs && there > 0) news.value = ended.value === 'failed' ? count.value : t('ui.filesThere', { n: there }, there)
})

defineExpose({ add: take })
</script>

<template>
  <div class="ui-file-upload" data-file-place v-bind="{ class: $attrs['class'], style: $attrs['style'] as string }">
    <FileDropzone
      v-if="!isFull"
      v-bind="{ ...$attrs, class: undefined, style: undefined }"
      :name="name"
      :accept="accept"
      :multiple="maxFiles !== 1"
      :shape="shaped"
      :hint="hint"
      :label="words"
      :filled="entries.some(settled)"
      :disabled="disabled"
      :paste="!anywhere"
      :described-by="full ? `${id}-full` : undefined"
      @add="take"
    />
    <DropOverlay v-if="anywhere" :title="typeof anywhere === 'string' ? anywhere : undefined" :accept="accept" :max-size="maxSize" :disabled="disabled || isFull" @files="take" />
    <div v-if="full" :id="`${id}-full`" class="ui-file-upload__full" role="alert">
      <Icon name="circle-exclamation-point" size="sm" /><p>{{ full }}</p>
      <Button variant="ghost" size="sm" :label="t('ui.close')" @click="full = ''"><template #icon><Icon name="x" /></template></Button>
    </div>
    <div v-if="told" ref="line" class="ui-file-upload__all" tabindex="-1" :data-state="ended">
      <Icon v-if="ended" :name="ended === 'failed' ? 'circle-exclamation-point' : 'check'" size="sm" />
      <span>{{ count }}</span>
      <span v-if="busy && all.left > 0" class="ui-file-upload__left">{{ t('ui.bytesLeft', { left: bytes(all.left) }) }}</span>
      <Button v-else-if="!busy && retryable > 1" size="sm" :data-action="named.upload" @click="againAll">{{ t('ui.retryFiles', { n: retryable }) }}</Button>
      <ProgressBar v-if="busy" :label="count" :value="all.share" />
    </div>
    <div v-if="lost" class="ui-file-upload__full" role="alert">
      <Icon name="circle-exclamation-point" size="sm" /><p>{{ t('ui.filesNotLoaded') }} {{ lost }}</p>
      <Button size="sm" @click="readAgain">{{ t('ui.retry') }}</Button>
    </div>
    <Skeleton v-if="waits" shape="row" lead="square" :count="3" />
    <TransitionGroup v-if="entries.length > 0" v-within="moving" tag="ul" class="ui-file-upload__list" :name="moving ? 'ui-list' : 'ui-file-upload-none'" :css="moving" @before-leave="(row) => row.toggleAttribute('inert', true)">
      <li v-for="entry in shown" :key="entry.key" class="ui-file-upload__row" tabindex="-1">
        <FileTile
          bare
          :name="entry.name"
          :size="entry.size"
          :type="entry.type"
          :src="pictureOf(entry.key) ?? entry.row?.thumbnail ?? undefined"
          :detail="detailOf(entry)"
          :state="stateOf(entry)"
          :progress="entry.progress"
          :error="entry.error"
          :href="settled(entry) && !onOpen ? (entry.row?.url ?? undefined) : undefined"
          :on-open="settled(entry) && onOpen && entry.row ? () => onOpen?.(entry.row as Row) : undefined"
        >
          <template v-if="removable(entry) || entry.upload?.retryable" #actions>
            <Button v-if="entry.status === 'failed' && entry.upload?.retryable" size="sm" :aria-label="t('ui.retryFile', { file: entry.name })" :data-action="named.upload" @click="(event: MouseEvent) => again(entry, event)">{{ t('ui.retry') }}</Button>
            <Button v-if="removable(entry)" variant="ghost" size="sm" :label="removeWords(entry)" :data-action="settled(entry) ? named.remove : undefined" @click="away(entry)">
              <template #icon><Icon name="x" /></template>
            </Button>
          </template>
        </FileTile>
      </li>
    </TransitionGroup>
    <Button v-if="shown.length < entries.length" class="ui-file-upload__more" variant="ghost" size="sm" @click="allShown = true">{{ t('ui.showMore', { n: entries.length - shown.length }) }}</Button>
    <p v-if="beyond > 0 && shown.length === entries.length" class="ui-file-upload__beyond">{{ t('ui.filesBeyond', { n: beyond }, beyond) }}</p>
    <p class="ui-visually-hidden" role="status">{{ news }}</p>
  </div>
</template>

<style scoped>
.ui-file-upload { display: grid; gap: var(--ui-space-3); min-width: 0; }
.ui-file-upload__list { position: relative; margin: 0; padding: 0; list-style: none; }
.ui-file-upload__row { width: 100%; border-block-end: var(--ui-border-width) solid var(--ui-divider); background: inherit; }
.ui-file-upload__row:last-child { border-block-end-color: transparent; }
.ui-file-upload__row:focus-visible { outline-offset: -2px; }

.ui-file-upload__all { position: relative; display: flex; align-items: center; gap: var(--ui-space-2); min-height: calc(var(--ui-control-h-sm) + var(--ui-space-2)); padding-block-end: var(--ui-space-2); color: var(--ui-ink-2); font-size: var(--ui-text-sm); font-variant-numeric: tabular-nums lining-nums; }
.ui-file-upload__all > :is(.ui-file-upload__left, .ui-button) { margin-inline-start: auto; }
.ui-file-upload__all > .ui-progress-bar { position: absolute; inset-inline: 0; inset-block-end: 0; }
.ui-file-upload__all[data-state="done"] > .ui-icon { color: var(--ui-success-ink); }
.ui-file-upload__all[data-state="failed"] > .ui-icon { color: var(--ui-danger); }
.ui-file-upload__more { justify-self: start; }
.ui-file-upload__beyond { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }

.ui-file-upload__full { display: flex; align-items: center; gap: var(--ui-space-2); color: var(--ui-danger); font-size: var(--ui-text-sm); }
.ui-file-upload__full > p { flex: 1; }
</style>
