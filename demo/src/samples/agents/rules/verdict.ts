// The one sentence over a test: better or not, and never without what got worse. Which sentence follows from
// the counts; the words are messages (agents.test.verdict.*).
import type { Test } from '../model'
import type { Verdict } from './tests'

export type VerdictKey = 'live' | 'running' | 'stopped' | 'partial' | 'better' | 'mixed' | 'worse' | 'same'
export function verdictKey(test: Test | undefined, verdict: Verdict): VerdictKey {
  if (test === undefined) return 'live'
  if (test.state === 'running') return 'running'
  if (test.state === 'stopped') return 'stopped'
  if (verdict.missed > 0) return 'partial'
  if (test.version === test.against.version) return 'live'
  if (verdict.worse > 0) return verdict.right > verdict.liveRight ? 'mixed' : 'worse'
  return verdict.better > 0 ? 'better' : 'same'
}
