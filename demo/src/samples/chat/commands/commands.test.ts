// Every command changes something and its inverse puts everything back; what is refused says why; and
// the colleagues answer as section 6 of the script says.
import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { toRaw } from 'vue'
import { settle } from '../../../../../scripts/test/mount'
import { waiting, waitingCount } from '../derive/catchup'
import { canWithdraw, contingencyLeft, leftAfter } from '../derive/decisions'
import { messagesAt, newsOf } from '../derive/places'
import { Refused } from '../server'
import { startTheDay } from '../day'
import { state, type Inverse } from '../state'
import { stand, type Stand } from '../testing'
import { on } from '../time'
import type { State } from '../types'
import { addMembers, archiveChannel, createChannel, followChannel, joinChannel, leaveChannel, moveChannel, openDirect, updateChannel } from './channels'
import { decideRequest, followThread, renameThread, requestDecision, setOutcome, withdrawDecision } from './decide'
import { addVersion, removeFile, shareFile, uploadFile } from './files'
import { holdHuddle, inviteToHuddle, leaveHuddle, muteHuddle, saveHuddleNotes, shareInHuddle, startHuddle } from './huddle'
import { muteChannel, openWorkspace, pauseNotifications, rulesOf, setChannelLevel, setNotificationRule, setPresence } from './settings'
import { finishItem, markRead, markUnread, now, readPlace, reopenItem, snoozeItem } from './triage'
import { cancelScheduled, deleteMessage, deliver, editMessage, saveDraft, scheduleMessage, sendDue, sendMessage, sendWaiting, toggleReaction } from './write'

let here: Stand | undefined
beforeEach(() => { here?.end(); here = stand() })
afterAll(() => here?.end())

const pane = { conversation: 'harbour-museum', thread: 'm7' }
const plan = { conversation: 'drawings', thread: 'p1' }
const snapshot = (): State => structuredClone(JSON.parse(JSON.stringify(toRaw(state)))) as State
const reason = async (run: () => unknown): Promise<string> => {
  try {
    await run()
  } catch (failure) {
    if (failure instanceof Refused) return failure.reason
    throw failure
  }
  return 'done'
}

/** Each on its own, in an order in which each finds what it needs. */
const steps: Record<string, () => Inverse | Promise<Inverse>> = {
  readPlace: () => readPlace(pane),
  finishItem: () => finishItem({ id: 'm7' }),
  reopenItem: () => reopenItem({ id: 'm7' }),
  snoozeItem: () => snoozeItem({ id: 'seun', until: on(19, '16:00') }),
  'snoozeItem, a message': () => snoozeItem({ message: 'm9' }),
  markRead: () => markRead({ places: [{ conversation: 'workshop' }, { conversation: 'lunch-friday' }] }),
  markUnread: () => markUnread({ place: { conversation: 'workshop' }, message: 'w8' }),
  sendMessage: () => sendMessage({ place: plan, text: '1,050 mm, please.' }),
  'sendMessage, in a new thread and the channel': () => sendMessage({ place: { conversation: 'harbour-museum', thread: 'm10' }, text: 'Good.', alsoInChannel: true }),
  saveDraft: () => saveDraft({ place: pane, text: 'Yes' }),
  editMessage: () => editMessage({ id: 'm4', text: 'Good.' }),
  deleteMessage: () => deleteMessage({ id: 's1' }),
  'toggleReaction, new': () => toggleReaction({ id: 'm9', mark: 'onIt' }),
  'toggleReaction, a word': () => toggleReaction({ id: 'm9', mark: { word: 'By ten' } }),
  'toggleReaction, one more': () => toggleReaction({ id: 'm8', mark: 'agree' }),
  scheduleMessage: () => scheduleMessage({ place: { conversation: 'matteo' }, text: 'Good morning', at: on(19, '09:00') }),
  requestDecision: () => requestDecision({ place: { conversation: 'quotes' }, decision: { title: 'Send quote v3', values: [], of: 'petra', until: on(20, '12:00') } }),
  decideRequest: () => decideRequest({ id: 'r8', status: 'approved' }),
  setOutcome: () => setOutcome({ thread: 'p1', message: 'p3' }),
  'setOutcome, none': () => setOutcome({ thread: 'p1', message: null }),
  followThread: () => followThread({ thread: 'w1', follow: false }),
  renameThread: () => renameThread({ thread: 'm7', title: 'Broken pane' }),
  updateChannel: () => updateChannel({ id: 'workshop', purpose: 'Benches and tools' }),
  addMembers: () => addMembers({ id: 'quotes', members: ['matteo'] }),
  followChannel: () => followChannel({ id: 'workshop', follow: true }),
  moveChannel: () => moveChannel({ id: 'workshop', section: 'Harbour Museum', before: 'drawings' }),
  joinChannel: () => joinChannel({ id: 'glass-and-light' }),
  createChannel: () => createChannel({ name: 'Kelder site crew', purpose: 'Who is where', members: ['jonas'] }),
  leaveChannel: () => leaveChannel({ id: 'lunch-friday' }),
  archiveChannel: () => archiveChannel({ id: 'kelder-library' }),
  openDirect: () => openDirect({ people: ['kofi'] }),
  setNotificationRule: () => setNotificationRule({ about: 'all', words: ['pane'] }),
  setChannelLevel: () => setChannelLevel({ id: 'deliveries', level: 'all' }),
  muteChannel: () => muteChannel({ id: 'deliveries', muted: true }),
  pauseNotifications: () => pauseNotifications({ until: on(20, '07:30') }),
  setPresence: () => setPresence({ presence: 'busy', status: 'In a meeting' }),
  uploadFile: () => uploadFile({ name: 'ramp-2.webp', bytes: 1_500_000 }),
  addVersion: () => addVersion({ file: 'f1', place: { conversation: 'drawings' } }),
  shareFile: () => shareFile({ files: ['f1'], place: { conversation: 'press' }, text: 'The valid plan' }),
  removeFile: () => removeFile({ file: 'f11' }),
  startHuddle: () => startHuddle({ conversation: 'workshop' }),
  muteHuddle: () => muteHuddle({ muted: true }),
  inviteToHuddle: () => inviteToHuddle({ person: 'tobias' }),
  shareInHuddle: () => shareInHuddle({ file: 'f1' }),
  saveHuddleNotes: () => saveHuddleNotes({ conversation: 'workshop', text: 'Bench 2 on Wednesday' }),
  leaveHuddle: () => leaveHuddle(),
  openWorkspace: () => openWorkspace({ id: 'partners' }),
}

describe('undo', () => {
  test('each command changes something, and its inverse restores exactly what was there', async () => {
    for (const [name, run] of Object.entries(steps)) {
      const before = snapshot()
      const undo = await run()
      if (name !== 'setOutcome, none') expect([name, Bun.deepEquals(snapshot(), before)]).toEqual([name, false])
      undo()
      expect([name, snapshot()]).toEqual([name, before])
      await run() // The next one finds it done.
      await settle(1)
    }
  })

  test('all of them in turn, taken back in turn, end at the start', async () => {
    const start = snapshot()
    const back: Inverse[] = []
    for (const run of Object.values(steps)) back.push(await run())
    await settle(2)
    for (const undo of back.reverse()) undo()
    expect(snapshot()).toEqual(start)
    here!.pass(60) // Nobody answers what was never said.
    expect(snapshot()).toEqual(start)
  })

  test('takes back only its own: what a colleague did meanwhile stays', () => {
    const undo = toggleReaction({ id: 'm9', mark: 'agree' })
    toggleReaction({ id: 'm9', mark: 'agree', by: 'jonas' })
    undo()
    expect(state.messages['m9']!.reactions).toEqual([{ mark: 'agree', by: ['jonas'] }])
  })
})

describe('rooms', () => {
  test('a channel may be called like a person, and neither takes the place of the other', async () => {
    const before = JSON.stringify(state.conversations['seun'])
    const { id } = await createChannel({ name: 'Seun' })
    expect(state.conversations[id]).toMatchObject({ kind: 'channel', name: 'seun' })
    expect(id).not.toBe('seun')
    expect(JSON.stringify(state.conversations['seun'])).toBe(before)
    // The other way round: the channel was there first.
    const channel = await createChannel({ name: 'kofi' })
    const direct = openDirect({ people: ['kofi'] })
    expect(state.conversations[channel.id]).toMatchObject({ kind: 'channel' })
    expect(state.conversations[direct.id]).toMatchObject({ kind: 'direct' })
    expect(openDirect({ people: ['kofi'] }).id).toBe(direct.id)
    expect(await reason(() => createChannel({ name: 'Kofi' }))).toBe('taken')
  })

  test('the sound of a muted channel comes back with the rule it had', () => {
    setChannelLevel({ id: 'deliveries', level: 'all' })
    muteChannel({ id: 'deliveries', muted: true })
    expect(rulesOf().levels['deliveries']).toBe('none')
    muteChannel({ id: 'deliveries', muted: false })
    expect(rulesOf().levels['deliveries']).toBe('all')
    // Without one of its own it goes back to the general one.
    muteChannel({ id: 'workshop', muted: true })
    muteChannel({ id: 'workshop', muted: false })
    expect(rulesOf().levels).not.toHaveProperty('workshop')
  })
})

describe('refused', () => {
  test('says why', async () => {
    expect(await reason(() => sendMessage({ place: { conversation: 'all-hands' }, text: 'Hello' }))).toBe('postOnly')
    expect(await reason(() => sendMessage({ place: { conversation: 'tender-archive-2026' }, text: 'Hello' }))).toBe('archived')
    expect(await reason(() => sendMessage({ place: pane, text: '  ' }))).toBe('nothing')
    expect(await reason(() => editMessage({ id: 'm3', text: 'No' }))).toBe('notYours')
    expect(await reason(() => snoozeItem({ id: 'seun', until: on(19, '08:00') }))).toBe('past')
    expect(await reason(() => createChannel({ name: 'Kelder Library' }))).toBe('taken')
    expect(await reason(() => joinChannel({ id: 'quotes' }))).toBe('invitation')
    expect(await reason(() => uploadFile({ name: 'film.mov', bytes: 26 * 1024 * 1024 }))).toBe('tooLarge')
    expect(await reason(() => toggleReaction({ id: 'm9', mark: { word: 'much longer than a word' } }))).toBe('word')
    expect(await reason(() => setNotificationRule({ hours: ['18:00', '08:00'] }))).toBe('hours')
    expect(await reason(() => removeFile({ file: 'f1' }))).toBe('notYours')
    startHuddle({ conversation: 'workshop' })
    expect(await reason(() => startHuddle({ conversation: 'seun' }))).toBe('talking')
  })

  test('when the server takes nothing: nothing changes, the offer has moved on, and a message keeps its text', async () => {
    here!.show('refuse')
    const before = snapshot()
    expect(await reason(() => finishItem({ id: 'm7' }))).toBe('server')
    expect(await reason(() => decideRequest({ id: 'r8', status: 'approved' }))).toBe('offerChanged')
    expect(snapshot()).toEqual(before)
    const { id, sending } = sendMessage({ place: plan, text: '1,050 mm, please.' })
    await sending
    expect(state.messages[id]).toMatchObject({ state: 'failed', text: '1,050 mm, please.' })
    here!.show('normal')
    await deliver(id)
    expect(state.messages[id]!.state).toBeUndefined()
    expect(messagesAt(state, plan).filter(({ text }) => text === '1,050 mm, please.')).toHaveLength(1)
  })

  test('without a line messages wait and go out when it is back', async () => {
    here!.show('offline')
    const { id } = sendMessage({ place: plan, text: '1,150' })
    expect(state.messages[id]!.state).toBe('waiting')
    expect(await reason(() => decideRequest({ id: 'r8', status: 'approved' }))).toBe('offline')
    here!.show('normal')
    sendWaiting()
    await settle(2)
    expect(state.messages[id]!.state).toBeUndefined()
  })
})

describe('the colleagues', () => {
  const last = (place: { conversation: string; thread?: string }): { from: string; text: string } => messagesAt(state, place).at(-1)!

  test('Petra orders after the approval, and the outcome says so', async () => {
    await decideRequest({ id: 'r8', status: 'approved' })
    expect(contingencyLeft(state, 'harbour-museum')).toBe(74_500)
    expect(state.threads['m7']!.outcome).toMatchObject({ status: 'approved', by: 'ines' })
    here!.pass(4)
    expect(state.typing['m7']).toEqual(['petra'])
    expect(canWithdraw(state, state.messages['r8']!)).toBe(true)
    here!.pass(3)
    expect(state.typing['m7']).toBeUndefined()
    expect(last(pane)).toMatchObject({ from: 'petra', text: 'Ordered. Confirmation 20871, tomorrow 14:00 at ramp 2.' })
    expect(state.threads['m7']!.outcome).toMatchObject({ text: 'Express pane ordered, arrives Wed 14:00', by: 'ines' })
    expect(state.threads['m7']!.outcome!.status).toBeUndefined()
    expect(await reason(() => withdrawDecision({ id: 'r8' }))).toBe('actedOn')
  })

  test('an answer that is taken back in time is not acted on', async () => {
    const start = snapshot()
    await decideRequest({ id: 'r8', status: 'approved' })
    await withdrawDecision({ id: 'r8' })
    here!.pass(20)
    expect(state.messages['r8']).toEqual(start.messages['r8'] as never)
    expect(state.threads['m7']!.outcome).toBeUndefined()
    expect(last(pane).text).toContain('Approve the express order?')
  })

  test('Kofi cuts at the height he is given', async () => {
    const { sending } = sendMessage({ place: plan, text: '1150 mm, please.' })
    await sending
    here!.pass(5)
    expect(last(plan)).toMatchObject({ from: 'kofi', text: '1,150 it is. 7 to 14 are cut by 11:00.' })
  })

  test('Seun answers once, then he nods', async () => {
    finishItem({ id: 'seun' })
    expect(waitingCount(state, now())).toBe(3)
    await sendMessage({ place: { conversation: 'seun' }, text: 'Yes, call me at nine.' }).sending
    here!.pass(6)
    expect(last({ conversation: 'seun' }).text).toBe('Good. Thursday 16:00 then, I tell them.')
    expect(waiting(state, now()).find(({ id }) => id === 'seun')?.reason).toEqual({ kind: 'direct', count: 1, guest: false })
    const { id, sending } = sendMessage({ place: { conversation: 'seun' }, text: 'Thank you.' })
    await sending
    here!.pass(4)
    expect(state.messages[id]!.reactions).toEqual([{ mark: 'agree', by: ['seun'] }])
  })

  test('who is asked for a decision approves it, Hanne not everything', async () => {
    const ask = async (of: string, title: string, amount: number): Promise<string> => {
      requestDecision({ place: { conversation: 'quotes' }, decision: { title, amount, values: [], of, until: on(19, '12:00') } })
      await settle(2)
      here!.pass(6)
      return Object.values(state.messages).at(-1)!.decision!.status
    }
    expect(await ask('petra', 'Order more felt', 12_000)).toBe('approved')
    expect(await ask('hanne', 'Buy a second suction lifter?', 640_000)).toBe('declined')
  })

  test('who is named and online says On it, the others stay silent', async () => {
    const { id, sending } = sendMessage({ place: { conversation: 'harbour-museum' }, text: '@Kofi, see the thread. @Amira, too.' })
    await sending
    here!.pass(10)
    expect(state.messages[id]!.reactions).toEqual([{ mark: 'onIt', by: ['kofi'] }])
  })

  test('Seun takes a call, Wiebke is not there', () => {
    startHuddle({ conversation: 'seun' })
    here!.pass(3)
    expect(snapshot().huddles['seun']).toMatchObject({ state: 'running', people: ['ines', 'seun'] })
    here!.pass(130)
    leaveHuddle()
    expect({ ...last({ conversation: 'seun' }) }).toMatchObject({ from: 'ines' })
    expect(Object.values(snapshot().messages).at(-1)!.call).toEqual({ seconds: 131, people: ['ines', 'seun'], notes: '' })
    startHuddle({ conversation: 'wiebke' })
    here!.pass(3)
    expect(state.huddles['wiebke']!.state).toBe('calling')
    here!.pass(3)
    expect(state.huddles['wiebke']!.state).toBe('unanswered')
  })

  test('a call that nobody took is over with the next one, a talk that runs is not', async () => {
    startHuddle({ conversation: 'wiebke' })
    here!.pass(6)
    startHuddle({ conversation: 'seun' })
    expect(Object.keys(snapshot().huddles)).toEqual(['seun'])
    expect(await reason(() => startHuddle({ conversation: 'petra' }))).toBe('talking')
  })

  test('who is called into a talk comes, or does not; Seun shows the plan he stands before', () => {
    startHuddle({ conversation: 'seun' })
    here!.pass(3)
    inviteToHuddle({ person: 'petra' })
    inviteToHuddle({ person: 'matteo' })
    expect(snapshot().huddles['seun']).toMatchObject({ people: ['ines', 'seun'], invited: ['petra', 'matteo'] })
    here!.pass(6)
    expect(snapshot().huddles['seun']).toMatchObject({ people: ['ines', 'seun', 'petra'], invited: [], missed: ['matteo'] })
    here!.pass(8)
    expect(snapshot().huddles['seun']).toMatchObject({ file: 'f1', fileBy: 'seun' })
  })

  test('while the line is cut the talk does not get longer', () => {
    startHuddle({ conversation: 'petra' })
    here!.pass(2)
    here!.pass(60)
    holdHuddle({ lost: true })
    here!.pass(300)
    holdHuddle({ lost: false })
    here!.pass(60)
    leaveHuddle()
    expect(Object.values(snapshot().messages).at(-1)!.call!.seconds).toBe(120)
  })

  test('Seun is not told "good" when the answer was a no or a question', async () => {
    const say = async (text: string): Promise<string> => {
      const { id, sending } = sendMessage({ place: { conversation: 'seun' }, text })
      await sending
      here!.pass(6)
      const { from, text: answer } = last({ conversation: 'seun' })
      return from === 'seun' ? answer : `${state.messages[id]!.reactions?.map(({ mark }) => mark).join() ?? 'nothing'}`
    }
    expect(await say('Is Wiebke fine with it?')).toBe('onIt')
    expect(await say('I can\'t on Thursday.')).toBe('Understood. I ask them for another time.')
    here!.end()
    here = stand()
    expect(await say('No problem, go ahead.')).toBe('Good. Thursday 16:00 then, I tell them.')
  })

  test('nobody answers what they cannot read', async () => {
    const { id, sending } = sendMessage({ place: { conversation: 'petra' }, text: 'Ask @Kofi, please. @Petra, thank you.' })
    await sending
    here!.pass(10)
    expect(state.messages[id]!.reactions).toEqual([{ mark: 'onIt', by: ['petra'] }])
  })

  test('Kofi and Petra do not say the same thing twice', async () => {
    const say = (place: typeof plan, text: string) => { const sent = sendMessage({ place, text }); return sent.sending.then(() => { here!.pass(7); return sent.id }) }
    await say(plan, '1,050 mm, please.')
    const again = await say(plan, 'So 1,050, as you wrote.')
    expect(state.messages[again]!.reactions).toEqual([{ mark: 'agree', by: ['kofi'] }])
    await say(plan, 'Sorry, 1,150.')
    expect(last(plan).text).toStartWith('1,150 it is.')
    await decideRequest({ id: 'r8', status: 'declined' })
    expect(leftAfter(state, state.messages['r8']!.decision!)).toBe(258_500) // What is not ordered costs nothing.
    here!.pass(7)
    expect(last(pane).text).toStartWith('Understood. I ask for standard')
    expect(state.messages[await say(pane, 'All right.')]!.reactions).toEqual([{ mark: 'agree', by: ['petra'] }])
  })

  test('who is away answers when they come: Matteo at nine, Amira at eleven, and says so with their presence', async () => {
    startTheDay(() => false)
    const { id, sending } = sendMessage({ place: { conversation: 'drawings' }, text: '@Matteo, is detail 3 in rev D?' })
    requestDecision({ place: { conversation: 'drawings', thread: 'p1' }, decision: { title: 'Order the rails', values: [], of: 'amira', until: on(19, '12:00') } })
    await sending
    await settle(2)
    here!.pass(60)
    expect(state.messages[id]!.reactions).toBeUndefined()
    here!.pass(8 * 60)
    expect(state.people['matteo']!.presence).toBe('online')
    expect(state.messages[id]!.reactions).toEqual([{ mark: 'onIt', by: ['matteo'] }])
    expect(state.threads['p1']!.outcome).toBeUndefined()
    here!.pass(2 * 60 * 60)
    expect(state.people['amira']).toMatchObject({ presence: 'online' })
    expect(state.people['amira']!.status).toBeUndefined()
    // In a thread the answer is what it led to.
    expect(state.threads['p1']!.outcome).toMatchObject({ text: 'Order the rails', by: 'amira', status: 'approved' })
  })

  test('two messages come by themselves, not while somebody writes there', () => {
    startTheDay((conversation) => conversation === 'workshop')
    here!.pass(41)
    expect(newsOf(state, 'workshop').messages).toBe(4)
    here!.pass(60)
    expect(newsOf(state, 'deliveries').messages).toBe(4)
  })

  test('a message for nine goes out at nine', async () => {
    scheduleMessage({ place: { conversation: 'matteo' }, text: 'Good morning', at: on(19, '09:00') })
    sendDue()
    expect(Object.keys(state.scheduled)).toHaveLength(1)
    here!.pass(8 * 60)
    sendDue()
    await settle(2)
    expect(last({ conversation: 'matteo' }).text).toBe('Good morning')
    expect(state.scheduled).toEqual({})
    scheduleMessage({ place: { conversation: 'matteo' }, text: 'Later', at: on(19, '10:00') })
    cancelScheduled({ id: Object.keys(state.scheduled)[0]! })
    expect(state.scheduled).toEqual({})
  })

  test('planned and taken back, a message comes before what was written since, and once only', () => {
    const place = { conversation: 'matteo' }
    saveDraft({ place, text: 'Good morning' })
    const undo = scheduleMessage({ place, text: 'Good morning', at: on(19, '09:00') })
    expect(state.drafts['matteo']).toBeUndefined()
    saveDraft({ place, text: 'And the rails?' })
    undo()
    undo()
    expect([state.drafts['matteo']?.text, state.scheduled]).toEqual(['Good morning\n\nAnd the rails?', {}])
  })
})
