// Links as Ines makes and ends them, and the page behind a link as somebody outside sees it: nothing is
// told before the password is right, each visit counts, and the preview does not.
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { settle } from '../../../../../scripts/test/mount'
import { button, key, openView, press, said, submit, text, wide, write } from '../acting'

let narrow: () => void
/** No other tab: the page behind a link asks nobody and is there at once. */
const Channel = globalThis.BroadcastChannel
const alone = (is: boolean): void => { Object.assign(globalThis, { BroadcastChannel: is ? undefined : Channel }) }
beforeEach(() => { narrow = wide(); alone(true) })
afterEach(() => { narrow(); alone(false) })

const rows = (root: ParentNode): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('.ui-table__row')]
const names = (root: ParentNode): string[] => rows(root).map((each) => text(each.querySelector('.title')))
const record = (root: ParentNode): HTMLElement => root.querySelector('.ui-detail-beside:not(.ui-detail-beside-leave-active)')!
const dialog = (): HTMLElement => [...document.querySelectorAll<HTMLElement>('dialog[open]')].at(-1)!
const hartig = '/s/b3wfy9pdz6c5kn'

describe('the links', () => {
  test('the one that ends first stands on top, and it says how much can be seen', async () => {
    const { root, go } = await openView('/sharing')
    expect(names(root)).toEqual(['Brunnhuber Eiskrem, quality', 'Lohrmann & Sohn', 'Dr. Pauline Hartig, tax adviser', 'Prüfbüro Eckwardt'])
    // Under each what they see, and what keeps it from others where something does, and when it was opened where that has no column.
    expect(rows(root).map((each) => text(each.querySelector('.words')))).toEqual(['Brunnhuber Eiskrem, qualityTemperature logs Ostertor, DecemberOpened today, 08:12', 'Lohrmann & SohnOffer lighting hall 2, with planNobody has opened it yet', 'Dr. Pauline Hartig, tax adviserAnnual accounts 2025Password, to read onlyOpened 8 Jan, 09:30', 'Prüfbüro EckwardtInspection reports Nordhafen, 4 documentsOpened 17 Dec 2026'])
    // Four are seen at once: neither a field to look for one nor a line that counts them again.
    expect(root.querySelector('input[type="search"], .ui-pagination')).toBeNull()
    expect(text(root.querySelector('.ui-page-header'))).toContain('7 documents can be seen from outside, through 4 links.')
    // The one that ends tomorrow comes before a new one: one Button leads, and it stands beside that day.
    expect([...root.querySelectorAll<HTMLElement>('[data-variant="primary"]:not(dialog *)')].map(text)).toEqual(['Give more time'])
    expect(text(rows(root)[0])).toContain('Tomorrow')
    await go('/sharing?tab=ended')
    expect(names(root)).toEqual(['Kanzlei Osterkamp, lawyer of the landlord'])
    // The Button for a new one is the same on both.
    expect(button('New link', root).dataset['variant']).not.toBe('primary')
  })
  test('ended at once, and Undo gives the same address back', async () => {
    const { root, engine } = await openView('/sharing?item=logs-ostertor')
    const { token } = engine.context.shown('shares', 'logs-ostertor')
    expect(record(root).querySelector<HTMLInputElement>('[name="link"]')!.value).toEndWith(`/s/${token}`)
    await press(button('End now', record(root)))
    expect(said()).toContain('The link for Brunnhuber Eiskrem, quality has ended')
    expect(names(root)).toHaveLength(3)
    await press(button('Undo'))
    expect(names(root)[0]).toBe('Brunnhuber Eiskrem, quality')
    expect(engine.context.shown('shares', 'logs-ostertor')).toMatchObject({ active: true, token })
  })
  test('a newer version since: what changed is one press away, and so is showing it to them', async () => {
    const { root, engine, router, go } = await openView('/sharing')
    engine.context.update('shares', 'lease-v3', { ends: '2027-02-01' })
    await go('/sharing?item=lease-v3')
    expect(text(record(root))).toContain('They see version 3. The current one is 4.')
    await press(button('Share the current version', record(root)))
    expect(engine.context.shown('shares', 'lease-v3').items[0]!.version).toBe(4)
    await press(button('Undo'))
    await press(button('What changed', record(root)))
    expect(router.currentRoute.value.fullPath).toStartWith('/documents/DOC-0412/compare?from=3&to=4')
  })
  test('more time is never less: it counts from the day the link ends now, and a day before that is refused', async () => {
    const { root, engine } = await openView('/sharing?item=inspections-nordhafen')
    await press(button('Give more time', record(root)))
    await submit('dialog[open] form')
    expect(engine.context.shown('shares', 'inspections-nordhafen').ends).toBe('2027-03-28')
    const less = await engine.fetch('/api/v1/calls/extendShareLink?id=inspections-nordhafen', { method: 'POST', body: JSON.stringify({ ends: '2027-02-11' }) })
    expect(less.ok).toBe(false)
    expect(engine.context.shown('shares', 'inspections-nordhafen').ends).toBe('2027-03-28')
  })
  test('more time, from the keyboard', async () => {
    const { root, engine } = await openView('/sharing?item=logs-ostertor')
    await key('l')
    expect(text(dialog())).toContain('More time for Brunnhuber Eiskrem, quality')
    await submit('dialog[open] form')
    expect(said()).toContain('ends on 12 Feb 2027')
    expect(engine.context.shown('shares', 'logs-ostertor').ends).toBe('2027-02-12')
    expect(names(root).indexOf('Brunnhuber Eiskrem, quality')).toBe(2)
  })
  test('an ended one is shared again with what they saw and what was agreed, and ends with a new link', async () => {
    const { root, engine } = await openView('/sharing?tab=ended&item=lease-v3')
    engine.context.update('shares', 'lease-v3', { password: 'Palette-333', download: false })
    await key('Shift')
    await press(button('Share again', record(root)))
    expect(text(dialog())).toContain('Share Lease Ostertor cold hall')
    expect(dialog().querySelector<HTMLInputElement>('[name="forWhom"]')!.value).toBe('Kanzlei Osterkamp, lawyer of the landlord')
    // There is a newer version, still in approval: the one they know is chosen, the other is offered.
    expect([...dialog().querySelectorAll('.ui-radio-group label')].map(text)).toEqual(['As they saw it, version 3', 'The current one, version 4It is still in approval.'])
    await submit('dialog[open] form')
    const made = engine.context.rows('shares').at(-1)!
    expect(made).toMatchObject({ active: true, documents: [{ id: 'DOC-0412', version: 3 }], ends: '2027-02-11', password: 'Palette-333', download: false })
    expect(text(dialog())).toContain('The link is ready')
    expect(dialog().querySelector<HTMLInputElement>('[name="link"]')!.value).toEndWith(`/s/${made.token}`)
    expect(text(document.activeElement)).toBe('Copy the link')
    await press(button('Done', dialog()))
    expect(text(record(root))).toContain('Nobody has opened it yet')
  })
  test('a file without a page cannot be shared to read only, for it could only be saved', async () => {
    const { engine } = await openView('/sharing')
    const { id, version } = engine.context.get('documents', 'DOC-0412')
    engine.context.update('versions', `${id}/${version}`, { paper: null, file: { name: 'lease.docx', type: 'application/msword', url: 'blob:x' } })
    const share = (download: boolean): Promise<Response> => engine.fetch('/api/v1/calls/createShareLink', { method: 'POST', body: JSON.stringify({ documents: [id], forWhom: 'Osterkamp', ends: '2027-02-11', download }) })
    expect((await share(false)).ok).toBe(false)
    expect((await share(true)).ok).toBe(true)
    // Neither does one that was shared to read only become such a file by its newest version.
    engine.context.update('shares', 'lease-v3', { ends: '2027-02-01', download: false })
    expect((await engine.fetch('/api/v1/calls/shareCurrentVersion?id=lease-v3', { method: 'POST' })).ok).toBe(false)
    expect(engine.context.get('shares', 'lease-v3').documents).toMatchObject([{ version: 3 }])
  })
  test('nothing was ever shared: one sentence and one way, no empty table', async () => {
    const { root } = await openView('/sharing', { show: 'empty' })
    expect(root.querySelector('table, [role="tablist"], .ui-tabs')).toBeNull()
    expect(text(root)).toContain('Nobody outside can see our papers')
    expect([...root.querySelectorAll('main button')].filter((each) => text(each) === 'New link')).toHaveLength(1)
  })
})

test('a document is shared from its own page, as long as it is filed', async () => {
  const { root, engine, go } = await openView('/documents/DOC-0412')
  await press(button('Share', root))
  expect(text(dialog())).toContain('Share Lease Ostertor cold hall')
  await write('forWhom', 'Kanzlei Osterkamp', dialog())
  await submit('dialog[open] form')
  expect(engine.context.rows('shares').at(-1)).toMatchObject({ forWhom: 'Kanzlei Osterkamp', documents: [{ id: 'DOC-0412', version: 4 }] })
  await go(`/documents/${engine.context.tables.documents.find(({ state }) => state === 'incoming')!.id}`)
  expect(button('Share', root)).toBeUndefined()
})

test('several are called after the first of them until somebody types a name: one that was taken out does not name the others', async () => {
  const { root } = await openView('/library/leases')
  for (const box of [...root.querySelectorAll<HTMLInputElement>('tbody tr[data-key] input[type="checkbox"]')].slice(0, 3)) await press(box)
  await press(button('Share', root))
  const name = (): string => dialog().querySelector<HTMLInputElement>('[name="title"]')!.value
  const chosen = (): string[] => [...dialog().querySelectorAll('.ui-field-token__words')].map(text)
  const [first, second] = chosen()
  expect(name()).toBe(first!)
  await press(dialog().querySelector<HTMLElement>('.ui-field-token__remove'))
  expect(name()).toBe(second!)
  await write('title', 'For the lawyer', dialog())
  await press([...dialog().querySelectorAll<HTMLElement>('.ui-field-token__remove')].at(-1))
  expect(dialog().querySelector('[name="title"]')).toBeNull()
})

describe('the page behind a link', () => {
  test('says who shares something, and what it is only after the password', async () => {
    const { root, engine } = await openView(hartig)
    expect(text(root)).toContain('Ines Kollmar of Velbrink Cold Storage GmbH has shared something with you.')
    expect(root.textContent).not.toContain('Annual accounts')
    for (const attempt of ['a', 'b', 'c']) {
      await write('password', attempt, root)
      await submit('.door')
    }
    expect(text(root.querySelector('.door'))).toContain('That is not the password. Ask Ines Kollmar for it.')
    expect(engine.context.shown('shares', 'accounts-2025').opened).toBe(3)
    await write('password', 'Fischmarkt-22', root)
    await submit('.door')
    expect(text(root.querySelector('h1'))).toBe('Annual accounts 2025')
    expect(text(document.activeElement)).toBe('Annual accounts 2025')
    expect(button('Print or save', root)).toBeUndefined()
    expect(engine.context.shown('shares', 'accounts-2025').opened).toBe(4)
  })
  test('the preview shows the same page with the way back and is no visit', async () => {
    const { root, engine } = await openView(`${hartig}?preview=yes`)
    expect(text(root.querySelector('h1'))).toBe('Annual accounts 2025')
    expect(text(root)).toContain('Dr. Pauline Hartig, tax adviser sees this page after typing the password Fischmarkt-22.')
    expect(engine.context.shown('shares', 'accounts-2025').opened).toBe(3)
    await press(button('Back to Sharing', root))
    expect(names(root)).toHaveLength(4)
  })
  test('several documents: one lies open, the address knows which', async () => {
    const { root, router, engine } = await openView('/s/m8tgh4r2qxv7ep')
    // That it was opened is all there is to say: not by whom, and not what they read.
    expect(Object.keys(engine.context.shown('shares', 'inspections-nordhafen').visits.at(-1)!)).toEqual(['at'])
    await press([...root.querySelectorAll<HTMLElement>('nav button')].find((each) => text(each).includes('Pump separator S1')))
    expect(router.currentRoute.value.query['document']).toBeTruthy()
    expect(text(root.querySelector('nav [aria-current]'))).toContain('Pump separator S1')
  })
  test('who may keep a copy finds that above the pages; beside the name nothing takes its line on a phone', async () => {
    const { root } = await openView('/s/x7kq2mvn84hrtb')
    expect(root.querySelector('.ui-page-header')!.querySelector('button, a')).toBeNull()
    const save = button('Print or save', root.querySelector('.ui-pages')!)
    let printed = 0
    const { print } = window
    window.print = () => { printed += 1 }
    await press(save)
    window.print = print
    expect(printed).toBe(1)
  })
  test('read as text, on a phone, a figure of the log still stands under what it is', async () => {
    const { root } = await openView('/s/x7kq2mvn84hrtb')
    await press(button('Text', root))
    const table = root.querySelector('.ui-pages__text table')!
    expect([...table.querySelectorAll('th')].slice(0, 3).map(text)).toEqual(['Day', 'Hall 1, \u221222 \u00b0C', 'Hall 2, \u221226 \u00b0C'])
    expect([...table.querySelectorAll('thead tr:last-child th')].map(text)).toEqual(['lowest', 'highest', 'lowest', 'highest', 'lowest', 'highest'])
    expect(table.querySelectorAll('tbody tr')).toHaveLength(31)
    expect(text(root.querySelector('.ui-pages__text'))).toContain('All values inside the tolerance')
  })
  test('another version is shared while they have it open: they are told, press, and see it, and it is no other visit', async () => {
    const { root, engine } = await openView('/s/x7kq2mvn84hrtb')
    const { documents: [log] } = engine.context.get('shares', 'logs-ostertor')
    const before = engine.context.shown('shares', 'logs-ostertor').opened
    expect(text(root)).not.toContain('newer version')
    const old = engine.context.tables.versions.find(({ id }) => id === `${log!.id}/${log!.version}`)!
    engine.context.insert('versions', { ...old, id: `${log!.id}/${log!.version + 1}`, number: log!.version + 1 })
    engine.context.update('shares', 'logs-ostertor', { documents: [{ ...log!, version: log!.version + 1 }] })
    await key('Shift')
    expect(text(root)).toContain('Leyla Sandkamp shares a newer version of this now.')
    await press(button('Show it', root))
    expect(text(root)).not.toContain('newer version')
    expect(engine.context.shown('shares', 'logs-ostertor').opened).toBe(before)
  })
  test('what is not shared any more is gone from a page that lies open, without a press and without a visit', async () => {
    const { root, engine } = await openView('/s/m8tgh4r2qxv7ep')
    const { documents } = engine.context.get('shares', 'inspections-nordhafen')
    const before = engine.context.shown('shares', 'inspections-nordhafen').opened
    const listed = (): number => root.querySelectorAll('nav button').length
    expect(listed()).toBe(4)
    engine.context.update('shares', 'inspections-nordhafen', { documents: documents.slice(1) })
    await key('Shift')
    await settle(8)
    expect(listed()).toBe(3)
    expect(text(root)).toContain('Henrik Aldag no longer shares everything that was here.')
    expect(engine.context.shown('shares', 'inspections-nordhafen').opened).toBe(before)
  })
  test('ended while somebody has it, never been: both say what to do, neither what it was', async () => {
    const { root, go, engine } = await openView('/s/t2vd8bmx4rqh7g')
    expect(text(root)).toContain('This link ended on 11 Jan 2027')
    expect(text(root)).toContain('ask Ines Kollmar of Velbrink Cold Storage GmbH for a new one')
    expect(root.textContent).not.toContain('Lease')
    await go('/s/x7kq2mvn84hrtb')
    expect(text(root.querySelector('h1'))).toBe('Temperature logs Ostertor, December')
    engine.context.update('shares', 'logs-ostertor', { revokedAt: engine.context.now() })
    await key('Shift')
    expect(text(root.querySelector('h1'))).toBe('This link ended on 12 Jan 2027')
    await go('/s/nothing')
    expect(text(root)).toContain('There is nothing at this address')
  })
})

describe('a link that was made in another tab', () => {
  const moment = (): Promise<unknown> => new Promise((resolve) => setTimeout(resolve, 60))
  test('opens there, and the visit is told back', async () => {
    alone(false)
    const { engine } = await openView('/sharing')
    const share = { ...engine.context.get('shares', 'lighting-hall-2'), id: 'new', token: 'new-link', title: 'Plan for the electrician' }
    engine.context.insert('shares', share)
    const [other, heard] = [new Channel('aktenried'), [] as { share?: { title: string }; documents?: unknown[] }[]]
    other.onmessage = ({ data }) => void heard.push(data)
    other.postMessage({ ask: 'new-link' })
    await moment()
    expect(heard[0]).toMatchObject({ share: { title: 'Plan for the electrician' }, documents: [{ title: 'Offer lighting hall 2, with plan' }] })
    other.postMessage({ opened: 'new-link' })
    await moment()
    expect(engine.context.shown('shares', 'new')).toMatchObject({ opened: 1 })
    expect(engine.context.rows('notifications').at(-1)!.title).toBe('The link for Lohrmann & Sohn was opened')
    other.close()
  })
  test('ends there when it is ended here', async () => {
    alone(false)
    const { engine, root } = await openView('/sharing?item=logs-ostertor')
    const { token } = engine.context.get('shares', 'logs-ostertor')
    const [other, heard] = [new Channel('aktenried'), [] as { share?: { revokedAt: string | null } }[]]
    other.onmessage = ({ data }) => void heard.push(data)
    other.postMessage({ ask: token })
    await moment()
    expect(heard.at(-1)!.share!.revokedAt).toBeNull()
    await press(button('End now', record(root)))
    await moment()
    expect(heard.at(-1)!.share!.revokedAt).not.toBeNull()
    other.close()
  })
  test('is gone there when making it is undone here', async () => {
    alone(false)
    const { engine } = await openView('/sharing')
    engine.context.insert('shares', { ...engine.context.get('shares', 'lighting-hall-2'), id: 'new', token: 'new-link' })
    const [other, heard] = [new Channel('aktenried'), [] as { gone?: string }[]]
    other.onmessage = ({ data }) => void heard.push(data)
    other.postMessage({ ask: 'new-link' })
    await moment()
    engine.context.remove('shares', 'new')
    await key('Shift')
    await moment()
    expect(heard.at(-1)).toEqual({ gone: 'new-link' })
    other.close()
  })
  test('that lies open is unknown as soon as it is told so', async () => {
    alone(false)
    const { root } = await openView('/s/x7kq2mvn84hrtb')
    await new Promise((resolve) => setTimeout(resolve, 350))
    await settle(8)
    expect(text(root.querySelector('h1'))).toBe('Temperature logs Ostertor, December')
    const other = new Channel('aktenried')
    other.postMessage({ gone: 'x7kq2mvn84hrtb' })
    await moment()
    await settle(8)
    expect(text(root)).toContain('There is nothing at this address')
    other.close()
  })
  test('is asked for by the page behind it', async () => {
    alone(false)
    const other = new Channel('aktenried')
    other.onmessage = ({ data }: MessageEvent<{ ask?: string }>) => {
      if (data.ask !== 'new-link') return
      other.postMessage({ share: { id: 'new', token: 'new-link', title: 'Plan for the electrician', documents: [{ id: 'DOC-0412', version: 4 }], forWhom: 'Lohrmann', by: 'ines', at: '2027-01-12T08:00:00Z', ends: '2027-02-11', password: null, download: true, note: '', revokedAt: null, visits: [] }, documents: [], versions: [] })
    }
    const { root } = await openView('/s/new-link')
    await moment()
    await settle(8)
    expect(text(root.querySelector('h1'))).toBe('Plan for the electrician')
    other.close()
  })
  test('is unknown only after nobody has answered', async () => {
    alone(false)
    const { root } = await openView('/s/nothing')
    expect(text(root)).not.toContain('There is nothing at this address')
    await new Promise((resolve) => setTimeout(resolve, 350))
    await settle(4)
    expect(text(root)).toContain('There is nothing at this address')
  })
})
