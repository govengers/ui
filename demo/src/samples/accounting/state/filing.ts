// The return that is on its way to the tax office, or did not get through. It goes on when the visitor
// leaves the page, so it stands here and not in the view.
import { shallowRef } from 'vue'
import type { JobLike } from '../../../../../ui/blocks/JobProgress/job'
import type { Figures } from '../rules/vat'

export interface Filing {
  month: string
  corrected: boolean
  /** What somebody said yes to. One that failed goes out again with these, or not without another yes. */
  figures: Figures
  job: JobLike
}
export const filing = shallowRef<Filing>()
/** The month on screen: whoever looks at it needs no toast to hear that it went through. */
export const looksAt = shallowRef<string>()
