import { expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import { createMarkdownRenderer } from './markdown'
import { countTasks, setTask } from './tasks'

const text = '- [ ] a\n\n```\n- [ ] code\n```\n1. [x] b\n   - [ ] c'

test('a task is found by its number, code is not counted', () => {
  expect(setTask(text, 2, true)).toBe(text.replace(/\[ \] c$/, '[x] c'))
  expect(setTask(text, 1, false)).toBe(text.replace('[x] b', '[ ] b'))
  expect(setTask(text, 9, true)).toBe(text)
  expect(countTasks(text)).toEqual({ done: 1, total: 3 })
})

// A tick in another line than the one that was pressed changes what somebody else wrote.
test('what is drawn as a box is what is ticked, however odd the text', () => {
  const window = new JSDOM('', { url: 'https://app.example' }).window
  const render = createMarkdownRenderer(window as never)
  const boxes = (source: string): boolean[] => {
    const root = window.document.createElement('div')
    root.innerHTML = render(source)
    return [...root.querySelectorAll('.ui-markdown__task input')].map((box) => box.hasAttribute('checked'))
  }
  const odd = [
    text, '- - [ ] in a list\n- [ ] after', 'Text\n\n    - [ ] an example\n\n- [ ] one', '> - [ ] quoted\n>   - [x] deeper\n\n- [ ] out', '<div>\n- [ ] raw\n</div>\n\n- [ ] one',
    '- [ ] `[x]` and [x]\n- [ ] [ ]\n- [x] two', '- [ ]\n- [ ] b', '* [ ] a\n+ [X] b\n1) [ ] c', '- a\n\n  [ ] no\n- [ ] yes', '~~~\n- [ ] a\n```\n- [ ] b\n~~~\n- [ ] c', '- [ ] a\r\n- [x] b\r\n',
    '> [!TIP]\n> 2. [ ] Review\n\n- [ ] Ship', '> [!NOTE]\n> - [ ] in a note\n> - [x] too\n\n- [ ] after',
    Array.from({ length: 70 }, (_, at) => `- [${at % 3 ? ' ' : 'x'}] task ${at}`).join('\n'),
  ]
  for (const source of odd) {
    const before = boxes(source)
    expect([source, countTasks(source)]).toEqual([source, { done: before.filter(Boolean).length, total: before.length }])
    before.forEach((done, index) => expect(boxes(setTask(source, index, !done))).toEqual(before.map((was, at) => (at === index ? !done : was))))
  }
})
