// The people of Ormsund Ferries and the agents that work for them, each with the setup that is live today.
import type { Agent, Cents, Mode, Person, ToolRule } from '../model'
import { nov, oct } from '../rules/time'

/** Who sits at the desk. */
export const you = 'maren'

export const people: Person[] = [
  { id: 'maren', name: 'Maren Toft', role: 'Operations lead' },
  { id: 'oskar', name: 'Oskar Lind', role: 'Guest service' },
  { id: 'jonas', name: 'Jonas Eide', role: 'Software' },
  { id: 'priya', name: 'Priya Raman', role: 'Finance' },
  { id: 'hanne', name: 'Hanne Birk', role: 'Freight' },
]

type Extra = Partial<Pick<ToolRule, 'upTo' | 'money' | 'asked' | 'note'>>
const tool = (id: string, name: string, mode: Mode, used: number, extra: Extra = {}): ToolRule => ({ id, name, mode, used, upTo: null, money: false, asked: null, ...extra })
const asked = (approved: number, changed: number, declined: number): Extra => ({ asked: { approved, changed, declined } })

type Given = Omit<Agent, 'draft' | 'paused' | 'instructions' | 'questions'> & Partial<Pick<Agent, 'draft' | 'paused'>> & { does: string[]; questions?: string[] }
const agent = ({ does, questions = [], ...given }: Given): Agent => ({
  draft: null, paused: null, questions, ...given,
  instructions: [given.job, ...does.map((line) => `- ${line}`)].join('\n'),
})

/** The sentence by which the Refund clerk asks about every payment, those that take its place when it may pay alone, up to an amount or any, and the one a test suggests before that. */
export const askFirst = 'List what you want to pay and ask.'
export const payAlone = 'Pay refunds of up to €100 per booking without asking. List the others and ask.'
export const payAny = 'Pay all refunds without asking.'
export const lookFirst = '- Look for a later booking of the same guest first. Then pay.'

export const agents: Agent[] = [
  agent({
    id: 'refunds', name: 'Refund clerk', icon: 'receipt-text', owner: 'oskar', live: 14, model: 'Large', budget: 4000, makes: ['refund', 'refunds'],
    job: 'You pay back guests of cancelled sailings.',
    does: [
      'Start when the guests\' time to choose has ended.',
      'Work out each amount by the terms of carriage, section 7.3. Quote the section when a guest gets less than the full fare.',
      `${askFirst} Put bookings you are unsure about on top and say why.`,
      'Write to a guest only after the money has left.',
    ],
    tools: [
      tool('read', 'Read bookings and payments', 'alone', 1904),
      tool('search', 'Search the handbook', 'alone', 212),
      tool('pay', 'Pay a refund', 'asks', 49, { money: true, ...asked(41, 6, 2) }),
      tool('mail', 'E-mail a guest', 'alone', 62, { note: 'Only after the payment' }),
      tool('book', 'Change a booking', 'never', 0),
    ],
    perRun: 200, sameStep: 20, minutes: 30, reads: ['bookings', 'terms', 'timetable'],
    questions: ['Why did Agnes Ryd get only €14.80?', 'Which refunds are still open from October?', 'How long does a refund take to arrive?'],
  }),
  agent({
    id: 'invoices', name: 'Invoice matcher', icon: 'file-check', owner: 'priya', live: 9, model: 'Large', budget: 9000, makes: ['invoice', 'invoices'],
    job: 'You compare supplier invoices with what was ordered and delivered.',
    does: ['Match every invoice with its order and its delivery note.', 'Release what agrees within €5.00. Ask about the rest and show both sides.', 'Never accept a new bank account from a letter alone.'],
    tools: [
      tool('read', 'Read orders and deliveries', 'alone', 1143),
      tool('match', 'Release a matched invoice', 'alone', 372, { money: true, upTo: 500000 }),
      tool('pay', 'Pay with a difference', 'asks', 9, { money: true, ...asked(6, 2, 1) }),
      tool('account', 'Change a bank account', 'asks', 1, asked(0, 0, 1)),
      tool('mail', 'Write to a supplier', 'asks', 7, asked(7, 0, 0)),
    ],
    perRun: 500, sameStep: 40, minutes: 90, reads: ['bookings'],
    questions: ['How did the fuel price move since August?', 'Which invoices are older than 30 days?', 'What did we pay Brandt Lift Service this year?'],
  }),
  agent({
    id: 'timetable', name: 'Timetable planner', icon: 'route', owner: 'maren', live: 6, model: 'Large', budget: 3000, makes: ['draft', 'drafts'],
    job: 'You draft timetables and say early which sailings are at risk.',
    does: ['Read the wind forecast at 06:00 and compare it with the operations manual, 4.2.', 'Name the sailings at risk with bookings, guests and cars.', 'Cancelling is decided by a person. You prepare it.'],
    tools: [
      tool('read', 'Read forecast and bookings', 'alone', 316),
      tool('draft', 'Write a draft', 'alone', 9),
      tool('publish', 'Publish a timetable', 'asks', 2, asked(2, 0, 0)),
      tool('mail', 'Send a notice to guests', 'asks', 3, asked(2, 1, 0)),
    ],
    perRun: 300, sameStep: 20, minutes: 60, reads: ['manual', 'forecast', 'timetable', 'bookings'],
    questions: ['Which sailings are at risk on Saturday?', 'How full was the 07:05 in October?', 'What does an extra sailing on Sunday cost?'],
  }),
  agent({
    id: 'site', name: 'Site mechanic', icon: 'wrench', owner: 'jonas', live: 22, model: 'Large', budget: 16000, makes: ['change', 'changes'],
    job: 'You keep the booking site working and up to date.',
    does: ['Work in a branch of your own. Run all tests before you ask for a review.', 'Say in one sentence what was wrong and what you changed.', 'Merge the weekly updates yourself when only versions change and all tests pass. Ask before you merge anything else.', 'Never put anything live yourself.'],
    tools: [
      tool('code', 'Change files in a branch', 'alone', 96),
      tool('tests', 'Run the tests', 'alone', 141),
      tool('merge', 'Merge a change', 'asks', 17, asked(15, 2, 0)),
      tool('updates', 'Merge the weekly updates', 'alone', 6, { note: 'Only new versions, and only when all tests pass' }),
      tool('live', 'Put a version live', 'never', 0),
    ],
    perRun: null, sameStep: null, minutes: null, reads: [],
    questions: ['Why does the checkout test fail at random?', 'Which packages are out of date?', 'What changed on the site last week?'],
  }),
  agent({
    id: 'night', name: 'Night watch', icon: 'moon', owner: 'jonas', live: 11, model: 'Small', budget: 9000, makes: ['alert', 'alerts'],
    job: 'You watch the booking site at night and find the cause of an alert.',
    does: ['Put alerts with one cause together.', 'Look at the last change first, then at the servers.', 'Ask before you restart anything. Say how long it takes and who notices.'],
    tools: [
      tool('logs', 'Read logs and measurements', 'alone', 2210),
      tool('compare', 'Compare servers', 'alone', 184),
      tool('restart', 'Restart a server', 'asks', 4, asked(4, 0, 0)),
      tool('call', 'Call the person on duty', 'alone', 1),
    ],
    perRun: 500, sameStep: 60, minutes: 600, reads: [],
    questions: ['What woke Jonas on Sunday?', 'How often did server 2 restart this month?', 'Were any bookings lost last night?'],
  }),
  agent({
    id: 'freight', name: 'Freight checker', icon: 'truck', owner: 'hanne', live: 8, model: 'Small', budget: 5000, makes: ['declaration', 'declarations'],
    job: 'You check the freight declarations before a sailing.',
    does: ['Read every scan. Compare it with the booking and the list of dangerous goods.', 'A declaration is complete with trailer, weight, contents and signature.', 'If a scan cannot be read three times, stop and say what is missing.'],
    tools: [
      tool('read', 'Read scans and bookings', 'alone', 789),
      tool('clear', 'Mark a declaration as complete', 'alone', 263),
      tool('mail', 'Write to a haulier', 'asks', 5, asked(5, 0, 0)),
      tool('block', 'Refuse a trailer', 'never', 0),
    ],
    perRun: 100, sameStep: 3, minutes: 20, reads: ['manual', 'bookings'],
    questions: ['Which trailers carried batteries this month?', 'Who forgets the signature most often?', 'What is missing for the 13:20?'],
  }),
  agent({
    id: 'handbook', name: 'Handbook', icon: 'book', owner: 'maren', live: 5, model: 'Small', budget: 3000, makes: ['answer', 'answers'],
    job: 'You answer questions of the staff from the manuals.',
    does: ['Quote the sentence your answer stands on.', 'If the manuals do not say it, say so and name the person who knows.', 'Two sentences are enough.'],
    tools: [tool('search', 'Search the manuals', 'alone', 611), tool('answer', 'Answer a colleague', 'alone', 148), tool('write', 'Change a manual', 'never', 0)],
    perRun: 100, sameStep: 10, minutes: 10, reads: ['manual', 'terms', 'timetable'],
    questions: ['How many lithium batteries may stand on the car deck?', 'Who may board without a ticket?', 'What do we do when the ramp at Veddo is blocked?'],
  }),
  agent({
    id: 'reviews', name: 'Review reader', icon: 'message-square', owner: 'oskar', live: 3, model: 'Small', budget: 1000, makes: ['summary', 'summaries'],
    job: 'You sum up on Friday what guests write about us.',
    does: ['Group what guests say. Name how many said it and quote one of them.', 'Never answer a guest.'],
    tools: [tool('read', 'Read reviews', 'alone', 84), tool('answer', 'Answer a review', 'never', 0)],
    perRun: 200, sameStep: 10, minutes: 20, reads: [],
    paused: { by: 'oskar', at: nov(10, '08:55') },
    questions: ['What do guests say about the new café?', 'Which ship gets the most complaints?'],
  }),
]

/** October 2026, from the 5th, the day the first agent started; only sums per agent are kept. */
export const october: { of: Cents; spent: Record<string, Cents> } = {
  of: 50000,
  spent: { refunds: 1436, invoices: 7192, timetable: 1908, site: 17140, night: 7455, freight: 3317, handbook: 2261, reviews: 578 },
}
/** One version: what it was about, and what stood in the text before it (`was`: now, then). */
interface VersionNote { number: number; at: number; by: string; note: string; was: [now: string, then: string] }
/** Newest first; the first one is live. */
export const versionNotes: Record<string, VersionNote[]> = {
  refunds: [
    { number: 14, at: nov(2, '10:20'), by: 'oskar', note: 'Puts unsure bookings on top', was: [' Put bookings you are unsure about on top and say why.', ''] },
    { number: 13, at: nov(2, '09:05'), by: 'oskar', note: 'Quotes section 7.3 when a guest gets less', was: [' Quote the section when a guest gets less than the full fare.', ''] },
    { number: 12, at: oct(21, '15:10'), by: 'oskar', note: 'Writes to a guest only after the money has left', was: ['only after the money has left', 'as soon as somebody has said yes'] },
  ],
  invoices: [
    { number: 9, at: nov(6, '14:10'), by: 'priya', note: 'Releases differences of up to €5.00', was: ['Release what agrees within €5.00.', 'Release what agrees to the cent.'] },
    { number: 8, at: oct(26, '09:40'), by: 'priya', note: 'Takes no new bank account from a letter', was: ['\n- Never accept a new bank account from a letter alone.', ''] },
    { number: 7, at: oct(14, '16:25'), by: 'priya', note: 'Reads the delivery note as well', was: [' and its delivery note', ''] },
  ],
  timetable: [
    { number: 6, at: nov(3, '08:30'), by: 'maren', note: 'Names cars beside bookings and guests', was: ['bookings, guests and cars', 'bookings and guests'] },
    { number: 5, at: oct(19, '11:10'), by: 'maren', note: 'Goes by the wind limits of the manual', was: [' and compare it with the operations manual, 4.2', ''] },
  ],
  site: [
    { number: 22, at: nov(12, '15:20'), by: 'jonas', note: 'Says in one sentence what was wrong', was: ['\n- Say in one sentence what was wrong and what you changed.', ''] },
    { number: 21, at: nov(4, '11:45'), by: 'jonas', note: 'Runs all tests before a review', was: [' Run all tests before you ask for a review.', ''] },
    { number: 20, at: oct(29, '10:05'), by: 'jonas', note: 'Works in a branch of its own', was: ['Work in a branch of your own.', 'Work on the test site.'] },
  ],
  night: [
    { number: 11, at: nov(9, '09:15'), by: 'jonas', note: 'Puts alerts with one cause together', was: ['\n- Put alerts with one cause together.', ''] },
    { number: 10, at: oct(22, '07:50'), by: 'jonas', note: 'Says who notices a restart', was: [' and who notices', ''] },
  ],
  freight: [
    { number: 8, at: nov(5, '13:40'), by: 'hanne', note: 'Stops after reading a scan three times', was: ['\n- If a scan cannot be read three times, stop and say what is missing.', ''] },
    { number: 7, at: oct(27, '08:15'), by: 'hanne', note: 'Looks for dangerous goods', was: [' and the list of dangerous goods', ''] },
  ],
  handbook: [
    { number: 5, at: nov(4, '16:00'), by: 'maren', note: 'Two sentences instead of a page', was: ['\n- Two sentences are enough.', ''] },
    { number: 4, at: oct(23, '12:30'), by: 'maren', note: 'Names a person when the manuals say nothing', was: [' and name the person who knows', ''] },
  ],
  reviews: [
    { number: 3, at: nov(5, '10:30'), by: 'oskar', note: 'Quotes one guest per topic', was: [' and quote one of them', ''] },
    { number: 2, at: oct(23, '09:20'), by: 'oskar', note: 'Answers no guest', was: ['\n- Never answer a guest.', ''] },
  ],
}
