// What each call does, elsewhere too; why one is refused; and that taking everything back leads to
// the very rows of the start.
import { describe, expect, test } from 'bun:test'
import { sheetsOf } from '../../papers'
import { openArchive, type OpenArchive } from '../../testing'

const rows = (archive: OpenArchive) => structuredClone(archive.engine.store.tables)
const waiting = (archive: OpenArchive): string[] => archive.read('desk').items.map(({ document }) => document.id)
const count = (archive: OpenArchive, folder: string) => archive.read('folders').find(({ id }) => id === folder)!.count
const byTitle = (archive: OpenArchive, title: string) => archive.engine.store.tables.documents.find((document) => document.title === title)!.id
const filing = { type: 'inspection', folder: 'nordhafen', partner: 'eckwardt', date: '2027-01-08', fields: { nextInspection: '2029-01-08' } }

describe('deciding', () => {
  test('approving gives the invoice to Marta and leaves eight; the last approval ends the route', async () => {
    const archive = openArchive()
    expect((await archive.send('approveDocument', 'DOC-1187', {})).refused).toBeUndefined()
    expect(waiting(archive)).toHaveLength(8)
    expect(archive.document('DOC-1187')).toMatchObject({ state: 'inApproval', waitingFor: 'Marta Wieczorek' })
    await archive.send('approveDocument', 'DOC-1186', {})
    expect(archive.document('DOC-1186')).toMatchObject({ state: 'approved', waitingFor: null })
  })
  test('of two in one step the other has agreed already, so the lease goes on to Marta', async () => {
    const archive = openArchive()
    await archive.send('approveDocument', 'DOC-0412', {})
    expect(archive.document('DOC-0412').waitingFor).toBe('Marta Wieczorek')
  })
  test('sending back needs a reason and gives it to whoever asked', async () => {
    const archive = openArchive()
    expect((await archive.send('sendBackDocument', 'DOC-1187', { reason: ' ' })).refused).toMatchObject({ reason: 'must not be empty' })
    await archive.send('sendBackDocument', 'DOC-1187', { reason: 'Offer A-26-341 says 19 h.' })
    expect(archive.document('DOC-1187')).toMatchObject({ state: 'sentBack', waitingFor: 'Jonas Behrends' })
    expect(archive.read('document', { id: 'DOC-1187' }).history[0]).toMatchObject({ what: 'sentBack', said: 'Offer A-26-341 says 19 h.' })
  })
  test('handing over takes it from the desk; nobody decides what is not theirs, or twice', async () => {
    const archive = openArchive()
    await archive.send('handOverStep', 'DOC-1186', { to: 'marta', reason: 'I am away from Thursday' })
    expect(waiting(archive)).not.toContain('DOC-1186')
    expect((await archive.send('approveDocument', 'DOC-1186', {})).refused).toMatchObject({ reason: 'notYours', person: 'Marta Wieczorek' })
    expect((await archive.send('approveDocument', byTitle(archive, 'Service January 2027'), {})).refused).toMatchObject({ reason: 'decided' })
    await archive.send('withdrawApproval', 'DOC-0988')
    expect((await archive.send('approveDocument', 'DOC-0988', {})).refused).toMatchObject({ reason: 'withdrawn', person: 'Henrik Aldag' })
  })
  test('an answer to a version that has a newer one by now is none to that one', async () => {
    const archive = openArchive()
    const { id, version } = archive.engine.context.tables.routes.find(({ document, state }) => document === 'DOC-0412' && state === 'open')!
    archive.engine.context.update('routes', id, { version: version + 1 })
    for (const [name, body] of [['approveDocument', {}], ['sendBackDocument', { reason: 'No option.' }], ['handOverStep', { to: 'marta', reason: 'I am away' }]] as const) {
      expect((await archive.send(name, 'DOC-0412', { ...body, version })).refused).toMatchObject({ reason: 'newerVersion', version: String(version + 1) })
    }
    expect((await archive.send('approveDocument', 'DOC-0412', { version: version + 1 })).refused).toBeUndefined()
  })
  test('a colleague is reminded once a day, and Marta answers by herself', async () => {
    const archive = openArchive()
    const delwick = archive.engine.context.rows('routes').find(({ overdue }) => overdue)!.document
    expect(await archive.send('remindApprover', delwick)).toMatchObject({ person: 'Henrik Aldag' })
    expect((await archive.send('remindApprover', delwick)).refused).toMatchObject({ reason: 'reminded' })
    archive.wait(150_000)
    expect(archive.document(byTitle(archive, 'Insurance renewal 2027')).state).toBe('approved')
  })
})

describe('the post', () => {
  test('filing puts the inspection into Sites / Nordhafen, which then holds 41', async () => {
    const archive = openArchive()
    expect(await archive.send('fileDocument', 'DOC-1192', filing)).toMatchObject({ path: 'Sites\u00a0/ Nordhafen' })
    expect(count(archive, 'nordhafen')).toBe(41)
    // Filing confirms what the field says: nothing is unsure any more.
    expect(archive.document('DOC-1192').fields.every(({ unsure }) => unsure === undefined)).toBe(true)
    expect((await archive.send('fileDocument', 'DOC-1192', filing)).refused).toMatchObject({ reason: 'alreadyFiled', folder: 'Sites\u00a0/ Nordhafen' })
  })
  test('an invoice starts its route with accounting, and a saved search counts one more', async () => {
    const archive = openArchive()
    const large = () => archive.read('savedSearches').find(({ id }) => id === 'large-waiting')!.count
    const before = large()
    await archive.send('fileDocument', 'DOC-1189', { type: 'invoice', folder: 'invoices-2026', partner: 'cityworks', date: '2026-12-31', amount: 4_185_631, tags: ['Energy'] })
    expect(archive.document('DOC-1189')).toMatchObject({ state: 'inApproval', waitingFor: 'Jonas Behrends' })
    expect(archive.engine.context.rows('routes').find(({ document }) => document === 'DOC-1189')!.steps).toHaveLength(3)
    expect(large()).toBe(before + 1)
  })
  test('filed as something else, a paper keeps nothing that only the old type has; its supplier is the company that was chosen', async () => {
    const archive = openArchive()
    await archive.send('fileDocument', 'DOC-1189', { type: 'insurance', folder: 'contracts', partner: 'eckwardt', date: '2027-01-08', amount: null, fields: { premium: '120000', term: '' } })
    const { amount, fields } = archive.document('DOC-1189')
    expect(amount).toBeNull()
    expect(Object.fromEntries(fields.map(({ key, value }) => [key, value]))).toEqual({ supplier: 'eckwardt', premium: '120000' })
  })
  test('a contract whose end was taken out has none', async () => {
    const archive = openArchive()
    const contract = { type: 'contract', folder: 'contracts-customers', date: '2027-01-08' }
    archive.engine.context.update('documents', 'DOC-1190', { endsOn: '2027-12-31' })
    await archive.send('fileDocument', 'DOC-1190', { ...contract, fields: { term: '' } })
    expect(archive.document('DOC-1190').endsOn).toBeNull()
  })
  test('the first files of an empty archive are numbered from one', async () => {
    const archive = openArchive()
    archive.engine.show('empty')
    const add = async (name: string): Promise<unknown> => (await archive.engine.fetch(`/api/v1/uploads/uploadDocument?folder=letters&name=${name}`, { method: 'POST', headers: { 'content-type': 'application/pdf' }, body: new File(['x'], name, { type: 'application/pdf' }) })).json()
    expect([await add('one.pdf'), await add('two.pdf')]).toMatchObject([{ id: 'DOC-0001' }, { id: 'DOC-0002' }])
  })
  test('the closed folder takes nothing', async () => expect((await openArchive().send('fileDocument', 'DOC-1192', { ...filing, folder: 'management' })).refused).toMatchObject({ reason: 'locked', folder: 'Management' }))
})

describe('order in the library', () => {
  test('moving changes both counts; a name is used once in a folder', async () => {
    const archive = openArchive()
    const [first, second] = archive.engine.store.tables.documents.filter(({ folder }) => folder === 'offers').map(({ id }) => id)
    await archive.send('moveDocuments', undefined, { documents: [first, second], folder: 'contracts-suppliers' })
    expect([count(archive, 'offers'), count(archive, 'contracts-suppliers'), count(archive, 'contracts')]).toEqual([1, 8, 19])
    expect(await archive.send('createFolder', undefined, { name: 'Tenders 2027', parent: 'contracts' })).toMatchObject({ id: 'tenders-2027' })
    expect((await archive.send('createFolder', undefined, { name: 'offers', parent: 'contracts' })).refused).toMatchObject({ reason: 'folderTaken' })
    expect((await archive.send('renameFolder', 'tenders-2027', { name: 'Leases' })).refused).toMatchObject({ reason: 'folderTaken' })
  })
  test('a folder may be called as the entries beside the folders are, and is still a folder', async () => {
    const archive = openArchive()
    for (const name of ['Trash', 'All']) expect(['trash', 'all']).not.toContain((await archive.send('createFolder', undefined, { name }))['id'])
  })
  test('only an empty folder can be deleted, and Undo brings it back', async () => {
    const archive = openArchive()
    expect((await archive.send('deleteFolder', 'offers')).refused).toMatchObject({ reason: 'folderNotEmpty' })
    const { id } = await archive.send('createFolder', undefined, { parent: 'letters', name: 'Authorities' }) as unknown as { id: string }
    const answer = await archive.send('deleteFolder', id)
    expect(archive.engine.context.rows('folders').some((folder) => folder.id === id)).toBe(false)
    await archive.undo(answer)
    expect(archive.engine.context.rows('folders').some((folder) => folder.id === id)).toBe(true)
  })
  test('a folder says what is in it, so that its list has the columns for that', () => {
    const folders = openArchive().read('folders')
    const has = (id: string) => folders.find((folder) => folder.id === id)!.has
    expect(has('leases')).toEqual({ types: ['lease'], senders: 3, states: true })
    expect(has('contracts').types.sort()).toEqual(['contract', 'lease', 'offer'])
    expect(folders.find(({ id }) => id === 'management')).toMatchObject({ locked: true, count: null, keeper: { name: 'Marta Wieczorek', askedAt: null } })
  })
  test('what has to be kept does not go to the trash, and says until when', async () => {
    const archive = openArchive()
    const reason = async (title: string) => (await archive.send('trashDocuments', undefined, { documents: [byTitle(archive, title)] })).refused
    expect(await reason('Service December 2026')).toMatchObject({ reason: 'kept', until: '2034-12-31' })
    expect(await reason('Water damage Ostertor, first report, June 2020')).toMatchObject({ reason: 'held' })
    expect(await reason('Frame contract forklifts')).toMatchObject({ reason: 'contractRuns' })
    expect(await reason('Invoice RE-27-0118')).toMatchObject({ reason: 'underApproval' })
    expect(await reason('Battery acid, sulphuric acid 37%')).toBeUndefined()
    // The scan that came twice.
    await archive.send('trashDocuments', undefined, { documents: ['DOC-1193'] })
    expect(waiting(archive)).toHaveLength(8)
  })
})

describe('versions', () => {
  test('nothing is changed while it is decided; a copy of an old version goes on top', async () => {
    const archive = openArchive()
    expect((await archive.send('updateDocument', 'DOC-0412', { tags: [] })).refused).toMatchObject({ reason: 'underApproval' })
    const power = byTitle(archive, 'Power failure')
    expect(await archive.send('restoreVersion', power, { number: 1 })).toMatchObject({ number: 3 })
    expect(archive.document(power).version).toBe(3)
    const { versions, history } = archive.read('document', { id: power })
    expect(versions.map(({ number, copyOf }) => [number, copyOf])).toEqual([[3, 1], [2, undefined], [1, undefined]])
    expect(history[0]).toMatchObject({ what: 'version', version: 3, copyOf: 1 })
  })
  test('with an older version on top the archive says what that one says, and it ends on its day once it is agreed', async () => {
    const archive = openArchive()
    await archive.send('withdrawApproval', 'DOC-0412')
    const undo = await archive.send('restoreVersion', 'DOC-0412', { number: 3 })
    const facts = (): Record<string, string> => Object.fromEntries(archive.document('DOC-0412').fields.map(({ key, value }) => [key, value]))
    expect(facts()).toMatchObject({ rent: '1840000', term: '2030-03-31', notice: 'twelve months' })
    expect(archive.document('DOC-0412')).toMatchObject({ inForce: 1, endsOn: '2027-03-31' })
    await archive.undo(undo)
    expect(facts()).toMatchObject({ rent: '1913600', term: '2032-03-31', notice: 'six months' })
    await archive.send('restoreVersion', 'DOC-0412', { number: 3 })
    await archive.send('askForApproval', 'DOC-0412', { people: ['ines'], due: '2027-01-20' })
    await archive.send('approveDocument', 'DOC-0412', {})
    expect(archive.document('DOC-0412')).toMatchObject({ state: 'approved', endsOn: '2030-03-31' })
  })
  test('what is corrected in a draft does not move the end of the version in force; approved it does', async () => {
    const archive = openArchive()
    await archive.send('sendBackDocument', 'DOC-0412', { reason: 'One year more.' })
    await archive.send('updateDocument', 'DOC-0412', { fields: { term: '2033-03-31' } })
    expect(archive.document('DOC-0412')).toMatchObject({ inForce: 1, endsOn: '2027-03-31' })
    await archive.send('askForApproval', 'DOC-0412', { people: ['ines'], due: '2027-01-20' })
    await archive.send('approveDocument', 'DOC-0412', {})
    expect(archive.document('DOC-0412')).toMatchObject({ inForce: null, endsOn: '2033-03-31' })
  })
  test('the end of a file that nobody has read is not that of the version before it', async () => {
    const approved = async (write?: string): Promise<unknown> => {
      const archive = openArchive()
      const { context } = archive.engine
      await archive.send('withdrawApproval', 'DOC-0412')
      archive.wait(1000)
      context.insert('versions', { id: 'DOC-0412/5', document: 'DOC-0412', number: 5, by: 'marta', at: context.now(), size: 1, paper: null, note: '' })
      context.update('documents', 'DOC-0412', { version: 5 })
      if (write) await archive.send('updateDocument', 'DOC-0412', { fields: { term: write } })
      await archive.send('askForApproval', 'DOC-0412', { people: ['ines'], due: '2027-01-20' })
      await archive.send('approveDocument', 'DOC-0412', {})
      return archive.document('DOC-0412').endsOn
    }
    expect(await approved()).toBeNull()
    expect(await approved('2034-03-31')).toBe('2034-03-31')
  })
  test('a new one of a contract that is signed leaves the signed one in force until it is approved; with that its end is the new one', async () => {
    const archive = openArchive()
    expect(archive.document('DOC-0412')).toMatchObject({ inForce: 1, endsOn: '2027-03-31' })
    await archive.send('withdrawApproval', 'DOC-0412')
    await archive.send('askForApproval', 'DOC-0412', { people: ['ines'], due: '2027-01-20' })
    await archive.send('approveDocument', 'DOC-0412', {})
    expect(archive.document('DOC-0412')).toMatchObject({ state: 'approved', inForce: null, endsOn: '2032-03-31' })
    await archive.send('restoreVersion', 'DOC-0412', { number: 3 })
    expect(archive.document('DOC-0412')).toMatchObject({ version: 5, state: 'draft', inForce: 4 })
  })
  test('a corrected value stands in the history with the old one, and the archive reckons with the new one', async () => {
    const archive = openArchive()
    const contract = archive.engine.store.tables.documents.find(({ partner, folder }) => partner === 'ruhnau' && folder === 'contracts-customers')!
    const { id, endsOn } = contract
    await archive.send('updateDocument', id, { owner: 'marta', fields: { term: '2024-06-30' } })
    expect(archive.document(id)).toMatchObject({ ownerName: 'Marta Wieczorek', endsOn: '2024-06-30', keepUntil: '2030-12-31' })
    expect(archive.read('document', { id }).history.slice(0, 2).map(({ what, field, from, to }) => [what, field, from, to])).toEqual([['changed', 'owner', 'ines', 'marta'], ['changed', 'term', endsOn!, '2024-06-30']])
  })
  test('the history says each thing once, a hold with its reason', async () => {
    const archive = openArchive()
    expect(archive.read('document', { id: 'DOC-0222' }).history.map(({ what, by, said }) => [what, by, said])).toEqual([['held', 'Marta Wieczorek', 'Insurance claim water damage Ostertor 2020, still open'], ['arrived', '', undefined]])
    await archive.send('placeHold', undefined, { documents: ['DOC-0412'], reason: 'Dispute about the roof' })
    const { history } = archive.read('document', { id: 'DOC-0412' })
    expect(history.filter(({ what }) => what === 'held')).toMatchObject([{ by: 'Ines Kollmar', said: 'Dispute about the roof' }])
    expect(history.filter(({ what }) => what === 'version').map(({ version }) => version)).toEqual([4, 3, 2])
    expect(archive.read('document', { id: 'DOC-0629' }).history.map(({ what, version }) => [what, version])).toEqual([['version', 5], ['arrived', undefined]])
  })
  test('a note is settled by whoever settles it, not by whoever wrote it', async () => {
    const archive = openArchive()
    await archive.send('resolveNote', 'note-1')
    const [settled, , ...before] = archive.read('document', { id: 'DOC-0412' }).history.filter(({ what }) => what === 'resolvedNote' || what === 'noted')
    expect(settled).toMatchObject({ what: 'resolvedNote', by: 'Ines Kollmar' })
    expect(before.find(({ what }) => what === 'noted')).toMatchObject({ by: 'Marta Wieczorek' })
  })
  test('each version knows what it changed, each note its clause and its number', () => {
    const { versions, notes, history, task } = openArchive().read('document', { id: 'DOC-0412' })
    expect(versions.map(({ number, pages, changes }) => [number, pages, changes?.list.length])).toEqual([[4, 3, 5], [3, 3, 1], [2, 3, 2], [1, 3, undefined]])
    expect(notes.map(({ number, version, byName }) => [number, version, byName])).toEqual([[1, 3, 'Marta Wieczorek'], [2, 4, 'Henrik Aldag']])
    expect(history.filter(({ what }) => what === 'noted').map(({ note, version }) => [note?.place, note?.open, version])).toEqual([['4 Notice', true, 4], ['7 Roof', false, 3]])
    expect(task?.route?.askedByName).toBe('Marta Wieczorek')
  })
})

describe('the end of a document', () => {
  const due = (archive: OpenArchive) => archive.read('retention').groups.flatMap(({ documents }) => documents)
  test('53 are destroyed and leave a record of 53 lines; 624 stay filed', async () => {
    const archive = openArchive()
    const chosen = due(archive).filter(({ hold }) => hold === null).map(({ id }) => id)
    expect(chosen).toHaveLength(53)
    expect((await archive.send('destroyDocuments', undefined, { documents: due(archive).map(({ id }) => id) })).refused).toMatchObject({ reason: 'held' })
    await archive.send('destroyDocuments', undefined, { documents: chosen })
    archive.wait(1500)
    expect(archive.read('destruction').running!.done).toBeGreaterThan(8)
    archive.wait(6000)
    const { record } = archive.read('destruction').last!
    expect(archive.document(record!)).toMatchObject({ id: 'DOC-1194', title: 'Record of destruction 2027-01', folder: 'destruction' })
    expect(sheetsOf(archive.document(record!).paper!).flatMap((sheet) => (sheet.kind === 'destruction' ? sheet.rows : []))).toHaveLength(53)
    expect(archive.engine.store.tables.documents.filter(({ folder, trashedAt }) => folder !== null && trashedAt === null)).toHaveLength(624)
    expect([count(archive, 'invoices-2018'), count(archive, 'letters-2020'), count(archive, 'destruction')]).toEqual([0, 2, 2])
  })
  test('stopped half way, what is gone has its record, the rest stays and can go later', async () => {
    const archive = openArchive()
    const chosen = due(archive).filter(({ hold }) => hold === null).map(({ id }) => id)
    const job = await archive.send('destroyDocuments', undefined, { documents: chosen })
    archive.wait(1650)
    await archive.send('stopDestruction', job['id'] as string)
    archive.wait(7000)
    const { running, last } = archive.read('destruction')
    expect([running, last!.status, last!.done + last!.left]).toEqual([null, 'stopped', 53])
    expect(archive.read('retention').records.map(({ title, destroyed }) => [title, destroyed])).toEqual([['Record of destruction 2027-01', last!.done], ['Record of destruction 2026-01', 24]])
    expect(due(archive)).toHaveLength(55 - last!.done)
    await archive.send('destroyDocuments', undefined, { documents: archive.read('retention').decide.map(({ id }) => id) })
    archive.wait(7000)
    expect(due(archive)).toHaveLength(2)
    expect(archive.read('retention').records[0]).toMatchObject({ title: 'Record of destruction 2027-02', destroyed: last!.left })
  })
  test('put on hold or kept longer while it runs, a document stays, and is not counted as gone', async () => {
    const archive = openArchive()
    const chosen = archive.read('retention').decide.map(({ id }) => id)
    await archive.send('destroyDocuments', undefined, { documents: chosen })
    await archive.send('placeHold', undefined, { documents: [chosen.at(-1)!], reason: 'Audit' })
    await archive.send('extendRetention', undefined, { documents: [chosen.at(-2)!], until: '2028-12-31', reason: 'Audit' })
    archive.wait(7000)
    expect(archive.read('retention').onHold.map(({ id }) => id)).toContain(chosen.at(-1)!)
    expect(archive.document(chosen.at(-2)!)).toMatchObject({ keepUntil: '2028-12-31' })
    expect(archive.read('retention').records[0]!.destroyed).toBe(51)
    expect(archive.read('destruction').last).toMatchObject({ status: 'completed', done: 53, gone: 51, left: 0, stayed: [chosen.at(-2)!, chosen.at(-1)!] })
  })
  test('what somebody decides about is not due, and cannot be destroyed', async () => {
    const archive = openArchive()
    const [first] = archive.read('retention').decide
    await archive.send('askForApproval', first!.id, { people: ['marta'], due: '2027-01-20' })
    expect(archive.read('retention').decide).toHaveLength(52)
    expect((await archive.send('destroyDocuments', undefined, { documents: [first!.id] })).refused).toMatchObject({ reason: 'notDue' })
    await archive.send('withdrawApproval', first!.id)
    expect(archive.read('retention').decide).toHaveLength(53)
  })
  test('the record names what still has to be shredded, and claims nothing about it', async () => {
    const archive = openArchive()
    const [accounts, letter] = archive.read('retention').decide
    const facts = (): Record<string, string> => { const [sheet] = sheetsOf(archive.document(archive.read('destruction').last!.record!).paper!); return Object.fromEntries((sheet!.kind === 'destruction' ? sheet!.facts : []).map(({ id, text }) => [id, text])) }
    await archive.send('destroyDocuments', undefined, { documents: [accounts!.id] })
    archive.wait(1000)
    expect(facts()).toMatchObject({ how: 'Files deleted from the archive and its backups.', paper: 'Still to be shredded: Annual accounts 2015 in binder A, tab 1.' })
    await archive.send('destroyDocuments', undefined, { documents: [letter!.id] })
    archive.wait(1000)
    expect(facts()).not.toHaveProperty('paper')
    expect(facts()).toMatchObject({ rule: 'End of the retention period on 31 December 2026' })
    // One that had been on hold for years was due long before the others.
    const [one, two] = archive.read('retention').decide
    archive.engine.context.update('documents', one!.id, { date: '2015-03-02' })
    await archive.send('destroyDocuments', undefined, { documents: [one!.id, two!.id] })
    archive.wait(1000)
    expect(facts()).toMatchObject({ rule: 'End of the retention period, at the latest on 31 December 2026' })
  })
  test('one run at a time; a link ends with the last document that was shared in it', async () => {
    const archive = openArchive()
    const [first, second] = archive.read('retention').decide
    const { id, token } = await archive.send('createShareLink', undefined, { documents: [first!.id], forWhom: 'Auditor', ends: '2027-02-11' }) as { id: string; token: string }
    await archive.send('destroyDocuments', undefined, { documents: [first!.id] })
    expect((await archive.send('destroyDocuments', undefined, { documents: [second!.id] })).refused).toMatchObject({ reason: 'destroying' })
    archive.wait(1000)
    expect(archive.engine.context.shown('shares', id)).toMatchObject({ active: false, items: [] })
    expect((await archive.send('openShare', token, {})).refused).toMatchObject({ reason: 'shareEnded' })
  })
})

describe('sharing', () => {
  test('each document is shared in the version that was on the screen', async () => {
    const archive = openArchive()
    const link = { documents: ['DOC-0412'], forWhom: 'Kanzlei Osterkamp', ends: '2027-01-31' }
    const shared = async (body: object): Promise<unknown> => (await archive.send('createShareLink', undefined, { ...link, ...body }))['documents']
    expect(await shared({ versions: { 'DOC-0412': 1 } })).toEqual([{ id: 'DOC-0412', version: 1 }])
    expect(await shared({ documents: ['DOC-0412', 'DOC-0988'], versions: { 'DOC-0412': 3, 'DOC-0988': 6 }, title: 'Both' })).toEqual([{ id: 'DOC-0412', version: 3 }, { id: 'DOC-0988', version: 6 }])
    expect(await shared({})).toEqual([{ id: 'DOC-0412', version: 4 }])
    expect((await archive.send('createShareLink', undefined, { ...link, versions: { 'DOC-0412': 9 } })).refused).toBeDefined()
  })
  test('a link has an end, shows its visits and says when it is out of date', async () => {
    const archive = openArchive()
    expect((await archive.send('createShareLink', undefined, { documents: ['DOC-0412'], forWhom: 'Notary', ends: null })).refused).toMatchObject({ reason: 'noEnd' })
    const { id, token } = await archive.send('createShareLink', undefined, { documents: ['DOC-0412'], forWhom: 'Notary', ends: '2027-02-11', password: 'quay' }) as { id: string; token: string }
    expect(await archive.send('openShare', token, { password: 'key' })).toMatchObject({ open: false })
    expect(await archive.send('openShare', token, { password: 'quay' })).toMatchObject({ open: true })
    expect(archive.engine.context.shown('shares', id)).toMatchObject({ active: true, opened: 1, outdated: [] })
    expect(archive.engine.context.shown('shares', 'lease-v3')).toMatchObject({ active: false, outdated: [{ shared: 3, current: 4 }] })
    await archive.send('revokeShareLink', id)
    expect((await archive.send('openShare', token, { password: 'quay' })).refused).toMatchObject({ reason: 'shareEnded' })
  })
})

test('taking back a whole morning, in the opposite order, leads to the rows of the start', async () => {
  const archive = openArchive()
  const start = rows(archive)
  const offers = archive.engine.store.tables.documents.filter(({ folder }) => folder === 'offers').map(({ id }) => id)
  const power = byTitle(archive, 'Power failure')
  const letter = byTitle(archive, 'Water damage Ostertor, first report, June 2020')
  const steps: [name: string, id: string | undefined, body?: object][] = [
    ['sendBackDocument', 'DOC-1187', { reason: 'Offer A-26-341 says 19 h.' }], ['approveDocument', 'DOC-0412', {}], ['handOverStep', 'DOC-0988', { to: 'marta', reason: 'Away' }], ['approveDocument', 'DOC-1186', {}],
    ['fileDocument', 'DOC-1192', filing], ['fileDocument', 'DOC-1189', { type: 'invoice', folder: 'invoices-2026', partner: 'cityworks', date: '2026-12-31', amount: 4_185_631 }], ['trashDocuments', undefined, { documents: ['DOC-1193'] }],
    ['moveDocuments', undefined, { documents: offers, folder: 'contracts-suppliers' }], ['tagDocuments', undefined, { documents: offers, add: ['Audit 2026'], remove: ['Refrigeration'] }], ['createFolder', undefined, { name: 'Tenders', parent: 'contracts' }], ['renameFolder', 'offers', { name: 'Offers received' }],
    ['updateDocument', power, { tags: ['Energy'], paperCopy: 'binder 3' }], ['restoreVersion', power, { number: 1 }], ['askForApproval', power, { people: ['leyla', 'marta'], due: '2027-01-20', message: 'As before' }], ['withdrawApproval', power], ['addNote', 'DOC-0412', { version: 4, page: 1, block: '2.1', x: 0.9, y: 0.5, text: 'Four per cent' }], ['resolveNote', 'note-1'],
    ['placeHold', undefined, { documents: offers, reason: 'Tender 2027' }], ['releaseHold', undefined, { documents: [letter], reason: 'Claim closed' }], ['extendRetention', undefined, { documents: [letter], until: '2029-12-31', reason: 'Lawsuit' }], ['restoreDocuments', undefined, { documents: ['DOC-1193'] }],
    ['createShareLink', undefined, { documents: offers, forWhom: 'Notary', ends: '2027-02-11' }], ['extendShareLink', 'logs-ostertor', { ends: '2027-02-01' }], ['revokeShareLink', 'logs-ostertor'], ['shareCurrentVersion', 'lease-v3'], ['openShare', 'accounts-2025', { password: 'Fischmarkt-22' }], ['saveSearch', undefined, { name: 'Compressor 2', query: '"compressor 2"' }], ['updateSearch', 'letters-tessmer', { notify: true }], ['deleteSearch', 'inspections-due'],
    ['remindApprover', 'DOC-0988'], ['remindApprovers', undefined, { documents: ['DOC-0988', 'DOC-1177'] }], ['askForAccess', 'management'], ['markNotificationRead', 'notification-1'], ['markAllNotificationsRead', undefined], ['markNotificationUnread', 'notification-3'],
  ]
  const answers = []
  for (const [name, id, body] of steps) {
    const answer = await archive.send(name, id, body)
    expect([name, answer.refused]).toEqual([name, undefined])
    answers.push(answer)
  }
  expect(rows(archive)).not.toEqual(start)
  // The undo puts a row back at its old place, and a field back to its old value.
  for (const answer of answers.reverse()) await archive.undo(answer)
  expect(rows(archive)).toEqual(start)
})
