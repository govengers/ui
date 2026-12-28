// What pristine-1 left behind in the classes of the document is gone (pristine.ts).
import { expect, test } from 'bun:test'
test('sees none of it', () => {
  expect([document.body.clientWidth, document.body.getBoundingClientRect().width, navigator.onLine, matchMedia('x').matches]).toEqual([0, 0, true, false])
})
