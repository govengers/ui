// Whether a folder is complete. What comes every month, a bill, a statement, a log, is known by its name:
// the same words from the same sender with another month at the end. A month without its paper is missing.
import { monthNames, parts } from '../model/time'
import type { Day, DocumentRow, Id } from '../model/types'

export interface Missing {
  title: string
  /** Where the others of its year lie. */
  folder: Id
  /** It has come and is not filed yet. */
  waiting: Id | null
  /** It is filed, and not where the others of its year are: whoever looks through this folder does not find it. */
  lies?: { document: Id; folder: Id }
}
type Row = Pick<DocumentRow, 'id' | 'title' | 'partner' | 'folder' | 'trashedAt'>
interface Series { name: string; partner: Id | null; /** By month, counted from the year 0. */ papers: Map<number, Row> }

const named = new RegExp(`^(.+?) (${monthNames.join('|')}) (\\d{4})$`)
/** So many papers before one says that they come every month, and so many months without one until they have ended. */
const [steady, over] = [6, 3]
/** So many of a year in one folder, and more than half of them, before another folder is the wrong one. */
const together = 3

function seriesOf(documents: readonly Row[]): Series[] {
  const found = new Map<string, Series>()
  for (const document of documents) {
    const [, name, month, year] = named.exec(document.title) ?? []
    if (name === undefined || document.folder === null || document.trashedAt !== null) continue
    const key = `${name}|${document.partner}`
    const series = found.get(key) ?? { name, partner: document.partner, papers: new Map() }
    series.papers.set(Number(year) * 12 + monthNames.findIndex((each) => each === month), document)
    found.set(key, series)
  }
  return [...found.values()].filter(({ papers }) => papers.size >= steady && Math.max(...papers.keys()) - Math.min(...papers.keys()) < papers.size * 2)
}

const yearOf = (at: number): number => Math.floor(at / 12)
/** Where the papers of a year lie, but for a few that went astray; undefined while no folder has most of them. */
function usualOf({ papers }: Series, year: number): Id | undefined {
  const folders = [...papers].flatMap(([at, { folder }]) => (yearOf(at) === year ? [folder!] : []))
  return folders.find((folder) => { const { length } = folders.filter((each) => each === folder); return length >= together && length * 2 > folders.length })
}

/** Every month that is over and has no paper where one would look for it, the oldest first. */
export function missingIn(documents: readonly Row[], today: Day): Missing[] {
  const [year, month] = parts(today)
  const now = year * 12 + month - 1
  return seriesOf(documents).flatMap((series) => {
    const { name, partner, papers } = series
    const [first, last] = [Math.min(...papers.keys()), Math.max(...papers.keys())]
    const until = now - 1 - last > over ? last : Math.max(last, now - 1)
    const astray = [...papers].flatMap(([at, { id, title, folder }]): (Missing & { at: number })[] => {
      const usual = usualOf(series, yearOf(at))
      return usual === undefined || usual === folder ? [] : [{ at, title, folder: usual, waiting: null, lies: { document: id, folder: folder! } }]
    })
    return [...astray, ...Array.from({ length: until - first }, (_, index) => first + index + 1).filter((at) => !papers.has(at)).map((at): Missing & { at: number } => {
      const title = `${name} ${monthNames[at % 12]} ${yearOf(at)}`
      const near = [...papers].filter(([each]) => !astray.some((one) => one.at === each)).sort(([one], [other]) => Math.abs(one - at) - Math.abs(other - at) || one - other)
      const [, beside] = near.find(([each]) => yearOf(each) === yearOf(at)) ?? near[0]!
      return { at, title, folder: beside.folder!, waiting: documents.find((document) => document.folder === null && document.trashedAt === null && document.partner === partner && document.title === title)?.id ?? null }
    })]
  }).sort((one, other) => one.at - other.at).map(({ at: _, ...missing }) => missing)
}
