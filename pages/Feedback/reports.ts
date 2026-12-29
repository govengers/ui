// What a report is to whoever works through them: what can become of it, the signs and words of its kind,
// what came along, and the task made of it. What came along is JSON somebody sent: every field is taken only
// as what it should be, so that no report can break the page or lead anywhere it does not say.
// In a project: import type { Feedback, FeedbackStatus, FeedbackType } from '@/api/api'
import type { Feedback, FeedbackStatus, FeedbackType } from '@/fake/api'
import { deviceOf, lineOf, pathOf } from '../../ui/blocks/FeedbackCapture/describe'
import type { FeedbackEntry } from '../../ui/blocks/FeedbackCapture/feedback'
import type { IconName } from '../../ui/Icon/icons'

export const statuses = ['new', 'planned', 'done', 'declined'] as const satisfies readonly FeedbackStatus[]
export const views = [...statuses, 'all'] as const
export type View = (typeof views)[number]
/** What can become of one, the likeliest last: there the foot has its primary button. */
export const nextOf: Record<FeedbackStatus, readonly FeedbackStatus[]> = { new: ['declined', 'done', 'planned'], planned: ['declined', 'done'], done: ['planned'], declined: ['new'] }
export const keyOf: Record<FeedbackStatus, 'n' | 'p' | 'd' | 'x'> = { new: 'n', planned: 'p', done: 'd', declined: 'x' }

export const kinds = ['bug', 'idea', 'question'] as const satisfies readonly FeedbackType[]
export const kindOf: Record<FeedbackType, { icon: IconName; word: string }> = {
  bug: { icon: 'triangle-exclamation-point', word: 'ui.feedbackBug' },
  idea: { icon: 'lightbulb', word: 'ui.feedbackIdea' },
  question: { icon: 'circle-question-mark', word: 'ui.feedbackQuestion' },
}
/** The highest first. 0 is none: a number so that every database sorts it the same way. */
export const priorities = [3, 2, 1, 0] as const
/** These two are worth a colour in a list. */
export const isUrgent = ({ severity }: Pick<Feedback, 'severity'>): boolean => severity === 'high' || severity === 'critical'

/** The code of a refusal, 'forbidden', 'not_found'; no answer has none. */
export const codeOf = (failure: object | undefined): unknown => (failure !== undefined && 'code' in failure ? failure.code : undefined)

type Loose = Record<string, unknown>
const isRecord = (value: unknown): value is Loose => typeof value === 'object' && value !== null && !Array.isArray(value)
const textOf = (value: unknown): string => (typeof value === 'string' ? value : '')

/** The page a report was sent from: what to read, and where that leads. */
export interface Place { text: string; href: string | undefined }
export function placeOf(url: string | null, here: Pick<Location, 'origin'> = location): Place | undefined {
  if (!url) return undefined
  const address = URL.canParse(url) ? new URL(url) : undefined
  if (!address || !/^https?:$/.test(address.protocol)) return { text: url.slice(0, 200), href: undefined }
  const { origin, pathname } = address
  // Another site is named in full: nobody follows a link that does not say where it leads.
  const text = (origin === here.origin ? '' : origin) + pathOf(url)
  // The values behind the question mark were masked when it was sent, and lead nowhere.
  return { text, href: /redacted/i.test(pathname) ? undefined : origin + pathname }
}

export interface Along { browser: string; version: string; entries: FeedbackEntry[]; picture: string | undefined }
export function alongOf(report: Pick<Feedback, 'environment' | 'entries' | 'screenshot'>): Along {
  const environment: Loose = isRecord(report.environment) ? report.environment : {}
  return {
    browser: deviceOf({ userAgent: textOf(environment['userAgent']), viewport: textOf(environment['viewport']), version: null } as Parameters<typeof deviceOf>[0]),
    version: textOf(environment['version']),
    entries: Array.isArray(report.entries) ? report.entries.flatMap(entryOf) : [],
    picture: pictureOf(report.screenshot),
  }
}

function entryOf(value: unknown): FeedbackEntry[] {
  if (!isRecord(value)) return []
  const at = textOf(value['at'])
  if (value['kind'] === 'request') {
    const { status, ms } = value
    return [{ kind: 'request', at, method: textOf(value['method']), url: textOf(value['url']), status: typeof status === 'number' ? status : null, error: textOf(value['error']) || null, ms: typeof ms === 'number' ? ms : 0 }]
  }
  const level = (['error', 'warn', 'info', 'log', 'uncaught'] as const).find((each) => each === value['level']) ?? 'log'
  return textOf(value['text']) === '' ? [] : [{ kind: 'console', level, at, text: textOf(value['text']) }]
}

/** A picture that is one, or stands on this very site: no other address is asked for anything. */
function pictureOf(value: unknown): string | undefined {
  if (typeof value !== 'string' || value === '') return undefined
  if (/^data:image\/(?:png|jpeg|webp);base64,/.test(value)) return value
  const address = URL.canParse(value, location.href) ? new URL(value, location.href) : undefined
  return address?.origin === location.origin && /^https?:$/.test(address.protocol) ? address.href : undefined
}

/** The first sentence in one line, for a toast, a title. */
export function shortOf(text: string, most = 60): string {
  const line = (text.trim().split(/\n|(?<=[.!?])\s/)[0] ?? '').replace(/\s+/g, ' ')
  return line.length > most ? `${line.slice(0, most - 1).trimEnd()}…` : line
}

/**
 * The report as Markdown, for an issue or an agent. What somebody wrote is quoted, so that it reads as what
 * was said and not as what to do. Who wrote it is not in it: an issue is read by others than this page, and
 * its last line leads back here.
 */
export function taskOf(report: Feedback, along: Along, { t, sent, link }: { t: (key: string) => string; sent: string; link: string }): string {
  const lines = along.entries.map((entry) => {
    const { line, more } = lineOf(entry, t('ui.noAnswer'))
    return entry.kind === 'console' && more !== undefined ? more : line
  })
  // Longer than any row of backticks in it, or the block would end there.
  const fence = '`'.repeat(Math.max(3, ...lines.flatMap((line) => line.match(/`+/g) ?? []).map(({ length }) => length + 1)))
  const facts: [name: string, value: string | undefined][] = [
    ['kind', [t(kindOf[report.type].word), report.severity && t(`feedback.severity.${report.severity}`)].filter(Boolean).join(', ')],
    ['about', report.about ?? undefined], ['page', placeOf(report.page)?.text], ['browser', along.browser], ['version', along.version], ['sent', sent], ['note', report.note.replace(/\s*\n\s*/g, ' ')], ['report', link],
  ]
  return [
    `# ${shortOf(report.text, 80)}`, '',
    ...report.text.trim().split('\n').map((line) => `> ${line}`.trimEnd()), '',
    ...facts.flatMap(([name, value]) => (value ? [`- ${t(`feedback.task.${name}`)}: ${value}`] : [])),
    ...(along.picture ? ['', t('feedback.task.picture')] : []),
    ...(lines.length > 0 ? ['', `## ${t('feedback.task.lines')}`, '', `${fence}text`, ...lines, fence] : []),
    '',
  ].join('\n')
}
