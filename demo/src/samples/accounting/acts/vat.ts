// Filing the return: three steps that take a moment, a receipt at the end, and no way back.
import { toast } from '../../../../../ui/Toast/toast'
import { wait } from '../../../fake/clock'
import { correctReturn, fileReturn, mustBeReady, mustDiffer } from '../commands/vat'
import { useWords } from '../parts/words'
import { figuresOf } from '../state/derived'
import { filing, looksAt } from '../state/filing'
import { outside } from '../state/start'
import { useActs } from './acts'

export function useVatActs() {
  const { t, run, final, sentence } = useActs()
  const { money, monthYear } = useWords()

  async function send(month: string, corrected: boolean): Promise<boolean> {
    if (filing.value?.job.status === 'running') return false
    const began = new Date().toISOString()
    const report = (step: 'check' | 'send' | 'receipt', progress: number): void => {
      filing.value = { month, corrected, job: { id: `file-${month}`, kind: 'fileReturn', status: 'running', progress, progressMessage: t(`accounting.vat.job.${step}`), startedAt: began } }
    }
    try {
      report('check', 10)
      // With the yes, and not with the receipt: an Undo still on the screen would change the figures under way.
      final(() => (corrected ? mustDiffer(month) : mustBeReady(month)))
      await wait(600)
      report('send', 40)
      await outside('officeSilent')
      report('receipt', 80)
      await wait(900)
      run(() => (corrected ? correctReturn(month) : fileReturn(month)))
    } catch (failure) {
      filing.value = { month, corrected, job: { ...filing.value!.job, status: 'failed', error: sentence(failure) } }
      return false
    }
    filing.value = undefined
    if (looksAt.value !== month) toast({ message: t(`accounting.vat.done.${corrected ? 'corrected' : 'filed'}`, { month: monthYear(month), amount: money(figuresOf(month)['83']!) }) })
    return true
  }
  return { fileReturn: (month: string) => send(month, false), correctReturn: (month: string) => send(month, true) }
}
