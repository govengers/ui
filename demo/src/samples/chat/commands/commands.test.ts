// Every command changes something and its inverse puts everything back; what is refused says why; and
// the colleagues answer as section 6 of the script says.
import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { toRaw } from 'vue'
import { settle } from '../../../../../scripts/test/mount'
import { filesIn, standingIn } from '../derive/about'
import { putAside, waiting, waitingCount } from '../derive/catchup'
import { canWithdraw, contingencyLeft, leftAfter } from '../derive/decisions'
import { heldBack, olderThan, postedIn, validOf } from '../derive/files'
import { messagesAt, newsOf, threadTitle } from '../derive/places'
import { Refused } from '../server'
import { startTheDay } from '../day'
import { state, type Inverse } from '../state'
import { stand, type Stand } from '../testing'
import { on } from '../time'
import type { State } from '../types'
import { addMembers, archiveChannel, createChannel, followChannel, joinChannel, leaveChannel, moveChannel, openDirect, updateChannel } from './channels'
import { decideRequest, expireDue, followThread, renameThread, requestDecision, setOutcome, withdrawDecision } from './decide'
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
  finishItem: () => finishItem({ id: 'seun' }),
  reopenItem: () => reopenItem({ id: 'seun' }),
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

  test('a channel may be called like a message, and is made in the workspace it was asked for in', async () => {
    const { id } = await createChannel({ name: 'M7' })
    expect(state.messages[id]).toBeUndefined()
    expect(state.conversations[id]).toMatchObject({ name: 'm7' })
    const { workspace } = state
    openWorkspace({ id: 'partners' })
    const other = await createChannel({ name: 'night-shift', workspace })
    expect(state.conversations[other.id]).toMatchObject({ workspace })
    expect(state.seats[other.id]!.rank).toBeGreaterThan(state.seats[id]!.rank)
  })

  test('a rule somebody gives a muted channel is not overruled by the one it had', () => {
    setChannelLevel({ id: 'drawings', level: 'all' })
    muteChannel({ id: 'drawings', muted: true })
    setChannelLevel({ id: 'drawings', level: 'addressed' })
    muteChannel({ id: 'drawings', muted: true })
    muteChannel({ id: 'drawings', muted: false })
    expect(rulesOf().levels['drawings']).toBe('addressed')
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

describe('files', () => {
  test('sent on from elsewhere leaves what one was writing there, and what is new there stays new', async () => {
    const place = { conversation: 'seun' }
    saveDraft({ place, text: 'About the floor' })
    const fresh = newsOf(state, 'seun').messages
    expect(fresh).toBeGreaterThan(0)
    shareFile({ files: ['f1'], place, text: 'The valid plan' })
    await addVersion({ file: 'f1', place })
    expect(state.drafts['seun']?.text).toBe('About the floor')
    expect(newsOf(state, 'seun').messages).toBe(fresh)
  })
  test('the old plan is not posted as the new one, and a later revision keeps its letter', async () => {
    const place = { conversation: 'drawings' }
    const files = Object.keys(state.files).length
    expect(await reason(() => addVersion({ file: 'f1', place, picked: 'HM-204_floor-plan_rev-C.pdf', bytes: 1000 }))).toBe('outdated')
    expect(await reason(() => addVersion({ file: 'f1', place, picked: 'HM-204_floor-plan_rev-d.pdf', bytes: 1000 }))).toBe('outdated')
    expect(Object.keys(state.files)).toHaveLength(files)
    const { id } = await addVersion({ file: 'f1', place, picked: 'plan_rev-F.pdf', bytes: 1000 })
    expect(state.files[id]!.name).toBe('HM-204_floor-plan_rev-F.pdf')
  })
  test('a new version is a file of the same type', async () => {
    const files = Object.keys(state.files).length
    expect(await reason(() => addVersion({ file: 'f1', place: { conversation: 'drawings' }, picked: 'holiday.png', bytes: 1000 }))).toBe('otherType')
    expect(Object.keys(state.files)).toHaveLength(files)
    expect(await reason(() => addVersion({ file: 'f1', place: { conversation: 'drawings' }, picked: 'Plan final.PDF', bytes: 1000 }))).toBe('done')
  })
  test('a new version is not taken from another drawing, and is there with its message or not at all', async () => {
    const place = { conversation: 'drawings' }
    expect(await reason(() => addVersion({ file: 'f1', place, picked: 'HM-117_section_rev-E.pdf', bytes: 1000 }))).toBe('otherDrawing')
    const adding = addVersion({ file: 'f1', place, picked: 'HM-204_floor-plan_rev-E.pdf', bytes: 1000 })
    here!.show('offline')
    const { id } = await adding
    const { files, state: way } = messagesAt(state, place).at(-1)!
    expect([[...files!], way]).toEqual([[id], undefined])
  })
  test('a version whose message was deleted is passed over: nobody is sent back to an old plan', async () => {
    const place = { conversation: 'drawings' }
    const { id: e } = await addVersion({ file: 'f1', place })
    const { id: f } = await addVersion({ file: e, place })
    const undo = deleteMessage({ id: postedIn(state, state.files[e]!.id)[0]!.id })
    expect([validOf(state, state.files['f2']!).id, validOf(state, state.files[e]!).id]).toEqual([f, f])
    expect(olderThan(state, state.files[f]!).map(({ id }) => id)).toEqual(['f1', 'f2'])
    undo()
    expect(olderThan(state, state.files[f]!).map(({ id }) => id)).toEqual([e, 'f1', 'f2'])
    removeFile({ file: e })
    expect(validOf(state, state.files['f1']!).id).toBe(f)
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

  test('when the server takes nothing: nothing changes, and a message keeps its text', async () => {
    here!.show('refuse')
    const before = snapshot()
    expect(await reason(() => finishItem({ id: 'm7' }))).toBe('server')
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

describe('what one is done with, and when', () => {
  test('a question for you is done with its answer, not before; answered it needs you no more', async () => {
    expect(await reason(() => finishItem({ id: 'm7' }))).toBe('unanswered')
    expect(waitingCount(state, now())).toBe(4)
    await decideRequest({ id: 'r8', status: 'approved' })
    expect(waitingCount(state, now())).toBe(3)
    expect(waiting(state, now())).toHaveLength(4)
    expect(await reason(() => finishItem({ id: 'm7' }))).toBe('done')
  })

  test('nor is it put off beyond the time it is due', async () => {
    expect(await reason(() => snoozeItem({ id: 'm7', until: on(19, '10:00') }))).toBe('late')
    // From the first message of the thread it is the same, and "no time" would be never.
    expect(await reason(() => snoozeItem({ message: 'm7' }))).toBe('late')
    expect(await reason(() => snoozeItem({ id: 'm7', until: on(19, '09:59') }))).toBe('done')
  })

  test('what came back and was answered needs you no more either', async () => {
    snoozeItem({ id: 'm7', until: on(19, '09:45') })
    here!.pass(54 * 60)
    expect(waitingCount(state, now())).toBe(4)
    await decideRequest({ id: 'r8', status: 'approved' })
    expect(waitingCount(state, now())).toBe(3)
    expect(waiting(state, now()).find(({ id }) => id === 'm7')!.reason.kind).toBe('decided')
  })

  test('a reply that was not taken, or waits for the line, has answered nobody', async () => {
    const reasonOf = (id: string) => waiting(state, now()).find((entry) => entry.id === id)?.reason.kind
    here!.show('refuse')
    const refused = sendMessage({ place: plan, text: '1,050 mm, please.' })
    await refused.sending
    expect(reasonOf('p1')).toBe('asks')
    here!.show('offline')
    sendMessage({ place: { conversation: 'seun' }, text: 'Yes, call me.' })
    expect(reasonOf('seun')).toBe('direct')
    here!.show('normal')
    sendWaiting()
    await deliver(refused.id)
    await settle(2)
    expect([reasonOf('p1'), reasonOf('seun')]).toEqual(['answered', 'answered'])
  })

  test('a question that has not arrived is nobody\'s to answer', async () => {
    const asks = () => standingIn(state, 'harbour-museum').filter(({ status }) => status === 'open').map(({ text }) => text)
    here!.show('refuse')
    requestDecision({ place: { conversation: 'harbour-museum' }, decision: { title: 'Order shims', values: [], of: 'tobias', until: on(19, '12:00') } })
    await settle(2)
    expect(asks()).toEqual(['Order the pane for showcase 7, express'])
    here!.show('normal')
    await deliver(Object.values(state.messages).at(-1)!.id)
    expect(asks()).toEqual(['Order the pane for showcase 7, express', 'Order shims'])
  })

  test('a reply that is put aside comes back in its thread', () => {
    snoozeItem({ message: 'r5' })
    expect(putAside(state, now()).find(({ id }) => id === 'r5')).toMatchObject({ place: pane, message: { id: 'r5' } })
    snoozeItem({ message: 'm9' })
    expect(putAside(state, now()).find(({ id }) => id === 'm9')!.place).toEqual({ conversation: 'harbour-museum' })
  })

  test('what a thread led to says what its message says, and goes with it', async () => {
    const sent = sendMessage({ place: plan, text: 'Labels at 1,050 mm. I tell the printer.' })
    await sent.sending
    setOutcome({ thread: 'p1', message: sent.id })
    editMessage({ id: sent.id, text: 'Labels at 1,150 mm. I tell the printer.' })
    expect(state.threads['p1']!.outcome!.text).toBe('Labels at 1,150 mm')
    const undo = deleteMessage({ id: sent.id })
    expect(state.threads['p1']!.outcome).toBeUndefined()
    undo()
    expect(state.threads['p1']!.outcome!.text).toBe('Labels at 1,150 mm')
  })

  test('what was approved stays where it stands: deleting the question would give the money back', async () => {
    requestDecision({ place: { conversation: 'harbour-museum' }, decision: { title: 'Order shims', values: [], amount: 10_000, project: 'harbour-museum', of: 'seun', until: on(19, '12:00') } })
    await settle(2)
    const { id } = Object.values(state.messages).at(-1)!
    here!.pass(6)
    expect(contingencyLeft(state, 'harbour-museum')).toBe(248_463)
    expect(await reason(() => deleteMessage({ id }))).toBe('settled')
    expect(contingencyLeft(state, 'harbour-museum')).toBe(248_463)
  })

  test('a refused question that is asked again leaves what one writes by now alone', async () => {
    const place = { conversation: 'harbour-museum' }
    saveDraft({ place, text: 'Something else', files: ['f9'] })
    requestDecision({ place, decision: { title: 'Order shims', values: [], of: 'seun', until: on(19, '12:00') }, again: true })
    expect({ ...state.drafts['harbour-museum'] }).toEqual({ id: 'harbour-museum', text: 'Something else', files: ['f9'] })
  })

  test('taking back a new name leaves what the thread led to since', async () => {
    const undo = renameThread({ thread: 'm7', title: 'Broken pane' })
    await decideRequest({ id: 'r8', status: 'approved' })
    here!.pass(8)
    undo()
    expect(state.threads['m7']).toMatchObject({ outcome: { text: 'Express pane ordered, arrives Wed 14:00' } })
    expect(threadTitle(state, 'm7')).toBe('Showcase 7: side panel cracked in transit')
  })
})

describe('what goes out later', () => {
  test('goes into the channel, too, when it was meant to, and leaves what is being written alone', async () => {
    scheduleMessage({ place: pane, text: 'Ordered?', alsoInChannel: true, at: on(19, '09:00') })
    saveDraft({ place: pane, text: 'One more thing', files: ['f9'] })
    here!.pass(8 * 60)
    sendDue()
    await settle(2)
    expect(messagesAt(state, pane).at(-1)).toMatchObject({ text: 'Ordered?', alsoInChannel: true })
    expect({ ...state.drafts['m7'] }).toEqual({ id: 'm7', text: 'One more thing', files: ['f9'] })
  })

  test('comes back into the field where it can no longer go', () => {
    const place = { conversation: 'kelder-library' }
    scheduleMessage({ place, text: 'Good morning', at: on(19, '09:00') })
    archiveChannel({ id: 'kelder-library' })
    here!.pass(8 * 60)
    sendDue()
    expect([state.scheduled, state.drafts['kelder-library']?.text]).toEqual([{}, 'Good morning'])
  })

  test('what waits for the line and is deleted stays here; brought back, it goes', async () => {
    here!.show('offline')
    const { id } = sendMessage({ place: { conversation: 'seun' }, text: 'Yes, Thursday is fine.' })
    const undo = deleteMessage({ id })
    here!.show('normal')
    sendWaiting()
    await settle(2)
    here!.pass(8)
    expect([state.messages[id]!.state, messagesAt(state, { conversation: 'seun' }).at(-1)!.id]).toEqual(['waiting', id])
    undo()
    await settle(2)
    here!.pass(8)
    expect(messagesAt(state, { conversation: 'seun' }).at(-1)!.text).toBe('Good. Thursday 16:00 then, I tell them.')
  })
})

describe('two things at once', () => {
  const questions = () => messagesAt(state, pane).filter(({ decision }) => decision !== undefined)

  test('a refusal that arrives after ten ends the question once: one new order, not two', async () => {
    here!.pass(67 * 60 + 58)
    here!.show('refuse')
    const pressed = reason(() => decideRequest({ id: 'r8', status: 'approved' }))
    here!.pass(3)
    expireDue()
    expect(await pressed).toBe('expired')
    here!.show('normal')
    here!.pass(20)
    expect(questions().map(({ decision }) => decision!.status)).toEqual(['expired', 'open'])
  })

  test('money that was spent meanwhile is said before the yes counts, and what was left then stays on the card', async () => {
    const pressed = reason(() => decideRequest({ id: 'r8', status: 'approved' }))
    state.messages['x-shims'] = { id: 'x-shims', in: 'harbour-museum', from: 'seun', at: now(), text: '', decision: { title: 'Order shims', values: [], amount: 100_000, project: 'harbour-museum', of: 'hanne', until: on(19, '12:00'), status: 'approved', decidedAt: now() } }
    expect(await pressed).toBe('spent')
    expect(state.messages['r8']!.decision!.status).toBe('open')
    await decideRequest({ id: 'r8', status: 'approved' })
    const left = (): number | undefined => leftAfter(state, state.messages['r8']!.decision!)
    expect(left()).toBe(-25_537)
    state.messages['x-tape'] = { ...state.messages['x-shims'], id: 'x-tape' }
    expect(left()).toBe(-25_537)
  })

  test('an answer that is taken back asks again, also where one was done with it or had put it off', async () => {
    await decideRequest({ id: 'r8', status: 'approved' })
    finishItem({ id: 'm7' })
    await withdrawDecision({ id: 'r8' })
    expect(waiting(state, now())[0]).toMatchObject({ id: 'm7', reason: { kind: 'decide' } })
    expect(state.items['m7']!.since).toBeUndefined()
  })

  test('Undo of an outcome leaves what Petra has confirmed since, and an order that was made stays in sight whatever is the outcome', async () => {
    const undo = setOutcome({ thread: 'm7', message: 'r7' })
    await decideRequest({ id: 'r8', status: 'approved' })
    here!.pass(8)
    undo()
    expect(state.threads['m7']!.outcome).toMatchObject({ text: 'Express pane ordered, arrives Wed 14:00', decision: 'r8' })
    const settled = (): string[] => standingIn(state, 'harbour-museum').filter(({ thread }) => thread === 'm7').map(({ status, text }) => `${status}: ${text}`)
    expect(settled()).toEqual(['told: Express pane ordered, arrives Wed 14:00'])
    setOutcome({ thread: 'm7', message: 'r7' })
    expect(settled()).toEqual(['told: I can be on site on Wednesday from 15:00 with the lifter', 'approved: Order the pane for showcase 7, express'])
  })

  test('an offer nobody answered needs nobody any more, and Petra says that nothing is ordered', async () => {
    await decideRequest({ id: 'r8', status: 'declined' })
    here!.pass(8)
    here!.pass(6 * 60 * 60 + 8 * 60)
    expireDue()
    here!.pass(6)
    expect(messagesAt(state, pane).at(-1)!.text).toBe('It is past 15:00 and nothing is ordered. Write here when you have decided, then I ask Brenholm again.')
    expect(waiting(state, now()).find(({ id }) => id === 'm7')!.reason).toEqual({ kind: 'expired', at: on(19, '15:00') })
    expect(waitingCount(state, now())).toBe(3)
    expect(await reason(() => finishItem({ id: 'm7' }))).toBe('done')
  })
})

describe('what is read, and what is put aside', () => {
  test('sending reads nothing: what came in meanwhile, or could not be loaded, is still new', async () => {
    const before = newsOf(state, 'harbour-museum')
    await sendMessage({ place: { conversation: 'harbour-museum' }, text: 'Good morning' }).sending
    scheduleMessage({ place: { conversation: 'harbour-museum' }, text: 'Later', at: on(19, '09:00') })
    here!.pass(8 * 60)
    sendDue()
    expect(newsOf(state, 'harbour-museum')).toEqual(before)
  })

  test('unread from the first message of a thread means all its replies', () => {
    readPlace(pane)
    markUnread({ place: pane, message: 'm7' })
    expect(waiting(state, now()).find(({ id }) => id === 'm7')!.unread).toBe(8)
  })

  test('Later on the question itself puts the conversation aside, before its time', async () => {
    expect(await reason(() => snoozeItem({ message: 'r8' }))).toBe('late')
    snoozeItem({ message: 'r8', until: on(19, '09:45') })
    expect(state.items['r8']).toBeUndefined()
    expect(state.items['m7']).toMatchObject({ state: 'later', until: on(19, '09:45') })
    expect(waitingCount(state, now())).toBe(3)
  })
})

describe('a talk', () => {
  const begin = (conversation = 'seun'): void => { startHuddle({ conversation }); here!.pass(3) }

  test('goes on when the next one cannot begin', () => {
    begin()
    here!.show('offline')
    expect(() => startHuddle({ conversation: 'workshop', instead: true })).toThrow('offline')
    expect(Object.keys(state.huddles)).toEqual(['seun'])
    here!.show('normal')
    startHuddle({ conversation: 'workshop', instead: true })
    expect(Object.keys(state.huddles)).toEqual(['workshop'])
    expect(messagesAt(state, { conversation: 'seun' }).at(-1)!.call).toBeDefined()
  })

  test('that is left without a line reaches the others when it is back', async () => {
    begin()
    saveHuddleNotes({ conversation: 'seun', text: 'Press tour Thursday 16:00' })
    here!.show('offline')
    leaveHuddle()
    const note = () => messagesAt(state, { conversation: 'seun' }).at(-1)!
    expect([note().state, note().call!.notes]).toEqual(['waiting', 'Press tour Thursday 16:00'])
    here!.show('normal')
    sendWaiting()
    await settle(2)
    here!.pass(8)
    expect([note().state, note().reactions]).toEqual([undefined, undefined])
  })

  test('leaves its files in the conversation, and Seun shows the plan that counts', () => {
    state.files['x-rev-e'] = { ...state.files['f1']!, id: 'x-rev-e', name: 'HM-204_floor-plan_rev-E.pdf', replaces: 'f1' }
    state.messages['x-rev-e'] = { id: 'x-rev-e', in: 'drawings', from: 'seun', at: now(), text: '', files: ['x-rev-e'] }
    begin()
    here!.pass(15)
    expect(state.huddles['seun']!.file).toBe('x-rev-e')
    leaveHuddle()
    expect(filesIn(state, 'seun').map(({ file }) => file.id)).toEqual(['x-rev-e', 'f7'])
  })

  test('that showed a private file in a channel has let it out', () => {
    const quote = Object.values(state.files).find(({ id }) => heldBack(state, id) !== undefined)!.id
    startHuddle({ conversation: 'harbour-museum' })
    inviteToHuddle({ person: 'petra' })
    here!.pass(3)
    shareInHuddle({ file: quote })
    leaveHuddle()
    expect(heldBack(state, quote)).toBeUndefined()
  })
})

describe('the colleagues', () => {
  const last = (place: { conversation: string; thread?: string }): { from: string; text: string } => messagesAt(state, place).at(-1)!

  test('Petra orders after the approval, and the outcome says so', async () => {
    await decideRequest({ id: 'r8', status: 'approved' })
    expect(contingencyLeft(state, 'harbour-museum')).toBe(74_463)
    expect(state.threads['m7']!.outcome).toMatchObject({ status: 'approved', by: 'ines' })
    here!.pass(4)
    expect(state.typing['m7']).toEqual(['petra'])
    expect(canWithdraw(state, state.messages['r8']!)).toBe(true)
    here!.pass(3)
    expect(state.typing['m7']).toBeUndefined()
    expect(last(pane)).toMatchObject({ from: 'petra', text: 'Ordered. Confirmation 20871, tomorrow 14:00 at ramp 2.' })
    expect(state.threads['m7']!.outcome).toMatchObject({ text: 'Express pane ordered, arrives Wed 14:00', by: 'petra', message: messagesAt(state, pane).at(-1)!.id })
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

  test('an offer that has changed cannot be approved any more: Petra takes it back and asks for the new sum', async () => {
    here!.show('refuse')
    expect(await reason(() => decideRequest({ id: 'r8', status: 'approved' }))).toBe('offerChanged')
    expect([state.messages['r8']!.decision!.status, contingencyLeft(state, 'harbour-museum')]).toEqual(['withdrawn', 258_463])
    here!.show('normal')
    here!.pass(6)
    const { id, decision } = messagesAt(state, pane).at(-1)!
    expect(decision).toMatchObject({ status: 'open', amount: 191_000, until: on(19, '10:00') })
    await decideRequest({ id, status: 'approved' })
    here!.pass(8)
    expect(last(pane).text).toStartWith('Ordered.')
    expect(contingencyLeft(state, 'harbour-museum')).toBe(67_463)
  })

  test('at ten the slot is gone: nobody can say yes to it after that, not even with a press from before', async () => {
    here!.pass(67 * 60 + 58)
    expireDue()
    expect(state.messages['r8']!.decision!.status).toBe('open')
    const pressed = reason(() => decideRequest({ id: 'r8', status: 'approved' }))
    here!.pass(3)
    expect(await pressed).toBe('expired')
    expect(state.messages['r8']!.decision!.status).toBe('expired')
    here!.pass(6)
    expect(last(pane).text).toStartWith('It is past 10:00, Brenholm has given the slot away.')
    // What is left waits for an answer as the first one did.
    expect(messagesAt(state, pane).at(-1)!.decision).toMatchObject({ status: 'open', amount: 133_500, title: 'Order the pane for showcase 7, standard' })
    expect(contingencyLeft(state, 'harbour-museum')).toBe(258_463)
    expect(waiting(state, now())[0]).toMatchObject({ id: 'm7', reason: { kind: 'decide', amount: 133_500 } })
  })

  test('nor with an answer that is taken back after ten; nobody answers a question of yours after its time either', async () => {
    requestDecision({ place: { conversation: 'harbour-museum' }, decision: { title: 'Order shims', values: [], of: 'matteo', until: on(19, '09:00') } })
    await settle(2)
    here!.pass(67 * 60 + 58)
    expireDue()
    expect(Object.values(state.messages).find(({ decision }) => decision?.title === 'Order shims')!.decision!.status).toBe('expired')
    await decideRequest({ id: 'r8', status: 'approved' })
    here!.pass(3)
    await withdrawDecision({ id: 'r8' })
    expect(state.messages['r8']!.decision!.status).toBe('expired')
    expect(await reason(() => decideRequest({ id: 'r8', status: 'approved' }))).toBe('expired')
    expect(state.threads['m7']!.outcome).toBeUndefined()
  })

  test('Kofi reads the height however it is written', async () => {
    for (const text of ['1 050 mm', '1050mm please', '1.050 mm']) {
      const { sending } = sendMessage({ place: plan, text })
      await sending
      here!.pass(5)
      expect([text, last(plan)?.text]).toEqual([text, '1,050 it is. 7 to 14 are cut by 11:00.'])
      here!.end()
      here = stand()
    }
  })
  test('Kofi asks before he cuts where two heights stand, or another one than he asked about', async () => {
    for (const text of ['Not 1,150 mm, use 1,050 mm.', '105 mm']) {
      const { sending } = sendMessage({ place: plan, text })
      await sending
      here!.pass(5)
      expect([text, last(plan)?.text]).toEqual([text, 'Which one do I cut, 1,050 or 1,150?'])
      here!.end()
      here = stand()
    }
  })
  test('Kofi cuts at the height he is given', async () => {
    const { sending } = sendMessage({ place: plan, text: '1150 mm, please.' })
    await sending
    here!.pass(5)
    expect(last(plan)).toMatchObject({ from: 'kofi', text: '1,150 it is. 7 to 14 are cut by 11:00.' })
  })

  test.each([
    ['Thursday at 15:00 works.', 'They asked for 16:00. I ask them whether 15:00 works, too.'],
    ['Not at 16:00, 3 pm would be better for the press.', 'Which one do I tell them, 16:00 or 15:00?'],
    ['4 pm on Thursday is fine.', 'Good. Thursday 16:00 then, I tell them.'],
    ['Yes, I call you at 09:30.', 'Good, call me. I have the plan in my hand.'],
    ['15:00 works.', 'Is that for the call, or for the press on Thursday?'],
  ])('Seun, asked for Thursday 16:00, hears %p', async (text, answer) => {
    await sendMessage({ place: { conversation: 'seun' }, text }).sending
    here!.pass(6)
    expect(last({ conversation: 'seun' }).text).toBe(answer)
  })

  test('Seun still answers what he was asked to decide when a message follows it', async () => {
    requestDecision({ place: { conversation: 'seun' }, decision: { title: 'Order shims', values: [], of: 'seun', until: on(19, '12:00') } })
    await settle(2)
    await sendMessage({ place: { conversation: 'seun' }, text: 'Yes, call me.' }).sending
    here!.pass(8)
    expect(Object.values(state.messages).find(({ decision }) => decision?.title === 'Order shims')!.decision!.status).toBe('approved')
  })

  test('Seun answers once, then he nods', async () => {
    finishItem({ id: 'seun' })
    expect(waitingCount(state, now())).toBe(3)
    await sendMessage({ place: { conversation: 'seun' }, text: 'Yes, and Thursday is fine.' }).sending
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
    expect(Object.values(snapshot().messages).at(-1)!.call).toEqual({ seconds: 131, people: ['ines', 'seun'], notes: '', files: ['f1'] })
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

  test('to which nobody came leaves its notes in the field, not to the next talk', () => {
    startHuddle({ conversation: 'harbour-museum' })
    saveHuddleNotes({ conversation: 'harbour-museum', text: 'Ask for the lifter' })
    leaveHuddle()
    expect([state.notes['harbour-museum'], state.drafts['harbour-museum']?.text]).toEqual([undefined, 'Ask for the lifter'])
    startHuddle({ conversation: 'harbour-museum' })
    inviteToHuddle({ person: 'seun' })
    here!.pass(3)
    leaveHuddle()
    const { people, notes } = messagesAt(state, { conversation: 'harbour-museum' }).at(-1)!.call!
    expect([[...people], notes]).toEqual([['ines', 'seun'], ''])
  })

  test('all that was shown stays with the talk, in its order, and its notes can be put right', () => {
    startHuddle({ conversation: 'seun' })
    here!.pass(20)
    shareInHuddle({ file: 'f9' })
    shareInHuddle({ file: null })
    saveHuddleNotes({ conversation: 'seun', text: 'Tour Thursday 15:00' })
    leaveHuddle()
    const { id, call } = Object.values(state.messages).at(-1)!
    expect([...call!.files!]).toEqual(['f1', 'f9'])
    editMessage({ id, text: 'Tour Thursday 16:00' })
    expect([state.messages[id]!.call!.notes, state.messages[id]!.text]).toEqual(['Tour Thursday 16:00', ''])
  })

  test('nobody is called and nothing is shown while the line is cut', async () => {
    startHuddle({ conversation: 'petra' })
    here!.pass(3)
    here!.show('offline')
    holdHuddle({ lost: true })
    expect(await reason(() => inviteToHuddle({ person: 'seun' }))).toBe('offline')
    expect(await reason(() => shareInHuddle({ file: 'f1' }))).toBe('offline')
    expect([state.huddles['petra']!.invited, state.huddles['petra']!.file]).toEqual([undefined, undefined])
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
    // A yes is one for the five minutes; the museum hears only what was said about the tour.
    expect(await say('No problem, go ahead.')).toBe('Good, call me. I have the plan in my hand.')
    expect(await say('Yes, Thursday works.')).toBe('Good. Thursday 16:00 then, I tell them.')
    expect(await say('Sorry, no, not on Thursday.')).toBe('Understood. I ask them for another time.')
    here!.end()
    here = stand()
    expect(await say('No, sorry.')).toBe('All right. And Thursday, 16:00 for the press: is that possible?')
    expect(await say('Yes.')).toBe('Good. Thursday 16:00 then, I tell them.')
  })

  test('thanks for the photo is no answer to the tour, and whoever corrects themselves is answered once', async () => {
    const place = { conversation: 'seun' }
    const thanks = sendMessage({ place, text: 'Good photo, thank you.' })
    await thanks.sending
    here!.pass(6)
    expect(last(place).from).toBe('ines')
    expect(state.messages[thanks.id]!.reactions).toEqual([{ mark: 'agree', by: ['seun'] }])
    await sendMessage({ place, text: 'Thursday is fine.' }).sending
    here!.pass(2)
    await sendMessage({ place, text: 'Sorry, no, I am in Porto on Thursday.' }).sending
    here!.pass(10)
    expect(messagesAt(state, place).filter(({ id, from }) => from === 'seun' && id.startsWith('x')).map(({ text }) => text)).toEqual(['Understood. I ask them for another time.'])
    expect(state.typing['seun']).toBeUndefined()
  })

  test('nobody picks up while the line is cut', () => {
    startHuddle({ conversation: 'seun' })
    here!.show('offline')
    holdHuddle({ lost: true })
    here!.pass(30)
    expect([state.huddles['seun']!.state, state.huddles['seun']!.people.length]).toEqual(['calling', 1])
    here!.show('normal')
    holdHuddle({ lost: false })
    here!.pass(2)
    expect([state.huddles['seun']!.state, state.huddles['seun']!.people.length]).toEqual(['running', 2])
    expect(state.huddles['seun']!.lostAt).toBeUndefined()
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
    expect(leftAfter(state, state.messages['r8']!.decision!)).toBe(258_463) // What is not ordered costs nothing.
    here!.pass(7)
    const { id, decision } = messagesAt(state, pane).at(-1)!
    expect(decision).toMatchObject({ status: 'open', amount: 133_500 })
    await decideRequest({ id, status: 'declined' })
    here!.pass(7)
    expect(last(pane).text).toBe('Understood. I ask two other glaziers and write here what they say.')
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
