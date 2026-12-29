// The days a step would make too full where it and what follows it go, in one sentence.
import type { Words } from '../words'
import type { MoveOption } from '../world/hall'

export const tooFull = ({ full }: MoveOption, { say, list }: Words): string => (full.length === 0 ? '' : say('erp.production.dialog.full', { cells: list(full.map(({ op, day, over }) => say('erp.production.dialog.fullAt', { op, day, over }))) }))
