// What somebody has begun on a request: an answer, a reason, a comment.
import { draftsOf } from '../parts/drafts'

export interface Draft {
  /** The digits, or an own answer. */
  text: string
  /** What stands open over the buttons: the reason for a no, or the comment for a review. */
  open: 'reason' | 'comment' | null
  reason: string
  own: string
  comment: string
}
export const useDraft = draftsOf<Draft>(() => ({ text: '', open: null, reason: '', own: '', comment: '' }))
