// saving: how one value of a DescriptionList is sent, for the field and for the list of choices.
import { computed, onScopeDispose, ref, watch, type ComputedRef, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { errorText, fieldText, useSubmit } from '../submit'
import { toast } from '../Toast/toast'
import type { Description } from './DescriptionList.vue'

export type Save = (key: string, value: string) => Promise<unknown>

/** What was typed and could not be saved yet, as it was left. */
export interface Draft {
  text: string
  /** The value it was typed over: another one there by now is said. */
  over?: string | undefined
  /** What was refused already: it is not sent once more by looking at it. */
  sent?: string | undefined
  problem?: string | undefined
}
/**
 * The drafts of one list, by record and value: somebody who went to the next record with a refused field open finds
 * it again. They go with the list, so that 42 of the customers is never 42 of the orders. What makes the list anew
 * for every record, as DetailDrawer does, provides the Map under this name, and they go with that.
 */
export const draftsKey = 'ui-drafts'
export type Drafts = Map<string, Draft>

export interface Saving {
  /** True when it went through and the new value is there. */
  send: (value: string) => Promise<boolean>
  busy: Readonly<Ref<boolean>>
  /** Why it was refused; empty while nothing was. */
  problem: ComputedRef<string>
  forget: () => void
  /** The list shows another record now, or none: nothing may be sent any more, it would reach the wrong one. */
  gone: () => boolean
  /** The field is gone, with something in it that is not saved: a toast says so, with what was typed. */
  lose: (typed: string, why: string) => void
}

/** The new value often comes as a push after the answer. Shown before, the old one would look as if nothing was saved. So long it is waited for, in ms. */
const onItsWay = 3000

/**
 * `of`: whose values they are, for what is said when they are no longer on screen. `keep` gets what was refused by then.
 */
export function useSaving(item: () => Description, save: () => Save, of: () => string | undefined, keep?: (draft: Draft) => void): Saving {
  const { t } = useI18n()
  /** What the server said about this value; anything else is in `error`. */
  const refused = ref('')
  let sending = ''
  let gone = false
  onScopeDispose(() => (gone = true))
  function lose(typed: string, why: string, field = item().label, whose = of()): void {
    toast({ message: t('ui.notSaved', { field: whose ? `${field} (${whose})` : field }), detail: typed ? t('ui.notSavedText', { text: typed, why }) : why, variant: 'danger' })
  }
  const { submit, busy, error, clear } = useSubmit(async (signal) => {
    const { key, value, label, edit } = item()
    const whose = of()
    // What is taken from a list is an id: it goes by its name.
    const words = (typeof edit === 'object' && edit.options?.find((option) => String(option.value) === sending)?.label) || sending
    try {
      await save()(key, sending)
    } catch (failure) {
      refused.value = (failure as { fields?: Record<string, string> } | null)?.fields?.[key] ?? ''
      if (gone) {
        const why = refused.value ? fieldText(refused.value, t) : errorText(failure, t)
        keep?.({ text: sending, sent: sending, problem: why })
        lose(words, why, label, whose)
      }
      throw failure
    }
    if (!signal.aborted) await arrival(value, signal)
  })

  function arrival(before: Description['value'], signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
      if (item().value !== before) return resolve()
      const end = (): void => {
        stop()
        clearTimeout(timer)
        resolve()
      }
      const stop = watch(() => item().value, end)
      const timer = setTimeout(end, onItsWay)
      signal.addEventListener('abort', end, { once: true })
    })
  }
  function forget(): void {
    refused.value = ''
    if (error.value) clear()
  }

  return {
    send: (value) => {
      sending = value
      refused.value = ''
      return submit()
    },
    busy,
    problem: computed(() => refused.value || error.value),
    forget,
    gone: () => gone,
    lose,
  }
}
