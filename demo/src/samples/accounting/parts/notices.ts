// A notice in words, with the way to what it is about: the rows of the inbox.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import type { NotificationSigns } from '../../../../../ui/blocks/NotificationInbox/inbox'
import { areaIcons } from '../marks'
import { linkTo } from '../routes'
import type { Note } from '../rules/types'
import { books } from '../state/books'
import { customerOf, missingIn, supplierOf } from '../state/derived'
import { notices, type Notice } from '../state/notices'
import type { NoticeRow } from '../world'
import { useEntries } from './entries'
import { placeOf } from './places'
import { useWords } from './words'

const icons: Record<Notice['kind'], NonNullable<NotificationSigns['icon']>> = { asked: 'circle-question-mark', answered: 'reply', vatDue: areaIcons.vat, bankEnds: areaIcons.bank, arrived: areaIcons.bills, overdue: areaIcons.invoices }
export const signsOf = ({ by, kind, due }: NoticeRow): NotificationSigns => ({ by: by === null ? undefined : { name: by }, icon: icons[kind], due })

export function useNotices() {
  const { t, locale } = useI18n()
  const router = useRouter()
  const { person, said, month, date, money } = useWords()
  const entries = useEntries()

  /** What a question is about, by the name its record has everywhere. */
  function about({ on: { table, id } }: Note): string {
    if (table === 'lines') return books.lines[id]?.party ?? ''
    if (table === 'bills') return supplierOf(books.bills[id]?.supplier ?? '')?.name ?? ''
    return books.entries[id] ? entries.title(books.entries[id]) : ''
  }
  const names = (all: readonly string[]): string => new Intl.ListFormat(locale.value).format([...new Set(all)])

  function inWords(notice: Notice): { title: string; body: string; to: RouteLocationRaw; by?: string } {
    const say = (key: string, named: Record<string, string | number>, n?: number): string => t(`accounting.notice.${key}`, named, n ?? 1)
    switch (notice.kind) {
      case 'asked':
      case 'answered': return { title: say(notice.kind, { person: person(notice.note.from), what: about(notice.note) }), body: said(notice.note), to: placeOf[notice.note.on.table](notice.note.on.id), by: person(notice.note.from) }
      case 'vatDue': {
        const { lines, bills } = missingIn(notice.month)
        const missing = lines > 0 ? 'lines' : bills > 0 ? 'documentsNext' : 'complete'
        return { title: say('vatDue', { month: month(notice.month) }), body: t(`accounting.monthDue.${missing}`, { n: lines || bills, month: month(notice.month) }, lines || bills), to: linkTo('vat', { month: notice.month }) }
      }
      case 'bankEnds': return { title: say('bankEnds', { date: date(notice.due) }), body: say('bankEndsText', {}), to: linkTo('bank') }
      case 'arrived': {
        const open = notice.bills.find(({ stage }) => stage === 'check') ?? notice.bills[0]!
        return { title: say('arrived', { n: notice.bills.length }, notice.bills.length), body: names(notice.bills.map(({ supplier }) => supplierOf(supplier)?.name ?? supplier)), to: placeOf.bills(open.id) }
      }
      case 'overdue': return { title: say('overdue', { number: notice.number }), body: say('overdueText', { customer: customerOf(notice.customer)?.name ?? '', open: money(notice.open), date: date(notice.due) }), to: placeOf.invoices(notice.number) }
    }
  }

  return {
    about,
    rows: computed(() => notices.value.map((notice): Omit<NoticeRow, 'readAt'> => {
      const { title, body, to, by } = inWords(notice)
      return { id: notice.id, kind: notice.kind, waits: notice.waits, title, body, route: router.resolve(to).fullPath, createdAt: new Date(notice.at).toISOString(), by: by ?? null, due: 'due' in notice && notice.waits ? notice.due : null }
    })),
  }
}
