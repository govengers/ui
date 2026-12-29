// The assistant's side of the server: a question goes in, the answer is written step by step on the clock of
// the sample, and what it would change waits for a yes. What it says is answers.ts.
import { flag, nonEmpty, oneOf, optional, stringList } from '../../../fake/rules'
import { Refusal } from '../../../fake/query'
import { worldOf } from '../../../fake/world'
import type { Message, Shown, Tables } from '../model'
import { changedSince, replyTo, writeOf, type Reply } from './answers'
import { changeIssue, type Context } from './change'

const { call } = worldOf<Tables, Shown>()
type Id = { id: string }

/** In ms: one step of the work, and a few words of the answer. */
const pace = { step: 700, words: 90 }
/** What a yes is about: whose it is, when it is planned and how far it is. Another title changes nothing. */
function standOf(context: Context, id: string): string {
  const { assignee, week, cycle, status, estimate } = context.get('issues', id)
  return JSON.stringify([assignee, week, cycle, status, estimate])
}
/** The run that writes a message now: an older one that was stopped writes no more. */
const runs = new Map<string, symbol>()

const stepsAfter = (steps: Reply['steps'], ended: number): NonNullable<Message['steps']> =>
  steps.slice(0, ended + 1).map((step, at) => ({ id: String(at), ...step, detail: at < ended ? step.detail : undefined, status: at < ended ? 'done' : 'running' }))

function write(context: Context, id: string, question: string): void {
  const run = Symbol(id)
  runs.set(id, run)
  // What the application says in this moment, also when somebody changes it while the answer is written.
  const reply = replyTo(question, context)
  const words = reply.text.split(' ')
  let at = 0
  const then = (after: number, patch: () => Partial<Message>): void => {
    at += after
    context.after(at, () => { if (runs.get(id) === run) context.update('conversation', id, patch()) })
  }
  reply.steps.forEach((_, index) => then(index === 0 ? pace.words : pace.step, () => ({ steps: stepsAfter(reply.steps, index) })))
  then(pace.step, () => ({ steps: stepsAfter(reply.steps, reply.steps.length) }))
  for (let shown = 6; shown < words.length; shown += 6) then(pace.words, () => ({ text: words.slice(0, shown).join(' ') }))
  then(pace.words, () => {
    runs.delete(id)
    return {
      text: reply.text, streaming: false, endedAt: context.now(), ...(reply.plan ? { plan: reply.plan } : {}),
      ...(reply.gives ? { gives: { ...reply.gives, was: standOf(context, reply.gives.issue) }, approval: { status: 'pending' as const, writes: [writeOf(context, reply.gives)] } } : {}),
    }
  })
}

export const assistantCalls = {
  sendMessage: call({
    upserts: 'conversation',
    body: { text: nonEmpty, mode: optional(oneOf(['chat', 'guide', 'drive'])), about: optional(stringList) },
    run(context, _, { text }) {
      const question: Message = context.insert('conversation', { id: context.id(), role: 'user', text, createdAt: context.now() })
      const answer = context.insert('conversation', { id: context.id(), role: 'agent', text: '', createdAt: new Date(context.clock.now() + 1).toISOString(), streaming: true, asked: text })
      write(context, answer.id, text)
      return question
    },
  }),
  /** Ends what is being written; what stands there stays. */
  cancelAnswer: call({
    run(context) {
      for (const { id, steps } of context.tables.conversation.filter(({ streaming }) => streaming)) {
        runs.delete(id)
        context.update('conversation', id, { streaming: false, stopped: true, endedAt: context.now(), ...(steps ? { steps: steps.filter(({ status }) => status === 'done') } : {}) })
      }
    },
  }),
  retryAnswer: call({
    run(context, { id }: Id) {
      const { asked } = context.get('conversation', id)
      if (asked === undefined) throw new Refusal('not_found')
      context.update('conversation', id, { text: '', steps: undefined, plan: undefined, approval: undefined, gives: undefined, stopped: undefined, endedAt: undefined, streaming: true, createdAt: context.now() })
      write(context, id, asked)
    },
  }),
  renewConversation: call({
    run(context) {
      runs.clear()
      for (const { id } of [...context.tables.conversation]) context.remove('conversation', id)
    },
  }),
  /** Yes or no to what an answer would change. Somebody else may have changed the issue meanwhile: then nothing is written. */
  decideWrites: call({
    body: { confirm: flag },
    run(context, { id }: Id, { confirm }) {
      const { approval, gives } = context.get('conversation', id)
      if (approval === undefined || gives === undefined) throw new Refusal('not_found')
      if (approval.status !== 'pending') throw new Refusal('conflict')
      const same = standOf(context, gives.issue) === gives.was
      if (confirm && same) changeIssue(context, gives.issue, { assignee: gives.person, week: gives.week })
      context.update('conversation', id, { approval: { ...approval, status: confirm ? 'approved' : 'declined', by: context.get('people', context.user).name, decidedAt: context.now(), ...(confirm && !same ? { error: changedSince(gives.issue) } : {}) } })
    },
  }),
}
