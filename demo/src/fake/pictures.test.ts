// A picture that is named has a file: a wrong name would show initials where a house should be.
import { expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { createFakeEngine } from './engine'
import { starter } from './starter'
import { theatre } from './theatre'

test('every picture of the customers, their contacts and the people of the theatre is there', () => {
  const { customers } = createFakeEngine(starter).store.tables
  const { people } = createFakeEngine(theatre).store.tables
  const named = [...customers.flatMap(({ picture, contactPicture }) => [picture, contactPicture]), ...people.map(({ picture }) => picture)].filter(picture => picture !== null)
  expect(named.length).toBeGreaterThan(120)
  expect(named.filter(picture => !existsSync(join(import.meta.dir, '../../public', picture)))).toEqual([])
})
