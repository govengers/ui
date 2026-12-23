import { describe, expect, test } from 'bun:test'
import type { DrivePlan } from '../../agent/types'
import { failedSteps, planSteps, runningStep, type AgentStep, type PlanProgress } from './steps'

const plan: DrivePlan = {
  goal: 'Create Globex',
  steps: [
    { kind: 'navigate', path: '/customers' },
    { kind: 'fill', target: { field: 'q' }, value: 'Globex', say: 'Searching' },
    { kind: 'click', target: { action: 'filter' } },
    { kind: 'click', target: { action: 'createCustomer' }, say: 'Creating' },
  ],
}

describe('steps', () => {
  test.each([
    ['not started', undefined, ['waiting', 'waiting']],
    ['on the silent first step', { index: 0, state: 'running' }, ['running', 'waiting']],
    ['on a spoken step', { index: 1, state: 'running' }, ['running', 'waiting']],
    ['on a silent step after it', { index: 2, state: 'running' }, ['running', 'waiting']],
    ['failed on that silent step', { index: 2, state: 'failed' }, ['failed', 'waiting']],
    ['on the last step', { index: 3, state: 'running' }, ['done', 'running']],
    ['stopped on the last step', { index: 3, state: 'stopped' }, ['done', 'waiting']],
    ['done', { index: 3, state: 'done' }, ['done', 'done']],
  ] as [string, PlanProgress | undefined, string[]][])('a plan %s', (_, progress, statuses) => {
    const steps = planSteps(plan, progress)
    expect(steps.map(step => step.label)).toEqual(['Searching', 'Creating'])
    expect(steps.map(step => step.status)).toEqual(statuses as AgentStep['status'][])
  })

  test('a plan without a word has no steps', () => {
    expect(planSteps({ goal: 'x', steps: [{ kind: 'navigate', path: '/' }] }, { index: 0, state: 'running' })).toEqual([])
  })

  test('the newest running step is named, failed ones are counted', () => {
    const steps: AgentStep[] = (['done', 'running', 'failed', 'running', 'declined', 'failed'] as const).map((status, index) => ({ id: String(index), label: 'x', status }))
    expect(runningStep(steps)?.id).toBe('3')
    expect(runningStep(undefined)).toBeUndefined()
    expect(failedSteps(steps)).toBe(2)
  })
})
