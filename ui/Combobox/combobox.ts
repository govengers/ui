// The rows of a Combobox: a static list filtered here, or the answers of the page's search, of
// which only the newest counts.
import { computed, ref, shallowRef } from 'vue'
import { matchOptions } from '../listbox'

export interface ComboboxOption {
  value: string | number
  label: string
  /** A muted second text that is matched too, e.g. a city or a number. */
  hint?: string | undefined
  disabled?: boolean | undefined
}

export interface ComboboxResult {
  options: ComboboxOption[]
  /** How many records match in all, when the answer holds only the first of them. */
  total?: number | undefined
}

/** Answers the options for a text; '' asks for the first ones. Pass the signal on, a newer text aborts it. */
export type ComboboxSearch = (text: string, signal: AbortSignal) => Promise<ComboboxResult>

/** Rows shown at once; the footer asks to type for the rest. */
export const rowLimit = 50
/** Ms after the last key before the search asks. */
export const searchDelay = 150

export function useRows(source: { options?: ComboboxOption[] | undefined; search?: ComboboxSearch | undefined }) {
  const asked = ref('')
  const found = shallowRef<ComboboxResult>({ options: [] })
  const state = ref<'ready' | 'loading' | 'failed'>('ready')
  const matched = computed<ComboboxResult>(() => (source.search ? found.value : { options: matchOptions(source.options ?? [], asked.value) }))
  const rows = computed(() => matched.value.options.slice(0, rowLimit))
  const total = computed(() => Math.max(matched.value.total ?? 0, matched.value.options.length))
  let timer: ReturnType<typeof setTimeout> | undefined
  let controller: AbortController | undefined

  function drop(): void {
    clearTimeout(timer)
    controller?.abort()
    controller = undefined
  }

  /** Looks up the text and calls `settled` with the rows in place: at once for a static list, else after the answer. */
  function look(text: string, delay: number, settled: () => void): void {
    drop()
    asked.value = text.trim()
    if (!source.search) {
      settled()
      return
    }
    state.value = 'loading'
    if (delay === 0) void ask(settled)
    else timer = setTimeout(() => void ask(settled), delay)
  }

  async function ask(settled: () => void): Promise<void> {
    const own = new AbortController()
    controller = own
    try {
      const answer = await source.search!(asked.value, own.signal)
      if (controller !== own) return
      found.value = answer
      state.value = 'ready'
      settled()
    } catch {
      if (controller !== own) return
      found.value = { options: [] }
      state.value = 'failed'
    }
  }

  /** The list closed: nothing answers any more and the next look starts empty. */
  function stop(): void {
    drop()
    asked.value = ''
    found.value = { options: [] }
    state.value = 'ready'
  }

  /** Every option of a settled lookup, or none when the answer is only a part: a text can then not be told unique. */
  const complete = computed(() => (state.value === 'ready' && (!source.search || total.value <= rows.value.length) ? matched.value.options : []))

  return { rows, total, state, complete, look, stop }
}
