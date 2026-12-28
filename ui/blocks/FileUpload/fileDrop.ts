// fileDrop: files that are dragged in from the computer or pasted. One set of listeners for the whole
// page: every place that takes files knows when some are over the window, not only over itself, and a file
// let go beside all of them is caught, where the browser would otherwise leave the page and open it.
import { computed, onBeforeUnmount, onMounted, readonly, shallowReactive, shallowRef, toValue, type ComputedRef, type MaybeRefOrGetter, type Ref } from 'vue'
import { topModal } from '../../modal'

export interface FileTarget {
  /** Called with the files; folders are opened and their files taken one by one. `unread` are the names of those the browser could not open. */
  take: (files: File[], unread: readonly string[]) => void
  /** What a file has to be dropped on, or beside it in its `data-file-place`. Without it, or with `anywhere`, the whole window takes it. */
  zone?: MaybeRefOrGetter<HTMLElement | null>
  anywhere?: MaybeRefOrGetter<boolean | undefined>
  /** Pasted files come here: when the focus is in it, when it takes them anywhere, or when it is the only place on the page. */
  paste?: MaybeRefOrGetter<boolean | undefined>
  disabled?: MaybeRefOrGetter<boolean | undefined>
  /** Whether it takes at least one of the dragged types; an empty one is not known. Where it does not, it is no place to drop. */
  fits?: ((types: readonly string[]) => boolean) | undefined
}

export interface FileDrop {
  /** Files are over the window and this place would take them. */
  near: ComputedRef<boolean>
  /** They are over this place: let go now, they are here. */
  over: ComputedRef<boolean>
  /** How many, and of which types, as far as the browser says so before they are let go; Safari does not. */
  dragged: Readonly<Ref<Dragged | undefined>>
}
export interface Dragged { count: number; types: readonly string[] }

interface Entry { target: FileTarget; root: () => HTMLElement | null }
const targets = shallowReactive<Entry[]>([])
const dragged = shallowRef<Dragged>()
const under = shallowRef<Entry>()

const carries = (event: DragEvent): boolean => event.dataTransfer?.types.includes('Files') ?? false

/** Under an open dialog nothing of the page takes files. */
function ready({ target, root }: Entry): boolean {
  if (toValue(target.disabled)) return false
  const modal = topModal.value
  return !modal || (root() !== null && modal.contains(root()))
}

/**
 * The place under the pointer, else the last one that came which takes them anywhere. A place is also its
 * list; where one takes nothing now, turned off or full, they go nowhere: not to another one that was not meant.
 */
function find(element: EventTarget | null): Entry | undefined {
  const all = [...targets].reverse()
  const on = element instanceof Element ? all.find(({ target }) => toValue(target.zone)?.contains(element)) : undefined
  if (on) return ready(on) ? on : undefined
  const place = element instanceof Element ? element.closest<HTMLElement>('[data-file-place]') : null
  return all.find((one) => ready(one) && (place ? one.root() === place : toValue(one.target.anywhere)))
}

/** The element entered last: only when that one is left are the files off the window. */
let last: EventTarget | null = null

function onEnter(event: DragEvent): void {
  if (!carries(event)) return
  event.preventDefault()
  last = event.target
  const items = [...(event.dataTransfer?.items ?? [])].filter(({ kind }) => kind === 'file')
  dragged.value ??= { count: items.length, types: items.map(({ type }) => type) }
  under.value = find(event.target)
}
function onOver(event: DragEvent): void {
  // A place of the page that takes files itself, and says so, is left alone.
  if (!carries(event) || event.defaultPrevented) return
  event.preventDefault()
  event.dataTransfer!.dropEffect = under.value ? 'copy' : 'none'
}
function onLeave(event: DragEvent): void {
  if (event.target === last) gone()
}
function onDrop(event: DragEvent): void {
  if (!carries(event)) return
  const to = event.defaultPrevented ? undefined : find(event.target)
  event.preventDefault()
  gone()
  if (to) void filesOf(event.dataTransfer!).then(({ files, unread }) => { if (files.length + unread.length > 0) to.target.take(files, unread) })
}
function gone(): void {
  last = null
  dragged.value = undefined
  under.value = undefined
}
function onPaste(event: ClipboardEvent): void {
  const files = [...(event.clipboardData?.files ?? [])]
  // Copied cells bring a picture of themselves along with their text: in a field the text is what is meant.
  const typing = event.target instanceof Element && event.target.closest('input:not([type="file"]), textarea, [contenteditable]') !== null
  if (files.length === 0 || event.defaultPrevented || (typing && event.clipboardData!.types.includes('text/plain'))) return
  // Never into some other field, because it happened to be the last one on the page.
  const open = targets.filter((one) => ready(one) && toValue(one.target.paste)).reverse()
  // The innermost: an overlay for the page stands around the places on it.
  const around = open.filter(({ root }) => root()?.contains(document.activeElement))
  const to = around.find((one) => !around.some((other) => other !== one && one.root() !== other.root() && one.root()!.contains(other.root()))) ?? open.find(({ target }) => toValue(target.anywhere)) ?? (open.length === 1 ? open[0] : undefined)
  if (!to) return
  event.preventDefault()
  to.target.take(files.map(named), [])
}

/** Every picture from the clipboard is called "image.png": by its time one can be told from the next. */
function named(file: File): File {
  if (!/^image\.\w+$/.test(file.name)) return file
  const now = new Date()
  const two = (part: number): string => String(part).padStart(2, '0')
  const stamp = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())} ${two(now.getHours())}.${two(now.getMinutes())}.${two(now.getSeconds())}`
  return new File([file], file.name.replace('image', `Screenshot ${stamp}`), { type: file.type, lastModified: file.lastModified })
}

/** What a drop brought: the files, and the names of those that could not be opened. */
export interface Dropped { files: File[]; unread: string[] }

/** The files of a drop, those in folders too. Asked in the same moment: afterwards the browser has forgotten them. */
export async function filesOf(transfer: DataTransfer): Promise<Dropped> {
  const entries = [...transfer.items].filter(({ kind }) => kind === 'file').map((item) => [item.webkitGetAsEntry?.() ?? null, item.getAsFile()] as const)
  if (entries.length === 0) return { files: [...transfer.files], unread: [] }
  const found = await Promise.all(entries.map(async ([entry, file]) => (entry?.isDirectory ? inside(entry as FileSystemDirectoryEntry) : file ? [file] : [])))
  return sorted(found.flat())
}
const sorted = (found: readonly (File | string)[]): Dropped => ({ files: found.filter((one) => typeof one !== 'string'), unread: found.filter((one) => typeof one === 'string') })
/** The files of a folder, and in place of what cannot be opened its name: one that is missing without a word is thought to be there. */
async function inside(folder: FileSystemDirectoryEntry): Promise<(File | string)[]> {
  const reader = folder.createReader()
  const found: FileSystemEntry[] = []
  // It answers a hundred at a time.
  for (;;) {
    const some = await new Promise<FileSystemEntry[] | undefined>((resolve) => reader.readEntries(resolve, () => resolve(undefined)))
    if (some === undefined) return [folder.name]
    if (some.length === 0) break
    found.push(...some)
  }
  const files = await Promise.all(found.filter(({ name }) => !name.startsWith('.')).map((entry) => (entry.isDirectory
    ? inside(entry as FileSystemDirectoryEntry)
    : new Promise<(File | string)[]>((resolve) => (entry as FileSystemFileEntry).file((file) => resolve([file]), () => resolve([entry.name]))))))
  return files.flat()
}

const listeners: readonly [string, (event: never) => void][] = [['dragenter', onEnter], ['dragover', onOver], ['dragleave', onLeave], ['drop', onDrop], ['paste', onPaste]]

/** Makes a place that takes files, for as long as the component is on the page. `root` is all that belongs to it: with the focus in there it gets what is pasted, and in a dialog it takes files while that is open. */
export function useFileDrop(target: FileTarget, root: () => HTMLElement | null = () => toValue(target.zone) ?? null): FileDrop {
  const entry: Entry = { target, root }
  onMounted(() => {
    if (targets.length === 0) for (const [name, listener] of listeners) window.addEventListener(name, listener as EventListener)
    targets.push(entry)
  })
  onBeforeUnmount(() => {
    const at = targets.indexOf(entry)
    if (at >= 0) targets.splice(at, 1)
    if (under.value === entry) under.value = undefined
    if (targets.length === 0) for (const [name, listener] of listeners) window.removeEventListener(name, listener as EventListener)
  })
  return {
    near: computed(() => dragged.value !== undefined && ready(entry) && (target.fits?.(dragged.value.types) ?? true)),
    over: computed(() => dragged.value !== undefined && under.value === entry),
    dragged: readonly(dragged) as Readonly<Ref<Dragged | undefined>>,
  }
}
