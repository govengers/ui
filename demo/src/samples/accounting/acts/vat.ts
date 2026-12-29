// Filing the return: three steps that take a moment, a receipt at the end, and no way back.
import { useRouter } from 'vue-router'
import { toast } from '../../../../../ui/Toast/toast'
import { wait } from '../../../fake/clock'
import { correctReturn, fileReturn, mustBeReady, mustDiffer } from '../commands/vat'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { figuresOf } from '../state/derived'
import { filing, looksAt } from '../state/filing'
import { outside } from '../state/start'
import { useActs } from './acts'

export function useVatActs() {
  const { t, run, final, sentence } = useActs()
  const { money, monthYear } = useWords()
  const router = useRouter()

  async function send(month: string, corrected: boolean): Promise<boolean> {
    if (filing.value?.job.status === 'running') return false
    const began = new Date().toISOString()
    const figures = figuresOf(month)
    const report = (step: 'check' | 'send' | 'receipt', progress: number): void => {
      filing.value = { month, corrected, figures, job: { id: `file-${month}`, kind: 'fileReturn', status: 'running', progress, progressMessage: t(`accounting.vat.job.${step}`), startedAt: began } }
    }
    try {
      report('check', 10)
      run(() => (corrected ? mustDiffer(month) : mustBeReady(month)))
      await wait(600)
      report('send', 40)
      await outside('officeSilent')
      report('receipt', 80)
      await wait(900)
      // Now nothing of before can be taken back any more. While it was under way the books refused it (onItsWay), and had nobody answered, it still could.
      final(() => (corrected ? correctReturn(month) : fileReturn(month)))
    } catch (failure) {
      const why = sentence(failure)
      filing.value = { month, corrected, figures, job: { ...filing.value!.job, status: 'failed', error: why } }
      // Whoever went on believes it is on its way: they hear it wherever they are, with the way back to it.
      if (looksAt.value !== month) toast({ message: t('accounting.vat.done.failed', { month: monthYear(month) }), detail: why, variant: 'danger', action: { label: t('accounting.vat.done.look'), run: () => void router.push(linkTo('vat', { month })) } })
      return false
    }
    filing.value = undefined
    if (looksAt.value !== month) toast({ message: t(`accounting.vat.done.${corrected ? 'corrected' : 'filed'}`, { month: monthYear(month), amount: money(figuresOf(month)['83']!) }) })
    return true
  }
  return { fileReturn: (month: string) => send(month, false), correctReturn: (month: string) => send(month, true) }
}
