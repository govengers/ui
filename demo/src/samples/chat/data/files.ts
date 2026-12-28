// The files of Norrholt. Where a file was posted follows from the messages that carry it.
import { on } from '../time'
import type { FileItem, FileKind, Moment } from '../types'

const file = (id: string, name: string, kind: FileKind, tenths: number, from: string, at: Moment, more: Partial<FileItem> = {}): FileItem => ({ id, workspace: 'norrholt', name, kind, tenths, from, at, ...more })

export const files: readonly FileItem[] = [
  file('f1', 'HM-204_floor-plan_rev-D.pdf', 'drawing', 24, 'matteo', on(18, '14:05'), { pages: 3, replaces: 'f2', shows: 'Floor plan with 14 showcases; showcase 7 stands 120 mm nearer to the door than in rev C' }),
  file('f2', 'HM-204_floor-plan_rev-C.pdf', 'drawing', 23, 'matteo', on(11, '08:10'), { pages: 3, shows: 'Floor plan with 14 showcases before showcase 7 was moved' }),
  file('f3', 'HM-311_showcase-07_base-joint.pdf', 'drawing', 9, 'matteo', on(18, '14:05'), { pages: 1, shows: 'Section through the base joint of showcase 7 with three dimensions' }),
  file('f4', 'crate-2-corner.webp', 'image', 18, 'seun', on(19, '07:19'), { shows: 'A plywood crate with a crushed, splintered corner' }),
  file('f5', 'pane-7-crack-left.webp', 'image', 21, 'seun', on(19, '07:31'), { shows: 'The side pane beside its frame, cracked from the lower left corner upwards' }),
  file('f6', 'pane-7-crack-edge.webp', 'image', 19, 'seun', on(19, '07:31'), { shows: 'The edge of the pane from close up, where the crack begins' }),
  file('f7', 'gallery-2-morning.webp', 'image', 26, 'seun', on(19, '08:22'), { shows: 'Gallery 2 in morning light, a row of empty showcases with a gap in it' }),
  file('f8', 'label-proof_01-06.pdf', 'document', 47, 'kofi', on(14, '08:33')),
  file('f9', 'brenholm-offer_2027-0093.pdf', 'document', 2, 'petra', on(19, '08:09')),
  file('f10', 'climate-log_01-06.csv', 'document', 1, 'wiebke', on(18, '18:12')),
  file('f11', 'opening-schedule_rev-2.pdf', 'document', 3, 'ines', on(15, '09:30')),
  file('f12', 'kelder_reading-room_quote-v3.pdf', 'document', 6, 'petra', on(15, '16:20')),
  file('f13', 'truck-2_load-list.xlsx', 'document', 1, 'luc', on(18, '15:45')),
  file('f14', 'suction-lifter_inspection-2026.pdf', 'document', 12, 'tobias', on(5, '09:40')),
]
