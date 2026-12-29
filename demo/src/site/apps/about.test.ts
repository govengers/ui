import { expect, test } from 'bun:test'
import { madeWith, pieces } from 'virtual:catalog'
import { samples } from '../../samples'
import { about, carriedBy } from './about'

test('every sample application is described, with a figure or a name to look for', () => {
  for (const { id } of samples) expect(Object.keys(about)).toContain(id)
  for (const { scene, attempt, kind } of Object.values(about)) {
    expect(scene).toMatch(/\.$/)
    expect(attempt).toMatch(/\.$/)
    expect(scene.length + attempt.length).toBeLessThan(260)
    expect(kind.length).toBeLessThan(14)
    expect(`${scene}${attempt}`).not.toContain('\u2014')
  }
})

test('the pieces named are pieces', () => {
  const names = pieces.map(({ name }) => name)
  for (const [id, { pieces: used }] of Object.entries(about)) for (const name of used) expect([id, names.includes(name) ? name : `no ${name}`]).toEqual([id, name])
})

test('a component that has no card of its own counts for the piece it belongs to', () => {
  expect(madeWith['projects']).toContain('Markdown')
})

test('says of an application only pieces that its code imports', () => {
  for (const { id } of samples) {
    const { names, rest } = carriedBy(id)
    expect(names.length).toBeGreaterThan(0)
    expect(madeWith[id]).toEqual(expect.arrayContaining(names))
    expect([...names, ...rest].sort()).toEqual([...madeWith[id]!].sort())
  }
})
