import { describe, expect, test } from 'bun:test'
import { ApiError } from '@/api/runtime'
import { entriesOf, fail, replaceable, room, share, start, succeed, sum, type Upload, type UploadRow } from './uploads'

const upload = (patch: Partial<Upload>): Upload => ({
  key: 1, name: 'a.pdf', size: 10, type: 'application/pdf', state: 'sending', sent: undefined, total: undefined, before: new Set(), id: undefined, error: undefined,
  file: undefined, retryable: false, offline: false, replaces: undefined, idempotencyKey: 'k1', stop: undefined, ...patch,
})
const row = (patch: Partial<UploadRow>): UploadRow => ({ id: 'f1', name: 'a.pdf', size: 10, status: 'ready', ...patch })
const shown = (uploads: Upload[], rows: UploadRow[] | undefined) => entriesOf(uploads, rows).map((entry) => [entry.key, entry.status, entry.progress])
const why = (failure: unknown, field: string | undefined): string => field ?? (failure as Error).message

describe('entriesOf', () => {
  test('without a list every upload shows, with its share while it is sent', () => {
    expect(shown([upload({ sent: 4, total: 10 }), upload({ key: 2, state: 'done', id: 'f2' }), upload({ key: 3, state: 'waiting' })], undefined))
      .toEqual([['upload-1', 'sending', 0.4], ['upload-2', 'ready', undefined], ['upload-3', 'waiting', undefined]])
    expect(shown([upload({})], undefined)).toEqual([['upload-1', 'sending', undefined]])
  })

  test('the row pushed before the answer hides behind the upload; a row there before does not', () => {
    expect(shown([upload({ sent: 10, total: 10 })], [row({})])).toEqual([['upload-1', 'sending', 1]])
    expect(shown([upload({ before: new Set(['f1']) })], [row({})])).toEqual([['upload-1', 'sending', undefined], ['row-f1', 'ready', undefined]])
    expect(shown([upload({})], [row({ size: 11 })])).toEqual([['upload-1', 'sending', undefined], ['row-f1', 'ready', undefined]])
  })

  test('an answered upload gives way to the row of its id only, which keeps the upload\'s key', () => {
    expect(shown([upload({ state: 'done', id: 'f1' })], [row({ status: 'scanning' })])).toEqual([['upload-1', 'scanning', undefined]])
    expect(shown([upload({ state: 'done', id: 'f9' })], [row({})])).toEqual([['upload-1', 'ready', undefined], ['row-f1', 'ready', undefined]])
  })

  test('two uploads of one name and size: the answered one shows its row, the other hides only new rows', () => {
    expect(shown([upload({ key: 2 }), upload({ state: 'done', id: 'f1' })], [row({ id: 'f2' }), row({})])).toEqual([['upload-2', 'sending', undefined], ['upload-1', 'ready', undefined]])
  })

  test('the page\'s uploads keep their place, answered or not; other rows follow in the server\'s order', () => {
    const retried = upload({ key: 3, state: 'done', id: 'fA' })
    const failed = [upload({ key: 2, state: 'failed' }), upload({ key: 1, state: 'refused' })]
    expect(shown([retried, ...failed], [row({ id: 'fX' }), row({ id: 'fA', status: 'scanning' }), row({ id: 'fY' })]))
      .toEqual([['upload-3', 'scanning', undefined], ['upload-2', 'failed', undefined], ['upload-1', 'refused', undefined], ['row-fX', 'ready', undefined], ['row-fY', 'ready', undefined]])
  })

  test('two uploads the server answered with one id show one row, in the newer place', () => {
    expect(shown([upload({ key: 2, state: 'done', id: 'f1' }), upload({ key: 1, state: 'done', id: 'f1' })], [row({})])).toEqual([['upload-2', 'ready', undefined]])
  })

  test('a row of the server whose id looks like a key of this page is still one that was there before', () => {
    expect(entriesOf([upload({ key: 42, name: 'b.pdf' })], [row({ id: 'upload-42' })]).map(({ key, own }) => [key, own])).toEqual([['upload-42', 42], ['row-upload-42', undefined]])
  })

  test('a row without a status is ready, another status is passed on', () => {
    expect(shown([], [{ id: 'f1', name: 'a', size: 1 }, row({ id: 'f2', status: 'scanning' })])).toEqual([['row-f1', 'ready', undefined], ['row-f2', 'scanning', undefined]])
  })
})

test('share: of a known total, never above everything; none without one', () => {
  expect(share(upload({ sent: 1, total: 4 }))).toBe(0.25)
  expect(share(upload({ sent: 5, total: 4 }))).toBe(1)
  expect(share(upload({ sent: 5 }))).toBeUndefined()
  expect(share(upload({ sent: 0, total: 0 }))).toBeUndefined()
})

test('with maxFiles 1 a new pick replaces the one finished file, never one on its way or one of several', () => {
  expect(replaceable(entriesOf([], [row({})]), 1)?.key).toBe('row-f1')
  expect(replaceable(entriesOf([upload({ state: 'done', id: 'f2' })], undefined), 1)?.key).toBe('upload-1')
  expect(replaceable(entriesOf([upload({ state: 'failed' })], [row({})]), 1)?.key).toBe('row-f1')
  expect(replaceable(entriesOf([upload({})], undefined), 1)).toBeUndefined()
  expect(replaceable(entriesOf([upload({ state: 'waiting' })], undefined), 1)).toBeUndefined()
  expect(replaceable(entriesOf([], [row({}), row({ id: 'f2' })]), 1)).toBeUndefined()
  expect(replaceable(entriesOf([], [row({})]), 2)).toBeUndefined()
})

test('room: failed and refused rows take no slot, the replaced row gives its slot back, no limit is endless', () => {
  const some = entriesOf([upload({ state: 'failed' }), upload({ key: 2, state: 'refused' })], [row({})])
  expect(room(some, 2, undefined)).toBe(1)
  expect(room(some, 1, undefined)).toBe(0)
  expect(room(some, 1, some[2])).toBe(1)
  expect(room(some, undefined, undefined)).toBe(Infinity)
})

describe('the steps of one upload', () => {
  const file = new File(['x'], 'a.pdf', { type: 'application/pdf' })

  test('a start sends from byte 0 and hides only rows that arrive after it', () => {
    const again = upload({ state: 'failed', sent: 6, total: 10, error: 'gone', before: new Set(['f0']), file })
    const signal = start(again, ['f1', 'f2'])
    expect([again.state, again.sent, again.error, [...again.before], again.file]).toEqual(['sending', undefined, undefined, ['f1', 'f2'], file])
    again.stop!.abort()
    expect(signal.aborted).toBe(true)
  })

  test('a success keeps the answer\'s id and lets the bytes and the replaced row go', () => {
    const done = upload({ file, replaces: entriesOf([], [row({})])[0] })
    succeed(done, { id: 7 })
    expect([done.state, done.id, done.file, done.replaces]).toEqual(['done', '7', undefined, undefined])
    succeed(done, null)
    expect(done.id).toBeUndefined()
  })

  test('no answer or a server error can be retried and keeps the bytes; a refusal with field errors cannot', () => {
    const gone = upload({ file })
    fail(gone, new TypeError('no answer'), why, true)
    expect([gone.state, gone.error, gone.retryable, gone.offline, gone.file]).toEqual(['failed', 'no answer', true, true, file])
    const broken = upload({ file })
    fail(broken, new ApiError(500, { code: 'internal', message: 'internal error' }), why)
    expect([broken.error, broken.retryable, broken.file]).toEqual(['internal error', true, file])
    const refused = upload({ file })
    fail(refused, new ApiError(400, { code: 'invalid_request', message: 'invalid', fields: { file: 'must be one of application/pdf' } }), why)
    expect([refused.error, refused.retryable, refused.file]).toEqual(['must be one of application/pdf', false, undefined])
  })
})

describe('sum', () => {
  test('the share counts by size and not by files; what failed is counted, and is no part of the share', () => {
    const all = sum([upload({ size: 100, state: 'done' }), upload({ size: 300, sent: 150, total: 300 }), upload({ size: 600, state: 'waiting' }), upload({ size: 5000, state: 'failed' }), upload({ size: 9, state: 'refused' })])
    expect(all).toEqual({ files: 4, there: 1, failed: 1, refused: 1, left: 750, share: 0.25 })
  })
  test('says no share when one of them cannot tell', () => {
    expect(sum([upload({ size: 100, state: 'done' }), upload({ size: 300 })]).share).toBeUndefined()
  })
})
