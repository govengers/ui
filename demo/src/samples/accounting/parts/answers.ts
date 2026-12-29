// A colleague answered while the visitor does something else: a toast says it and leads there. It is
// gone as soon as the visitor is there, or has dealt with the record.
import { onScopeDispose, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { dismiss, toast } from '../../../../../ui/Toast/toast'
import type { Note } from '../rules/types'
import { books } from '../state/books'
import { listen } from '../state/start'
import { useNotices } from './notices'
import { placeOf } from './places'
import { useWords } from './words'

const settled = ({ table, id }: Note['on']): boolean =>
  table === 'lines' ? books.lines[id]?.reconciled !== false : table === 'bills' ? books.bills[id]?.stage !== 'check' : books.entries[id] === undefined

export function useAnswers(): void {
  const { t } = useI18n()
  const route = useRoute()
  const router = useRouter()
  const { person } = useWords()
  const { about } = useNotices()

  onScopeDispose(listen((question) => {
    const { on, to } = question
    const place = placeOf[on.table](on.id)
    const seen = (): boolean => settled(on) || route.fullPath === router.resolve(place).fullPath
    if (seen()) return
    const id = toast({
      key: `answer:${on.id}`, message: t('accounting.notice.answered', { person: person(to!), what: about(question) }), duration: 10_000,
      action: { label: t('accounting.show'), run: () => void router.push(place) },
    })
    watch(seen, () => dismiss(id), { once: true })
  }))
}
