// A draft while somebody writes it. The fields and the paper show every key at once; the books get it a
// moment after the last one, the first time as well, so that a blank page nobody wrote on leaves nothing
// behind. Whoever goes away takes along what was not saved yet.
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Line } from '../../../../../../ui/blocks/LineItems/LineItems.vue'
import { useActs } from '../../acts/acts'
import { changed, newDraft, saveDraft, type DraftChange, type DraftLine } from '../../commands/invoices'
import type { Invoice } from '../../rules/types'
import { books, freshId, stamp } from '../../state/books'
import { toFields, toRow } from './lines'

/** After the last key, in ms. */
const pause = 600

/** `at`: the draft of the address, `new` for a blank one. `named`: a blank one is in the books now, under this id. */
export function useDraft(at: () => string, named: (id: string) => void) {
  const { run, sentence } = useActs()
  const row = shallowRef<Invoice>(newDraft('new'))
  const lines = shallowRef<Line[]>([])
  /** Another one with each draft that is loaded, not when a blank one gets its id. */
  const paper = ref(0)
  const savedAt = ref('')
  const failed = ref('')
  let timer: ReturnType<typeof setTimeout> | undefined
  /** The tax of each line before the customer was one abroad: whoever picked the wrong name gets it back. */
  const inland = new Map<string, DraftLine['tax']>()

  function load(): void {
    clearTimeout(timer)
    timer = undefined
    const known = books.invoices[at()]
    paper.value += 1
    row.value = known && known.no === '' ? known : newDraft('new')
    lines.value = toFields(row.value.lines, `${row.value.id}-${Date.now()}`)
    savedAt.value = failed.value = ''
  }
  /** True when nothing is left to save. */
  function save(): boolean {
    clearTimeout(timer)
    if (timer === undefined) return true
    timer = undefined
    const first = row.value.id === 'new'
    if (first) row.value = { ...row.value, id: freshId('draft') }
    try {
      run(() => saveDraft(row.value))
      savedAt.value = stamp()
      failed.value = ''
      if (first && at() === 'new') named(row.value.id)
      return true
    } catch (failure) {
      if (first) row.value = { ...row.value, id: 'new' }
      failed.value = sentence(failure)
      timer = setTimeout(save, 5 * pause)
      return false
    }
  }
  // Another draft, or one that is back in the books after an Undo; not the id this one has just been given,
  // and not the address of the page somebody goes to from here.
  watch(() => [at(), books.invoices[at()] !== undefined], () => {
    if (at() === '' || at() === row.value.id) return
    save()
    load()
  }, { immediate: true, flush: 'sync' })
  // In the other language the lines from the seed say something else (state/language.ts). What could not be saved stays as it was written.
  const { locale } = useI18n()
  watch(locale, () => { if (save()) load() }, { flush: 'post' })
  function change(what: DraftChange): void {
    if (what.customer !== undefined) {
      row.value.lines.forEach(({ tax }, index) => { if (tax !== 'IGL') inland.set(lines.value[index]!.id, tax) })
      what = { ...what, lines: row.value.lines.map((line, index) => ({ ...line, tax: inland.get(lines.value[index]!.id) ?? line.tax })) }
    }
    row.value = changed(row.value, what)
    if (what.customer !== undefined) lines.value = lines.value.map((line, index) => ({ ...line, tax: row.value.lines[index]?.tax }))
    clearTimeout(timer)
    timer = setTimeout(save, pause)
  }
  onBeforeUnmount(() => { save() })

  return {
    /** What the paper shows. */
    row, paper, savedAt, failed, change, save,
    /** Nothing of it is in the books any more: what waits to be saved is let go. */
    drop: (): void => { clearTimeout(timer); timer = undefined },
    lines: computed({ get: () => lines.value, set: (next) => { lines.value = next; change({ lines: next.map(toRow) }) } }),
  }
}
