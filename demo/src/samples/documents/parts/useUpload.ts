// Files onto the desk or into a folder: chosen, or dropped anywhere on the page. What cannot be taken
// is said for each file by its name; the others go on.
import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLivePair } from '@/api/vue'
import { formatBytes } from '../../../../../ui/format'
import { errorText } from '../../../../../ui/submit'
import { toast } from '../../../../../ui/Toast/toast'
import type { Id } from '../model/types'
import { useCommand } from '../useCommand'
import { uploads } from '../world'
import { acceptedTypes, largestFile } from '../world/calls/post'

export const accepted = acceptedTypes.join(',')

export interface Upload {
  /** Answers the ids of the documents that were made. */
  add(files: Iterable<File>, folder?: Id): Promise<Id[]>
  /** Opens the browser's file picker. */
  pick(folder?: Id): void
  busy: Ref<boolean>
}
export function useUpload(done: (ids: Id[]) => void = () => undefined): Upload {
  const { t, locale } = useI18n()
  const pair = useLivePair()
  const { explain } = useCommand()
  const busy = ref(false)
  const refuse = (message: string): void => void toast({ message, variant: 'danger' })

  async function add(files: Iterable<File>, folder?: Id): Promise<Id[]> {
    const ids: Id[] = []
    busy.value = true
    for (const file of files) {
      const name = file.name
      if (file.size > largestFile) refuse(t('documents.desk.tooLarge', { name, size: formatBytes(file.size, locale.value), limit: formatBytes(largestFile, locale.value) }))
      else if (!(acceptedTypes as readonly string[]).includes(file.type)) refuse(t('documents.desk.wrongType', { name }))
      else {
        try {
          const { id } = await pair.value.client.upload(uploads.uploadDocument, folder === undefined ? {} : { folder }, file as File & { type: (typeof acceptedTypes)[number] }, { multipart: true, filename: name }) as { id: Id }
          ids.push(id)
        } catch (failure) {
          refuse(t('documents.desk.uploadFailed', { name, reason: errorText(explain(failure), t) }))
        }
      }
    }
    busy.value = false
    if (ids.length > 0) done(ids)
    return ids
  }
  return {
    add, busy,
    pick(folder) {
      const input = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: accepted })
      input.addEventListener('change', () => void add(input.files ?? [], folder))
      input.click()
    },
  }
}

/** Files dragged in from the computer: true while they are over the window. */
export function useFileDrop(drop: (files: File[]) => void): Ref<boolean> {
  const over = ref(false)
  /** Entering a child leaves its parent: only the last way out counts. */
  let depth = 0
  const carries = (event: DragEvent): boolean => event.dataTransfer?.types.includes('Files') ?? false
  const listeners: Record<string, (event: DragEvent) => void> = {
    dragenter(event) { if (carries(event)) { event.preventDefault(); depth++; over.value = true } },
    dragover(event) { if (carries(event)) event.preventDefault() },
    dragleave(event) { if (carries(event) && --depth <= 0) { depth = 0; over.value = false } },
    drop(event) {
      if (!carries(event)) return
      event.preventDefault()
      depth = 0
      over.value = false
      drop([...event.dataTransfer!.files])
    },
  }
  onMounted(() => { for (const [name, listener] of Object.entries(listeners)) window.addEventListener(name, listener as EventListener) })
  onBeforeUnmount(() => { for (const [name, listener] of Object.entries(listeners)) window.removeEventListener(name, listener as EventListener) })
  return over
}
