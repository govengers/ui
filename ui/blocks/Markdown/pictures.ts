// Pictures on their way into a text: one after the other, so that they stand in the order they were
// put in. The text holds nothing of them until they are there; their place moves with the typing.
import { onBeforeUnmount, ref, watch, type Ref } from 'vue'
import { imageMarkdown, ownLine, placeAfter, type Replacement } from './editing'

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
  /** Puts the picture into the text. */
  put: (edit: Replacement) => void
  failed: (name: string) => void
  /** How many are on their way. */
  pending: (count: number) => void
}

export function usePictures(options: PicturesOptions) {
  const list = ref<Picture[]>([])
  const waiting = new Map<number, { file: File; at: number; stop: AbortController }>()
  let last = 0
  let busy = false
  let putting = false

  watch(options.text, (after, before) => {
    if (putting) return
    for (const entry of waiting.values()) entry.at = placeAfter(entry.at, before, after)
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
        if (entry) place(entry.at, imageMarkdown(file.name, url))
      } catch {
        if (!stop.signal.aborted) options.failed(file.name)
      }
      forget(key)
    }
    busy = false
  }
  const first = (): number | undefined => waiting.keys().next().value

  function place(at: number, picture: string): void {
    const edit = ownLine(options.text.value, at, picture, true)
    putting = true
    options.put(edit)
    putting = false
    // The next one stands behind it.
    for (const entry of waiting.values()) if (entry.at >= at) entry.at += edit.insert.length
  }

  function add(file: File, at: number): void {
    last += 1
    waiting.set(last, { file, at, stop: new AbortController() })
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

  onBeforeUnmount(() => { for (const { stop } of waiting.values()) stop.abort() })
  return { list, add, cancel }
}
