// What the search can do from everywhere, in the words of the buttons on the pages: write an invoice,
// fetch the bank lines, hand in a document. What cannot be done now is not offered.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import type { PaletteCommand } from '../../../../../ui/blocks/CommandPalette/palette'
import { useBankActs } from '../acts/bank'
import { linkTo } from '../routes'
import { addDays } from '../rules/money'
import { books, today } from '../state/books'
import { clear, toPay, toRemind } from '../state/derived'
import { useUpload } from '../views/bills/upload'
import { runningMonth, workingMonth } from './period'
import { useWords } from './words'

export function useCommands() {
  const { t } = useI18n()
  const router = useRouter()
  const { month } = useWords()
  const { fetchLines, reconcileClearLines, renewBank } = useBankActs()
  const { pick } = useUpload()

  return computed((): PaletteCommand[] => {
    const until = books.connections['bank']?.until
    return [
      { id: 'newInvoice', label: t('accounting.invoices.new'), icon: 'plus', keys: 'c', words: t('accounting.search.words.invoice').split(', '), to: linkTo('invoices.detail', { id: 'new' }) },
      { id: 'uploadBill', label: t('accounting.bills.upload.open'), icon: 'upload', action: 'uploadBill', words: t('accounting.search.words.upload').split(', '), run: () => void pick().then(() => router.push(linkTo('bills'))) },
      { id: 'fetchLines', label: t('accounting.bank.fetch'), icon: 'refresh-cw', action: 'fetchLines', mutating: true, run: () => { void router.push(linkTo('bank')); void fetchLines() } },
      // In the words of its button, with how many they are: it stands on one tab of one page only.
      ...(clear.value.length > 0 ? [{ id: 'reconcileClearLines', label: t('accounting.bank.confirmClear', { n: clear.value.length }, clear.value.length), hint: t('accounting.nav.bank'), icon: 'check' as const, action: 'reconcileClearLines', mutating: true, run: () => { void router.push(linkTo('bank')); void reconcileClearLines() } }] : []),
      ...(until !== undefined && until <= addDays(today(), 7) ? [{ id: 'renewBank', label: t('accounting.bank.renew'), hint: t('accounting.nav.bank'), icon: 'landmark' as const, mutating: true, run: () => void renewBank() }] : []),
      ...(toRemind.value.length > 0 ? [{ id: 'sendReminder', label: t('accounting.search.remind'), icon: 'mail' as const, action: 'sendReminder', words: t('accounting.search.words.remind').split(', '), to: linkTo('invoices') }] : []),
      ...(toPay.value.length > 0 ? [{ id: 'orderPayments', label: t('accounting.pay.order'), icon: 'wallet' as const, action: 'orderPayments', words: t('accounting.search.words.pay').split(', '), to: linkTo('bills.pay') }] : []),
      ...(workingMonth() < runningMonth() && books.periods[workingMonth()]?.state === 'open' ? [{ id: 'fileReturn', label: t('accounting.search.file', { month: month(workingMonth()) }), icon: 'percent' as const, action: 'fileReturn', words: t('accounting.search.words.file').split(', '), to: linkTo('vat', { month: workingMonth() }) }] : []),
    ]
  })
}
