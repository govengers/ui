// Starting over takes away what an application has kept in this browser, and nothing else: the address is
// shared with the site and with whatever else the same host has.
import { afterEach, expect, test } from 'bun:test'
import { forgetAll, noteWrites } from './written'

const { setItem } = Storage.prototype
afterEach(() => {
  Storage.prototype.setItem = setItem
  localStorage.clear()
  sessionStorage.clear()
})

test('what others keep under this address stays, another application too', () => {
  localStorage.setItem('other-site', 'theirs')
  noteWrites('accounting')
  localStorage.setItem('strazze.bills', '{"list":280}')
  Storage.prototype.setItem = setItem
  noteWrites('erp')
  localStorage.setItem('erp.receiving', '{"list":320}')
  localStorage.setItem('ui.single-keys', 'off')
  localStorage.setItem('demo.locale', 'de')
  sessionStorage.setItem('ui.way.production', '{}')
  sessionStorage.setItem('ui.way.production', '{"ids":[]}')
  forgetAll()
  expect(['other-site', 'erp.receiving', 'ui.single-keys', 'demo.locale'].map((key) => localStorage.getItem(key))).toEqual(['theirs', null, 'off', 'de'])
  expect(sessionStorage.getItem('ui.way.production')).toBeNull()
  expect(localStorage.getItem('strazze.bills')).toBe('{"list":280}')
})
