// A file on its way to a bill: it is stored, read, and stands in the list two seconds later. In the
// sample nothing is read: whatever is dropped becomes the energy supplier's bill of this month.
import { shallowReactive, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import type { JobLike } from '../../../../../../ui/blocks/JobProgress/job'
import { own } from '../../../../../../ui/changed'
import { toast } from '../../../../../../ui/Toast/toast'
import { useActs } from '../../acts/acts'
import { receiveBill } from '../../commands/bills'
import { useWords } from '../../parts/words'
import { atReset, freshId } from '../../state/books'
import { documentOf, grossOf, senderOf } from '../../state/documents'
import { useSample } from '../../../sample'

export interface Reading extends JobLike { name: string }

/** The one that runs, or the last one that failed. It goes on while the visitor looks at another view. */
export const running = shallowRef<Reading>()
/** Those that come after it, in the order they were let go. A failure stops them where they are. */
export const queue = shallowReactive<string[]>([])
atReset(() => { running.value = undefined; queue.length = 0 })
const steps = ['store', 'read', 'supplier'] as const
const each = 650
/** What a bill comes as: paper photographed or scanned, a PDF, an e-invoice. */
export const accept = ['application/pdf', 'image/*', '.xml'] as const

export function useUpload() {
  const { t } = useI18n()
  const router = useRouter()
  const { clock } = useSample()
  const { run, sentence } = useActs()
  const { money } = useWords()

  function step(name: string, index: number): void {
    running.value = { id: 'reading', kind: 'reading', name, status: 'running', progress: Math.round((index / steps.length) * 100), progressMessage: t(`accounting.bills.upload.step.${steps[index]}`), startedAt: new Date().toISOString() }
    clock.after(each, () => (index + 1 < steps.length ? step(name, index + 1) : finish(name)))
  }
  function finish(name: string): void {
    const id = freshId('b')
    try {
      void own(() => run(() => receiveBill(id)))
      running.value = undefined
      const document = documentOf(id)!
      toast({ message: t('accounting.bills.upload.read', { party: senderOf(document), amount: money(grossOf(document)) }), duration: 10_000, action: { label: t('accounting.show'), run: () => void router.push({ name: 'bills', query: { id } }) } })
    } catch (failure) {
      running.value = { id: 'reading', kind: 'reading', name, status: 'failed', progress: 67, error: sentence(failure), errorClass: 'transient' }
      return
    }
    next()
  }
  function next(): void {
    const name = queue.shift()
    if (name !== undefined) step(name, 0)
  }
  /** One after the other, in the order they were let go. */
  function upload(files: readonly File[]): void {
    queue.push(...files.map(({ name }) => name))
    if (running.value === undefined) next()
  }
  return {
    upload,
    /** The one that failed once more, and what waits after it. */
    again: (): void => { if (running.value) step(running.value.name, 0) },
    /** Without it, on to the next one. */
    leaveOut: (): void => { running.value = undefined; next() },
    /** Opens the dialog for files; done once some were chosen. Only a press may call it. */
    pick: () => new Promise<void>((chosen) => {
      const field = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: accept.join(',') })
      field.addEventListener('change', () => { upload([...(field.files ?? [])]); chosen() })
      field.click()
    }),
  }
}
