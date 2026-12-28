// Pictures on their way into a text: one after the other, so that they stand in the order they were
// put in. The text holds nothing of them until they are there; their place moves with the typing.
import { nextTick, onBeforeUnmount, ref, watch, type Ref } from 'vue'
import { applyReplacement, imageMarkdown, ownLine, placeAfter, type Replacement } from './editing'

export interface Picture {
  key: number
  name: string
  /** 0 to 100; undefined while nobody can tell. */
  percent: number | undefined
}

/** Sends one picture another way than through livewire. `SendFile` of FileUpload fits. */
export type SendPicture<Response> = (file: File, options: { signal: AbortSignal; onProgress: (sent: number, total: number | null) => void }) => Promise<Response>

export interface PicturesOptions {
  text: Readonly<Ref<string>>
  /** Sends the file and answers the address it is shown from. */
  send: (file: File, progress: (percent: number | undefined) => void, signal: AbortSignal) => Promise<string>
  /** The text as it stands now was written in the editor itself, not handed in from outside. */
  mine: () => boolean
  /** Puts the picture into the text. */
  put: (edit: Replacement) => void
  failed: (file: File) => void
  /** How many are on their way. */
  pending: (count: number) => void
}

export function usePictures(options: PicturesOptions) {
  const list = ref<Picture[]>([])
  const waiting = new Map<number, { file: File; at: number; stop: AbortController }>()
  /** Where a picture was meant to stand that did not arrive: sent again it comes there, not to the caret. */
  const lost = new Map<File, { at: number }>()
  let last = 0
  let busy = false
  /** The text once the last picture is in it, and by how much what stands behind has moved then. */
  let own: { text: string; at: number; by: number } | undefined

  // One place counts the ways, whether the text changes at once or when the page hands it back.
  watch(options.text, (after, before) => {
    // Sent, or another record: a picture that was meant for the old text must not appear in the new one.
    if (after !== own?.text && !options.mine()) return drop()
    const put = after === own?.text ? own : undefined
    own = undefined
    // The next picture stands behind the one before, not in front of it.
    for (const entry of waiting.values()) entry.at = put ? entry.at + (entry.at >= put.at ? put.by : 0) : placeAfter(entry.at, before, after)
    // One that was lost stood in front of those that came after it.
    for (const entry of lost.values()) entry.at = put ? entry.at + (entry.at > put.at ? put.by : 0) : placeAfter(entry.at, before, after)
  }, { flush: 'sync' })

  function forget(key: number): void {
    if (!waiting.delete(key)) return
    list.value = list.value.filter((picture) => picture.key !== key)
    options.pending(waiting.size)
  }

  async function work(): Promise<void> {
    if (busy) return
    busy = true
    for (let key = first(); key !== undefined; key = first()) {
      const { file, stop } = waiting.get(key)!
      const picture = list.value.find((each) => each.key === key)!
      try {
        const url = await options.send(file, (percent) => { picture.percent = percent }, stop.signal)
        const entry = waiting.get(key)
        if (entry) await place(entry.at, imageMarkdown(file.name, url))
      } catch {
        if (!stop.signal.aborted) {
          lost.set(file, { at: waiting.get(key)!.at })
          options.failed(file)
        }
      }
      forget(key)
    }
    busy = false
  }
  const first = (): number | undefined => waiting.keys().next().value

  async function place(at: number, picture: string): Promise<void> {
    const edit = ownLine(options.text.value, at, picture, true)
    own = { text: applyReplacement(options.text.value, edit), at, by: edit.insert.length }
    options.put(edit)
    // The page has handed the text back before the next one is put into it.
    await nextTick()
  }

  function add(file: File, at: number): void {
    last += 1
    waiting.set(last, { file, at: lost.get(file)?.at ?? at, stop: new AbortController() })
    lost.delete(file)
    list.value.push({ key: last, name: file.name, percent: undefined })
    options.pending(waiting.size)
    void work()
  }
  /** The person took it back. */
  function cancel(key: number): void {
    const entry = waiting.get(key)
    forget(key)
    entry?.stop.abort()
  }

  /** All of them, and nobody took them back: each is said to be missing. */
  function drop(): void {
    const files = [...waiting.values()].map(({ file }) => file)
    for (const key of [...waiting.keys()]) cancel(key)
    lost.clear()
    for (const file of files) options.failed(file)
  }

  // Whoever counts them must not wait for one that nobody sends any more.
  onBeforeUnmount(() => { for (const key of [...waiting.keys()]) cancel(key) })
  return { list, add, cancel }
}
