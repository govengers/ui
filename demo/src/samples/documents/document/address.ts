// What of a document is on the screen: the tab beside its pages, an older version, a note, words that
// are looked for. All of it is in the address, so a link, a reload and the way back find the same.
import { computed, type ComputedRef, type WritableComputedRef } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { textIn, useAddress } from '../../../../../ui/address'
import { useTab } from '../../../../../ui/Tabs/tabs'
import type { Id } from '../model/types'

export const tabs = ['details', 'versions', 'approval', 'activity'] as const
export type DocumentTab = (typeof tabs)[number]
export interface DocumentPlace {
  tab?: DocumentTab
  /** Another one than the current. */
  version?: number | undefined
  note?: Id | undefined
  /** Words to look for on its pages. */
  find?: string | undefined
  /** Where to begin, for the words, too. */
  page?: number | undefined
  /** The block the words were found in: of several places on a page this one. */
  block?: string | undefined
}
/** The way to a document, or to a place in it. */
export const documentAt = (id: Id, { tab, version, note, find, page, block }: DocumentPlace = {}): RouteLocationRaw => ({
  name: 'document', params: { id },
  query: { ...(tab === undefined ? {} : { tab }), ...(version === undefined ? {} : { version }), ...(note === undefined ? {} : { note }), ...(find ? { find } : {}), ...(page === undefined || page === 1 ? {} : { page }), ...(block === undefined ? {} : { block }) },
})

export interface DocumentAddress {
  tab: WritableComputedRef<DocumentTab>
  version: ComputedRef<number | undefined>
  note: ComputedRef<Id | undefined>
  find: WritableComputedRef<string>
  /** The one that is read: a reload and the way back stand there again. */
  page: WritableComputedRef<number>
  block: ComputedRef<string | undefined>
  write(place: Omit<DocumentPlace, 'tab'>): void
}
/** `first`: the tab of the plain address. */
export function useDocumentAddress(first: () => DocumentTab): DocumentAddress {
  const { query, write } = useAddress()
  return {
    tab: useTab('tab', () => [first(), ...tabs.filter((tab) => tab !== first())]),
    version: computed(() => Number(textIn(query.value, 'version')) || undefined),
    note: computed(() => textIn(query.value, 'note')),
    find: computed({ get: () => textIn(query.value, 'find') ?? '', set: (find) => write({ find: find || undefined, block: undefined }) }),
    page: computed({ get: () => Number(textIn(query.value, 'page')) || 1, set: (page) => write({ page: page > 1 ? String(page) : undefined }) }),
    block: computed(() => textIn(query.value, 'block')),
    write: (place) => write(Object.fromEntries(Object.entries(place).map(([key, value]) => [key, value === undefined ? undefined : String(value)]))),
  }
}
