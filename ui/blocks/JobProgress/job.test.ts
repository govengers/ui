import { describe, expect, test } from 'bun:test'
import { actionsOf, endOf, errorClassKey, onScreen, remaining, shareOf, show, silence, wordsOf, type JobLike } from './job'

const job = (status: JobLike['status'], patch: Partial<JobLike> = {}): JobLike => ({ id: 'job-1', kind: 'export', status, progress: null, ...patch })

describe('job', () => {
  test('endOf: succeeded, failed and cancelled are ends, queued and running are not', () => {
    for (const status of ['succeeded', 'failed', 'cancelled'] as const) expect(endOf(job(status))).toBeTruthy()
    for (const none of [job('queued'), job('running'), undefined]) expect(endOf(none)).toBeUndefined()
  })

  test('endOf: one end is itself, another job, another way or another time is another end', () => {
    const failed = job('failed', { finishedAt: '2026-11-02T09:00:00Z' })
    expect(endOf({ ...failed })).toBe(endOf(failed)!)
    const others = [{ ...failed, id: 'job-2' }, { ...failed, status: 'succeeded' as const }, { ...failed, finishedAt: '2026-11-02T09:05:00Z' }]
    expect(new Set([failed, ...others].map(endOf)).size).toBe(4)
  })

  test('actionsOf: cancel while queued or running without a cancel on its way, retry only when dead', () => {
    expect(actionsOf(job('queued'))).toEqual({ cancel: true, retry: false })
    expect(actionsOf(job('running'))).toEqual({ cancel: true, retry: false })
    expect(actionsOf(job('running', { cancelRequested: true }))).toEqual({ cancel: false, retry: false })
    expect(actionsOf(job('failed'))).toEqual({ cancel: false, retry: true })
    expect(actionsOf(job('succeeded'))).toEqual({ cancel: false, retry: false })
    expect(actionsOf(job('cancelled'))).toEqual({ cancel: false, retry: false })
  })

  test('shareOf: what was reported, never more than all, none before a report or while it waits, all once it succeeded', () => {
    expect(shareOf(job('running', { progress: 45.5 }))).toBe(0.455)
    expect(shareOf(job('running', { progress: 140 }))).toBe(1)
    expect(shareOf(job('running'))).toBeUndefined()
    expect(shareOf(job('queued', { progress: 30 }))).toBeUndefined()
    expect(shareOf(job('succeeded'))).toBe(1)
    expect(shareOf(job('failed', { progress: 60 }))).toBe(0.6)
  })

  test('remaining: nothing before a tenth and ten seconds, then as fast as so far', () => {
    expect(remaining(0.5, 0.5, 9)).toBeUndefined()
    expect(remaining(0.05, 0.05, 60)).toBeUndefined()
    expect(remaining(0.25, 0.25, 60)).toBe(180)
    // Seen from 40% on: 20% took a minute, 40% are left.
    expect(remaining(0.6, 0.2, 60)).toBeCloseTo(120)
    expect(remaining(1, 0.5, 60)).toBeUndefined()
  })

  test('silence: only while it runs, only where the worker is heard, only after half a minute', () => {
    const now = new Date('2026-12-28T12:01:00Z')
    expect(silence(job('running', { heartbeatAt: '2026-12-28T12:00:00Z' }), now)).toBe(60)
    expect(silence(job('running', { heartbeatAt: '2026-12-28T12:00:45Z' }), now)).toBeUndefined()
    expect(silence(job('running'), now)).toBeUndefined()
    expect(silence(job('failed', { heartbeatAt: '2026-12-28T12:00:00Z' }), now)).toBeUndefined()
  })

  test('wordsOf: a code word in words; show: counts who shows a job', () => {
    expect(wordsOf('monthlyReport')).toBe('Monthly report')
    expect(wordsOf('price-list_import')).toBe('Price list import')
    const [one, two] = [show('job-9'), show('job-9')]
    one()
    expect(onScreen.has('job-9')).toBe(true)
    two()
    expect(onScreen.has('job-9')).toBe(false)
  })

  test('errorClassKey: a sentence for permanent and lease_expired failures only', () => {
    expect(errorClassKey(job('failed', { errorClass: 'permanent' }))).toBe('ui.jobPermanent')
    expect(errorClassKey(job('failed', { errorClass: 'lease_expired' }))).toBe('ui.jobLeaseExpired')
    expect(errorClassKey(job('failed', { errorClass: 'transient' }))).toBeUndefined()
    expect(errorClassKey(job('failed', { errorClass: null }))).toBeUndefined()
    expect(errorClassKey(job('succeeded', { errorClass: 'permanent' }))).toBeUndefined()
  })
})
