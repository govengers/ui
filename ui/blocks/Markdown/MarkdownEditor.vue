<script setup lang="ts" generic="Params extends object, Response">
// MarkdownEditor: one box to write markdown in. Write and Preview keep their height; the tools stand
// over the text and, on a narrow box, under it, near the thumb. Pictures are pasted, dropped or picked
// and go through the pair's Client.upload or a function; a table or an address in the clipboard becomes markdown.
// The text logic is editing.ts and paste.ts, the pictures are pictures.ts, the @ is mentions.ts.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { UploadTarget } from '@/api/runtime'
import { useLivePair } from '@/api/vue'
import Button from '../../Button/Button.vue'
import { useControl, useTextRules } from '../../Field/field'
import Icon from '../../Icon/Icon.vue'
import Tabs from '../../Tabs/Tabs.vue'
import { formatBytes } from '../../format'
import { moveActive } from '../../listbox'
import { caretPlace, onScreen } from './caret'
import { applyReplacement, continueList, format, formatsAt, indentList, ownLine, quoteMarkdown, type Format, type Replacement } from './editing'
import MarkdownMentions from './MarkdownMentions.vue'
import MarkdownTools from './MarkdownTools.vue'
import MarkdownView from './MarkdownView.vue'
import { useMentions, type MentionOption } from './mentions'
import { addressOf, rowsOf, rowsOfTabs, tableMarkdown } from './paste'
import { usePictures, type SendPicture } from './pictures'
import { setTask } from './tasks'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** The textarea's name (D23), the field the agent fills. */
  name: string
  /** The height it starts with, in lines; it grows with the text. */
  rows?: number | undefined
  /** `sm`: for a reply under something. The text on top, five tools and `actions` in one row under it. */
  size?: 'sm' | 'md' | undefined
  placeholder?: string | undefined
  disabled?: boolean | undefined
  /** Most characters: counted in the Field, nothing is cut off. */
  limit?: number | undefined
  /** The upload descriptor, e.g. `uploads.uploadFile`, or a function that sends one picture; either enables images. */
  upload?: UploadTarget<Params, Response, string> | SendPicture<Response> | undefined
  uploadParams?: Params | undefined
  /** The URL an uploaded image is shown from, out of the upload's answer; required unless a function answers the URL itself. */
  imageUrl?: ((response: Response) => string) | undefined
  /** Bytes per image. */
  maxSize?: number | undefined
  /** Suggestions for the text after an @; none switches mentions off. */
  mentions?: ((query: string) => MentionOption[] | Promise<MentionOption[]>) | undefined
  /** Who is meant by an @ that stands in the text already, for the preview: `{ ada: 'Ada Winterfeld' }`. */
  names?: Readonly<Record<string, string>> | undefined
}>(), { size: 'md' })

const model = defineModel<string>({ default: '' })
const emit = defineEmits<{
  /** How many images are on their way: the text holds them only when they are there. */
  uploading: [pending: number]
  /** Ctrl or Cmd with Enter. */
  submit: []
}>()
defineSlots<{
  /** The buttons that send the text, at the end of the box: a primary Button of size `sm`. */
  actions?: () => unknown
}>()

const { t, locale } = useI18n()
const { native, box } = useControl()
/** Only an upload through livewire needs the provided pair: a comment box without pictures stands anywhere. */
const pair = typeof props.upload === 'object' ? useLivePair() : undefined
const uid = useId()
const preview = ref(false)
const area = ref<HTMLTextAreaElement | null>(null)
const tools = ref<InstanceType<typeof MarkdownTools> | null>(null)
const picker = ref<HTMLInputElement | null>(null)
/** What did not go in: refused at once, or lost on the way and then with its file. They stay until somebody has dealt with them. */
const problems = shallowRef<readonly { text: string; file?: File }[]>([])
const tell = (text: string, file?: File): void => { problems.value = [...problems.value, { text, ...(file ? { file } : {}) }] }
const settle = (problem: { text: string }): void => {
  problems.value = problems.value.filter((each) => each !== problem)
  area.value?.focus()
}
const checkText = useTextRules(area, () => props.limit)
const lines = computed(() => props.rows ?? (props.size === 'sm' ? 2 : 6))

/** What was written here and the page has not handed back yet: any other text is the page's own, also one that once stood here. */
const written: string[] = []
let foreign = false
function write(text: string): void {
  if (text !== (written.at(-1) ?? model.value)) written.push(text)
  model.value = text
}
watch(model, (text) => {
  const at = written.indexOf(text)
  foreign = at < 0
  written.splice(0, foreign ? written.length : at + 1)
  // The page took the text away under the open list: sent, or another record.
  if (foreign) closeMentions()
}, { flush: 'sync' })

/** Applies an edit through insertText, so the browser's undo history keeps it. */
function replace(edit: Replacement): void {
  const element = area.value
  if (element === null || preview.value) {
    write(applyReplacement(model.value, edit))
    return
  }
  element.focus()
  element.setSelectionRange(edit.from, edit.to)
  const command = edit.insert === '' ? 'delete' : 'insertText'
  if ((edit.from === edit.to && edit.insert === '') || !document.execCommand(command, false, edit.insert)) {
    element.setRangeText(edit.insert, edit.from, edit.to)
    write(element.value)
  }
  element.setSelectionRange(edit.start, edit.end)
}

// What is on at the caret.
const active = ref<ReadonlySet<Format>>(new Set())
function look(): void {
  const element = area.value
  if (element && document.activeElement === element) active.value = formatsAt(element.value, element.selectionStart, element.selectionEnd)
}
onMounted(() => document.addEventListener('selectionchange', look))
onBeforeUnmount(() => document.removeEventListener('selectionchange', look))

function applyFormat(kind: Format): void {
  const element = area.value
  if (element === null || props.disabled) return
  replace(format(element.value, element.selectionStart, element.selectionEnd, kind))
  look()
}

const { options: suggestions, active: chosen, at: mentionStart, known, update: updateMentions, choose, close: closeMentions } = useMentions({ field: () => area.value, find: () => props.mentions, put: replace })
/** Where the list hangs: laid out once per letter, not per frame. */
const mentionPlace = computed(() => (model.value, caretPlace(area.value!, mentionStart.value)))
const allNames = computed(() => ({ ...known, ...props.names }))

function onInput(event: Event): void {
  checkText()
  write((event.target as HTMLTextAreaElement).value)
  void updateMentions()
}

/** The keys of the open list; true when it took the key. */
function inMentions(event: KeyboardEvent): boolean {
  const count = suggestions.value.length
  // With a modifier a key is somebody else's: Ctrl with Enter sends, Shift with Tab goes back.
  if (count === 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') chosen.value = moveActive(chosen.value, count, event.key) ?? 0
  else if (event.key === 'Enter' || event.key === 'Tab') choose(suggestions.value[chosen.value]!)
  else if (event.key === 'Escape') {
    event.stopPropagation()
    closeMentions()
  } else return false
  event.preventDefault()
  return true
}

function onKeydown(event: KeyboardEvent): void {
  if (event.isComposing || inMentions(event)) return
  const { selectionStart: start, selectionEnd: end, value } = event.target as HTMLTextAreaElement
  const command = event.metaKey || event.ctrlKey
  if (event.key === 'F10' && event.altKey) tools.value?.focus()
  else if (event.key === 'Enter' && command) {
    closeMentions()
    // A key that is held down sends once.
    if (!event.repeat) emit('submit')
  }
  else if (command && !event.shiftKey && !event.altKey && ['b', 'i'].includes(event.key.toLowerCase())) applyFormat(event.key.toLowerCase() === 'b' ? 'bold' : 'italic')
  else if (command || event.altKey) return
  else {
    const edit = event.key === 'Enter' && !event.shiftKey && start === end ? continueList(value, start) : event.key === 'Tab' ? indentList(value, start, end, event.shiftKey) : null
    if (!edit) return
    replace(edit)
  }
  event.preventDefault()
}

// Images: named in the foot while they are on their way, in the text once they are there.

const drawn = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']
const imageTypes = computed(() => (typeof props.upload === 'object' ? props.upload.contentTypes.filter((type) => type.startsWith('image/')) : props.upload ? drawn : []))
const takesImages = computed(() => props.upload !== undefined && imageTypes.value.length > 0 && !props.disabled)

const { list: pictures, add, cancel } = usePictures({
  text: model,
  mine: () => !foreign,
  async send(file, progress, signal) {
    const onProgress = (loaded: number, total: number | null): void => progress(total ? Math.round(loaded / total * 100) : undefined)
    const response = typeof props.upload === 'function' ? await props.upload(file, { signal, onProgress })
      : await pair!.value.client.upload(props.upload!, props.uploadParams ?? ({} as Params), file, { multipart: true, filename: file.name, signal, onProgress })
    const url = props.imageUrl ? props.imageUrl(response) : response
    if (typeof url !== 'string') throw new Error('MarkdownEditor: upload needs imageUrl')
    return url
  },
  put(edit) {
    const element = area.value
    // The person is somewhere else by now: the focus stays there.
    if (!element || document.activeElement !== element) write(applyReplacement(model.value, edit))
    else {
      const length = edit.insert.length
      const [start, end] = [element.selectionStart, element.selectionEnd].map((at) => (at >= edit.from ? at + length : at))
      replace({ ...edit, start: start!, end: end! })
    }
  },
  failed: (file) => tell(t('ui.uploadFailed', { name: file.name }), file),
  pending: (count) => emit('uploading', count),
})

/** The types it takes, as people call them: "PNG or JPEG". */
const typeNames = computed(() => new Intl.ListFormat(locale.value, { type: 'disjunction' }).format(imageTypes.value.map((type) => ({ webp: 'WebP', 'svg+xml': 'SVG' })[type.slice(6)] ?? type.slice(6).toUpperCase())))
/** Uploads the files of an accepted image type; the others are named in the problems. */
function addImages(files: readonly File[]): void {
  if (files.length === 0 || !takesImages.value) return
  // What was refused has been read by now; what was lost on the way is still missing.
  problems.value = problems.value.filter(({ file }) => file !== undefined)
  for (const file of files) {
    if (!imageTypes.value.includes(file.type)) tell(t('ui.notAnImage', { name: file.name, types: typeNames.value }))
    else if (props.maxSize !== undefined && file.size > props.maxSize) tell(t('ui.fileTooLarge', { name: file.name, max: formatBytes(props.maxSize, locale.value) }))
    else add(file, area.value?.selectionEnd ?? model.value.length)
  }
}
function again(problem: { text: string; file?: File }): void {
  settle(problem)
  addImages([problem.file!])
}

function onPaste(event: ClipboardEvent): void {
  const { selectionStart: start, selectionEnd: end, value } = event.target as HTMLTextAreaElement
  const [html, plain] = ['text/html', 'text/plain'].map((type) => event.clipboardData?.getData(type) ?? '')
  const rows = html ? rowsOf(html) : rowsOfTabs(plain!)
  const files = [...event.clipboardData?.files ?? []].filter((file) => imageTypes.value.includes(file.type))
  // Over the address of a link it is that address, not another link.
  const address = start < end && value.slice(start - 2, start) !== '](' ? addressOf(plain!) : undefined
  // A spreadsheet puts a picture of its cells beside them: the cells are meant.
  if (rows.length > 0) replace({ ...ownLine(value.slice(0, start) + value.slice(end), start, tableMarkdown(rows), true), to: end })
  else if (files.length > 0) addImages(files)
  else if (address) replace({ from: start, to: end, insert: `[${value.slice(start, end)}](${address})`, start: end + address.length + 4, end: end + address.length + 4 })
  else return
  event.preventDefault()
}

const over = ref(false)
const carriesFiles = (event: DragEvent): boolean => props.upload !== undefined && (event.dataTransfer?.types ?? []).includes('Files')
function onDragover(event: DragEvent): void {
  if (!carriesFiles(event)) return
  event.preventDefault()
  over.value = takesImages.value
}
function onDragleave(event: DragEvent): void {
  if (!(event.currentTarget as Element).contains(event.relatedTarget as Node | null)) over.value = false
}
// Every file drop is ours once we take files: the browser's own drop would open the file in the
// tab and lose the text. Text drags keep the textarea's native drop.
function onDrop(event: DragEvent): void {
  over.value = false
  if (!carriesFiles(event)) return
  event.preventDefault()
  addImages([...event.dataTransfer?.files ?? []])
}
function onPick(): void {
  addImages([...picker.value?.files ?? []])
  if (picker.value) picker.value.value = ''
}

// Preview: never lower than the text was, so nothing under the box jumps up; with pictures it grows as far as the text may.
const height = ref(0)
watch(preview, async (on) => {
  if (on) height.value = area.value?.offsetHeight ?? 0
  else if (document.hasFocus()) {
    await nextTick()
    if (document.activeElement === document.body) area.value?.focus()
  }
}, { flush: 'pre' })
const modes = computed(() => [{ value: 'write', label: t('ui.write') }, { value: 'preview', label: t('ui.preview') }])

/** Escape in the tools: back to the text, also out of its preview. */
async function leave(): Promise<void> {
  if (preview.value) {
    preview.value = false
    await nextTick()
  }
  area.value?.focus()
}

/** Puts what somebody else wrote under the text as a quote; the caret stands below it. */
async function quote(said: string): Promise<void> {
  preview.value = false
  await nextTick()
  replace(quoteMarkdown(model.value, said))
}

defineExpose({ focus: () => area.value?.focus(), quote })
</script>

<script lang="ts">
export type { MentionOption } from './mentions'
</script>

<template>
  <div
    v-bind="box" class="ui-markdown-editor ui-control" :data-size="size" :data-over="over || undefined" :data-disabled="disabled || undefined"
    @dragenter="onDragover" @dragover="onDragover" @dragleave="onDragleave" @drop="onDrop"
  >
    <Tabs v-if="size === 'md'" class="ui-markdown-editor__modes" :model-value="preview ? 'preview' : 'write'" :items="modes" size="sm" :label="t('ui.editorMode')" @update:model-value="(value) => (preview = value === 'preview')" />
    <textarea
      v-show="!preview"
      v-bind="native"
      ref="area"
      class="ui-markdown-editor__text ui-control__native"
      :style="{ '--ui-textarea-rows': lines }"
      :name="name"
      :rows="lines"
      :value="model"
      :placeholder="placeholder"
      :disabled="disabled"
      :aria-autocomplete="mentions ? 'list' : undefined"
      :aria-controls="suggestions.length > 0 ? `${uid}-mentions` : undefined"
      :aria-activedescendant="suggestions.length > 0 ? `${uid}-mentions-${chosen}` : undefined"
      @input="onInput"
      @keydown="onKeydown"
      @click="updateMentions"
      @keyup.left.right.home.end="updateMentions"
      @blur="closeMentions"
      @paste="onPaste"
    />
    <div v-if="preview" class="ui-markdown-editor__preview" :style="{ minHeight: `${height}px` }">
      <MarkdownView v-if="model.trim() !== ''" :source="model" :names="allNames" :editable="!disabled" @task="(index, done) => write(setTask(model, index, done))" />
      <p v-else class="ui-markdown-editor__empty">{{ t('ui.nothingToPreview') }}</p>
    </div>
    <MarkdownTools
      ref="tools" class="ui-markdown-editor__tools" :inert="size === 'md' && preview" :active="active" :disabled="disabled" :pictures="takesImages" :preview="size === 'sm' ? preview : undefined" :few="size === 'sm'"
      @format="applyFormat" @picture="picker?.click()" @preview="preview = !preview" @leave="leave"
    />
    <input v-if="takesImages" ref="picker" type="file" hidden multiple :accept="imageTypes.join(',')" @change="onPick">
    <div v-if="$slots.actions" class="ui-markdown-editor__actions"><slot name="actions" /></div>
    <div v-if="pictures.length > 0 || problems.length > 0 || takesImages" class="ui-markdown-editor__foot">
      <span v-for="picture in pictures" :key="picture.key" class="ui-markdown-editor__picture">
        <span class="ui-markdown-editor__name">{{ picture.name }}</span>
        <span role="status">{{ picture.percent === undefined ? t('ui.uploading') : t('ui.uploadPercent', { n: picture.percent }) }}</span>
        <Button size="sm" variant="ghost" :label="t('ui.cancelUpload', { name: picture.name })" @click="cancel(picture.key)"><template #icon><Icon name="x" /></template></Button>
      </span>
      <div class="ui-markdown-editor__problems" role="alert">
        <div v-for="problem in problems" :key="problem.text" class="ui-markdown-editor__problem">
          <p>{{ problem.text }}</p>
          <Button v-if="problem.file" size="sm" variant="ghost" @click="again(problem)">{{ t('ui.retry') }}</Button>
          <Button size="sm" variant="ghost" :label="t('ui.close')" @click="settle(problem)"><template #icon><Icon name="x" /></template></Button>
        </div>
      </div>
      <p v-if="pictures.length === 0 && problems.length === 0 && !preview" class="ui-markdown-editor__hint">{{ t('ui.pasteImages') }}</p>
    </div>
    <div v-if="over" class="ui-markdown-editor__over">{{ t('ui.dropImages') }}</div>
    <MarkdownMentions v-if="suggestions.length > 0" :id="`${uid}-mentions`" :options="suggestions" :active="chosen" :anchor="() => onScreen(area!, mentionPlace)" @choose="choose" @close="closeMentions" />
  </div>
</template>

<style scoped src="./editor.css"></style>
