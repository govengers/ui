// useUploads: what happens to files between the moment they are picked and the moment the server has
// them. Checks them, sends three at a time, counts the bytes, stops, tries again, goes on when the
// connection is back. FileUpload draws it; a message box or a page with a list of its own can use it alone.
import { computed, effectScope, onBeforeUnmount, reactive, ref, shallowReactive, watch, type ComputedRef, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { idempotencyKey, type UploadTarget } from '@/api/runtime'
import { useLivePair } from '@/api/vue'
import { own } from '../../changed'
import { accepts, typeNames } from '../../FileTile/file'
import { formatBytes, formatPercent } from '../../format'
import { errorText, fieldText } from '../../submit'
import { toast } from '../../Toast/toast'
import { entriesOf, fail, isFile, onItsWay, replaceable, room, share, start, succeed, sum, type Entry, type Sum, type Upload, type UploadRow } from './uploads'

export interface SendOptions {
  /** Aborts when the person stops it. */
  signal: AbortSignal
  /** The same for every try of one file. */
  idempotencyKey: string
  /** Tells how far it is, in bytes. Leave it out and the bar shows no share. */
  onProgress: (sent: number, total: number | null) => void
}
/** Sends one file another way than through livewire: to a signed address of a bucket, into a store of a test. */
export type SendFile<Response> = (file: File, options: SendOptions) => Promise<Response>

export interface UploadsOptions<Params extends object, Response> {
  upload: UploadTarget<Params, Response, string> | SendFile<Response>
  params?: Params | undefined
  /** Types that are taken, as in `accept` of an input. Those of the target without it. */
  accept?: readonly string[] | undefined
  /** Bytes per file. */
  maxSize?: number | undefined
  maxFiles?: number | undefined
  /** The server's rows, when the page shows them in the same list. */
  rows?: readonly UploadRow[] | undefined
  /** The server has not said yet what is there, or could not: what it answers may have been there before. */
  unknown?: boolean | undefined
  done?: ((response: Response) => void) | undefined
  /** Takes a file away that is there. */
  remove?: ((id: string) => Promise<unknown>) | undefined
  /** One that was there is not there any more: taken away, or replaced by the next one. */
  removed?: ((id: string) => void) | undefined
}

export interface Uploads {
  /** Everything to show, this page's own on top. */
  entries: ComputedRef<Entry[]>
  /** The files of this page, together. */
  all: ComputedRef<Sum>
  /** At least one is on its way. */
  busy: ComputedRef<boolean>
  /** Why something could not be done, and which files were not taken because there is no room for more; empty otherwise. Emptied by hand, it is read. */
  full: Ref<string>
  /** Who has just come up, for a moment, by the `own` of their entry: their tick. */
  arrived: ReadonlySet<number>
  accept: ComputedRef<readonly string[]>
  /** `unread`: names of what the browser could not open, a file of a dropped folder: they stand in the list, for they are missing. */
  add(files: Iterable<File>, unread?: readonly string[]): void
  retry(upload: Upload): void
  /** Every one that failed and can be tried again, in the order they came. */
  retryAll(): void
  /** Stops it, takes the note about it away, or removes the file from the server. A refusal of the server is said in `full`. */
  remove(entry: Entry): Promise<void>
  /** Removes a file that is there and throws what the server says: for a question or an undo of your own. */
  take(entry: Entry): Promise<void>
  /** It was brought back on the server: its row may show again. */
  back(id: string): void
}

/** A name without its ending. */
const bare = (name: string): string => name.replace(/\.[^.]+$/, '').toLowerCase()

/** Each list of files that is somewhere has toasts of its own: Retry in one of them is for its files. */
let places = 0

/** At the same time: more would only share the line, and a browser opens six connections to a server. */
const atOnce = 3
/** How long a file that has just come up keeps its tick, in ms. */
const tickFor = 2000

export function useUploads<Params extends object, Response>(options: () => UploadsOptions<Params, Response>): Uploads {
  const { t, locale } = useI18n()
  const pair = typeof options().upload === 'function' ? undefined : useLivePair()
  const uploads = reactive<Upload[]>([])
  const place = ++places
  const problem = ref('')
  /** The names of those there was no room for. They are missing until somebody has read it, or picks them again. */
  const over = ref<string[]>([])
  const full = computed({
    get: () => {
      const [names, max] = [over.value, options().maxFiles ?? 0]
      if (problem.value || names.length === 0) return problem.value
      const said = names.length > 4 ? [...names.slice(0, 3), t('ui.filesOverMore', { n: names.length - 3 })] : names
      return t('ui.filesOver', { max, names: new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(said) }, names.length)
    },
    set: (text) => { problem.value = text; if (text === '') over.value = [] },
  })
  const arrived = shallowReactive(new Set<number>())
  /** Rows dropped from the list without a call: a replaced one. */
  const hidden = reactive(new Set<string>())
  const timers = new Set<ReturnType<typeof setTimeout>>()
  let last = 0

  const accept = computed(() => {
    const { accept: given, upload } = options()
    return given ?? (typeof upload === 'function' ? [] : upload.contentTypes)
  })
  // One that the list has shown and shows no more was taken away, by a colleague or in another window.
  watch(() => options().rows, (rows) => {
    if (rows === undefined) return
    const ids = new Set(rows.map(({ id }) => id))
    for (const upload of [...uploads].filter(({ id }) => id !== undefined)) {
      if (ids.has(upload.id!)) upload.listed = true
      else if (upload.listed) uploads.splice(uploads.indexOf(upload), 1)
    }
  }, { immediate: true, deep: 1 })
  const entries = computed(() => entriesOf(uploads as Upload[], options().rows).filter(({ id }) => id === undefined || !hidden.has(id)))
  const all = computed((): Sum => { const now = sum(uploads as Upload[]); return { ...now, refused: now.refused + over.value.length } })
  const busy = computed(() => uploads.some((upload) => onItsWay(upload as Upload)))
  const bytes = (size: number): string => formatBytes(size, locale.value)

  function refusal(file: File): string | undefined {
    const { maxSize } = options()
    if (!accepts(file, accept.value)) return t('ui.fileWrongType', { types: listed(accept.value) })
    if (maxSize !== undefined && file.size > maxSize) return t('ui.fileLarger', { max: bytes(maxSize) })
    return undefined
  }
  function listed(types: readonly string[]): string {
    return new Intl.ListFormat(locale.value, { type: 'disjunction' }).format(typeNames(types, families(t)))
  }

  /** Those that fit go on their way in the order they came; the others say in their row why not. */
  function add(files: Iterable<File>, unread: readonly string[] = []): void {
    const { maxFiles, params } = options()
    // One file only: a new pick replaces the finished one, which goes once the new one is in.
    const replacing = replaceable(entries.value, maxFiles)
    let left = room(entries.value, maxFiles, replacing)
    const [picked, without]: [Set<string>, string[]] = [new Set(unread), []]
    const fresh: Upload[] = []
    const put = ({ name, size, type }: Pick<File, 'name' | 'size' | 'type'>, error: string | undefined, file?: File): void => {
      fresh.push({
        key: ++last, name, size, type, state: error === undefined ? 'waiting' : 'refused', sent: undefined, total: undefined, before: new Set(),
        id: undefined, error, file, retryable: false, offline: false, replaces: replacing, params: params && { ...params }, idempotencyKey: idempotencyKey(), stop: undefined,
      })
    }
    for (const file of files) {
      const error = refusal(file)
      picked.add(file.name)
      if (error === undefined && left <= 0) { without.push(file.name); continue }
      if (error === undefined) left -= 1
      put(file, error, error === undefined ? file : undefined)
    }
    for (const name of unread) put({ name, size: 0, type: '' }, t('ui.fileUnread'))
    // What is still missing goes on saying so until it is taken away or comes in another form: the photograph as a JPG now.
    // In a field for one file the new choice is the answer to what became of the one before.
    const taken = new Set(fresh.filter(({ state }) => state === 'waiting').map(({ name }) => bare(name)))
    for (const old of [...uploads]) {
      if (maxFiles === 1 ? fresh.length > 0 && (old.state === 'refused' || (old.state === 'failed' && taken.size > 0)) : old.state === 'refused' && taken.has(bare(old.name))) uploads.splice(uploads.indexOf(old), 1)
    }
    problem.value = ''
    over.value = [...over.value.filter((name) => !picked.has(name)), ...without]
    uploads.unshift(...fresh)
    next()
  }

  /** The next ones in line, the first of a pick first. */
  function next(): void {
    const free = atOnce - uploads.filter(({ state }) => state === 'sending').length
    const line = uploads.filter(({ state }) => state === 'waiting').sort((a, b) => a.key - b.key)
    for (const upload of line.slice(0, Math.max(0, free))) void send(upload as Upload)
  }

  /** One try. The row it replaces goes only once the file is in. */
  async function send(upload: Upload): Promise<void> {
    const { upload: target, done } = options()
    const { file, params } = upload
    if (file === undefined) return
    upload.unsure ??= options().unknown === true
    const signal = start(upload, (options().rows ?? []).map(({ id }) => id))
    const onProgress = (sent: number, total: number | null): void => {
      // An answer that a stopped try still gets says nothing about this one.
      if (signal.aborted) return
      upload.sent = total === null ? undefined : sent
      upload.total = total ?? undefined
    }
    const { idempotencyKey: key } = upload
    try {
      const response = await own(() => (typeof target === 'function'
        ? target(file, { signal, idempotencyKey: key, onProgress })
        : pair!.value.client.upload(target, (params ?? {}) as Params, file, { multipart: true, filename: file.name, idempotencyKey: key, signal, onProgress })))
      if (signal.aborted) return
      const replaced = upload.replaces
      succeed(upload, response)
      // The list may have shown it before the answer came.
      upload.listed = options().rows?.some(({ id }) => id === upload.id)
      arrived.add(upload.key)
      const timer = setTimeout(() => { arrived.delete(upload.key); timers.delete(timer) }, tickFor)
      timers.add(timer)
      done?.(response)
      // The same file again, and a server that knows it by its bytes: its answer is the one that was there.
      if (replaced !== undefined && replaced.id !== undefined && replaced.id === upload.id) forget(replaced.upload)
      // Only what is still there: one that a colleague has put in its place stays.
      else if (replaced !== undefined && still(replaced)) await remove(replaced)
    } catch (failure) {
      if (signal.aborted) return
      const at = share(upload)
      fail(upload, failure, (error, field) => {
        if (field !== undefined) return fieldText(field, t)
        const answered = typeof (error as { status?: unknown } | null)?.status === 'number'
        return !answered && at !== undefined && at < 1 ? t('ui.uploadBroke', { percent: formatPercent(Math.floor(at * 100) / 100, locale.value) }) : errorText(error, t)
      }, navigator.onLine === false)
      if (gone && !upload.offline) tellFailed(upload)
    } finally {
      next()
    }
  }
  /** The same file in the list as it is now. */
  const still = (entry: Entry): Entry | undefined => entries.value.find((one) => isFile(one) && (entry.id === undefined ? one.upload !== undefined && one.upload.key === entry.upload?.key : one.id === entry.id))
  /** Out of the list, without a call. */
  function forget(upload: Upload | undefined): void {
    const at = uploads.findIndex(({ key }) => key === upload?.key)
    if (at >= 0) uploads.splice(at, 1)
  }

  /** From byte 0, when it still fits: a failed row takes no slot, and the list may have filled up since. */
  function retry(upload: Upload): void {
    if (upload.state !== 'failed') return
    const { maxFiles } = options()
    // What it was picked for, and nothing that has come there since.
    const replacing = upload.replaces && still(upload.replaces)
    if (room(entries.value, maxFiles, replacing) <= 0) {
      // It waits for room now, and no longer for the connection.
      upload.offline = false
      problem.value = maxFiles === 1 ? t('ui.fileTaken') : t('ui.tooManyFiles', { max: maxFiles ?? 0 })
      if (gone) tellFailed(upload, problem.value)
      return
    }
    problem.value = ''
    upload.replaces = replacing
    upload.error = undefined
    upload.state = 'waiting'
    next()
  }

  function retryAll(): void {
    for (const upload of [...uploads].filter(({ state, retryable }) => state === 'failed' && retryable).sort((a, b) => a.key - b.key)) retry(upload as Upload)
  }

  async function remove(entry: Entry): Promise<void> {
    // What is on the screen may be older than the upload: a retry that started in the same moment.
    const upload = entry.upload && uploads.find(({ key }) => key === entry.upload!.key)
    if (entry.upload && upload && onItsWay(upload as Upload) && entry.status !== 'sending' && entry.status !== 'waiting') return
    problem.value = ''
    try {
      await take(entry)
    } catch (failure) {
      problem.value = `${t('ui.removeFailed', { name: entry.name })} ${errorText(failure, t)}`
    }
  }
  async function take(entry: Entry): Promise<void> {
    if (isFile(entry) && entry.id !== undefined) {
      const call = options().remove
      if (call) await own(() => call(entry.id!))
      hidden.add(entry.id)
    }
    const at = uploads.findIndex(({ key, id }) => key === entry.upload?.key || (id !== undefined && id === entry.id))
    if (at >= 0) {
      uploads[at]!.stop?.abort()
      uploads.splice(at, 1)
    }
    if (isFile(entry) && entry.id !== undefined) options().removed?.(entry.id)
    next()
  }
  const back = (id: string): void => void hidden.delete(id)

  // Whoever goes on to another page has not taken the files back: they go up, wait for the connection, and hold the tab until the last one is there.
  let gone = false
  /** Nobody sees the list any more: a file that did not make it is said where one is now. */
  function tellFailed({ name, error }: Upload, why = error): void {
    const n = uploads.filter(({ state, retryable, offline }) => state === 'failed' && retryable && !offline).length
    toast({ key: `ui:uploads:${place}`, message: n > 1 ? t('ui.filesNotUploaded', { n }) : t('ui.fileNotUploaded', { name }), detail: why, variant: 'danger', action: n > 0 ? { label: t('ui.retry'), run: retryAll } : undefined })
  }
  function onOnline(): void {
    for (const upload of [...uploads].filter(({ state, offline }) => state === 'failed' && offline).sort((a, b) => a.key - b.key)) retry(upload as Upload)
  }
  // The page is closed or reloaded while files are on their way: the browser asks.
  function onLeave(event: BeforeUnloadEvent): void {
    event.preventDefault()
  }
  const pending = computed(() => uploads.some((upload) => onItsWay(upload as Upload) || (upload.state === 'failed' && upload.offline)))
  // In a scope of its own, for it outlives the page; nothing but `uploads` holds it, so it goes with them.
  effectScope(true).run(() => watch(pending, (some) => {
    window[some ? 'addEventListener' : 'removeEventListener']('online', onOnline)
    window[some ? 'addEventListener' : 'removeEventListener']('beforeunload', onLeave as EventListener)
  }, { flush: 'sync' }))
  onBeforeUnmount(() => {
    gone = true
    for (const timer of timers) clearTimeout(timer)
  })

  return { entries, all, busy, full, arrived, accept, add, retry, retryAll, remove, take, back }
}

export const families = (t: (key: string) => string): Record<string, string> => ({ image: t('ui.filePictures'), video: t('ui.fileVideos'), audio: t('ui.fileSounds'), text: t('ui.fileTexts') })
