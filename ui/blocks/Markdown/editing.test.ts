import { describe, expect, test } from 'bun:test'
import { applyReplacement, completeMention, continueList, format, formatsAt, imageMarkdown, indentList, mentionAt, ownLine, placeAfter, type Format, type Replacement } from './editing'

/** Runs a format on `text` where { and } mark the selection; answers the result with the new selection marked. */
function run(marked: string, kind: Format): string {
  const start = marked.indexOf('{')
  const end = marked.indexOf('}') - 1
  const text = marked.replace('{', '').replace('}', '')
  const edit = format(text, start, end, kind)
  const out = applyReplacement(text, edit)
  return `${out.slice(0, edit.start)}{${out.slice(edit.start, edit.end)}}${out.slice(edit.end)}`
}

describe('format', () => {
  test('wraps and unwraps inline marks', () => {
    expect(run('a {word} b', 'bold')).toBe('a **{word}** b')
    expect(run('a **{word}** b', 'bold')).toBe('a {word} b')
    expect(run('a {} b', 'italic')).toBe('a _{}_ b')
    // The underscores of a name mark nothing: they are not taken away, and it is marked as a whole.
    expect(run('see invoice_li{}ne_id', 'italic')).toBe('see _invoice_li{}ne_id_')
    expect(run('x {y} z', 'code')).toBe('x `{y}` z')
  })

  test('a mark stands around words: not around a space, a dot or the end of a line', () => {
    expect(run('a {word }b', 'bold')).toBe('a **{word}** b')
    expect(run('{- one}', 'bold')).toBe('- **{one}**')
    expect(run('{invoice\n\n- [ ] paid}', 'bold')).toBe('**{invoice**\n\n- [ ] **paid}**')
    expect(run('{ \n}', 'bold')).toBe('{ \n}')
  })

  test('what a second press takes off is what the first one put on', () => {
    expect(run('**{invoice**\n\n- [ ] **paid}**', 'bold')).toBe('{invoice\n\n- [ ] paid}')
    // Only where all of it has the mark: else what has none gets it.
    expect(run('**{invoice**\npaid}', 'bold')).toBe('**{invoice**\n**paid}**')
    expect(run('**{}**', 'bold')).toBe('{}')
    expect(run('`{}`', 'code')).toBe('{}')
    expect(run('{_**both**_}', 'bold')).toBe('_{both}_')
    expect(run('{***both***}', 'bold').replace(/[{}]/g, '')).toBe('*both*')
  })

  test('code over several lines becomes a fenced block', () => {
    expect(run('{a\nb}', 'code')).toBe('```\n{a\nb}\n```')
  })

  test('link selects the URL to type over', () => {
    expect(run('see {docs}', 'link')).toBe('see [docs]({https://})')
    expect(run('{}', 'link')).toBe('[link]({https://})')
  })

  test('prefixes every touched line and numbers them', () => {
    expect(run('{one\ntwo}', 'bullets')).toBe('{- one\n- two}')
    expect(run('{one\ntwo}', 'numbers')).toBe('{1. one\n2. two}')
    expect(run('{one}', 'tasks')).toBe('{- [ ] one}')
    expect(run('intro\nti{}tle', 'heading')).toBe('intro\n## ti{}tle')
  })

  test('takes prefixes off when every line has one', () => {
    expect(run('{- one\n- two}', 'bullets')).toBe('{one\ntwo}')
    expect(run('> quo{}ted', 'quote')).toBe('quo{}ted')
    expect(run('{- [ ] one}', 'tasks')).toBe('{one}')
  })

  test('one kind of list turns into another', () => {
    expect(run('{- [ ] one}', 'bullets')).toBe('{- one}')
    expect(run('{- one\n- two}', 'numbers')).toBe('{1. one\n2. two}')
  })

  test('an indent stays in front of what is put in or taken away', () => {
    expect(run('- a\n  - b{}', 'bullets')).toBe('- a\n  b{}')
    expect(run('- a\n  - b{}', 'numbers')).toBe('- a\n  1. b{}')
  })

  test('a selection ending at a line start leaves the next line alone', () => {
    expect(run('{a\n}b', 'quote')).toBe('{> a}\nb')
  })
})

describe('mentions', () => {
  test('finds the mention under the caret', () => {
    expect(mentionAt('hi @ad', 6)).toEqual({ start: 3, query: 'ad' })
    expect(mentionAt('@', 1)).toEqual({ start: 0, query: '' })
    expect(mentionAt('mail a@b', 8)).toBeNull()
    expect(mentionAt('hi @ada now', 11)).toBeNull()
  })

  test('completes it with a trailing space', () => {
    const edit = completeMention('hi @ad', 6, 'ada')!
    expect(applyReplacement('hi @ad', edit)).toBe('hi @ada ')
    expect(edit.start).toBe(8)
    expect(completeMention('no mention', 10, 'x')).toBeNull()
  })

  test('takes the rest of the old name along, and the space behind it', () => {
    const chosen = (text: string, caret: number): [string, number] => {
      const edit = completeMention(text, caret, 'tom')!
      return [applyReplacement(text, edit), edit.start]
    }
    expect(chosen('See @tom now', 6)).toEqual(['See @tom now', 9])
    expect(chosen('See @t.', 6)).toEqual(['See @tom.', 8])
  })
})

describe('formats at the caret', () => {
  const at = (marked: string): Format[] => [...formatsAt(marked.replace('|', ''), marked.indexOf('|'), marked.indexOf('|'))]

  test('knows what is on', () => {
    expect(at('a **bo|ld** b')).toEqual(['bold'])
    expect(at('a **bold** b|')).toEqual([])
    expect(at('- [x] do _th|is_')).toEqual(['italic', 'tasks'])
    expect(at('  - in|ner')).toEqual(['bullets'])
  })

  test('a mark is put around the word at the caret and taken off again from anywhere in it', () => {
    expect(run('a wo{}rd b', 'bold')).toBe('a **wo{}rd** b')
    expect(run('a **wo{}rd** b', 'bold')).toBe('a wo{}rd b')
    expect(run('a {}', 'bold')).toBe('a **{}**')
  })
})

/** Runs an edit at | and shows where the caret is afterwards; null where nothing is to be done. */
function edited(marked: string, act: (text: string, at: number) => Replacement | null): string | null {
  const at = marked.indexOf('|')
  const text = marked.replace('|', '')
  const edit = act(text, at)
  if (!edit) return null
  const out = applyReplacement(text, edit)
  return `${out.slice(0, edit.start)}|${out.slice(edit.start)}`
}

describe('lists', () => {
  test('Enter goes on: a dash, the next number, an open task', () => {
    expect(edited('- first|', continueList)).toBe('- first\n- |')
    expect(edited('  9. nine|', continueList)).toBe('  9. nine\n  10. |')
    expect(edited('- [x] done|\nafter', continueList)).toBe('- [x] done\n- [ ] |\nafter')
    expect(edited('- one| two', continueList)).toBe('- one\n- | two')
  })

  test('Enter in an empty item ends the list, and outside a list it is just Enter', () => {
    expect(edited('- a\n- |', continueList)).toBe('- a\n|')
    expect(edited('plain|', continueList)).toBeNull()
    expect(edited('|- a', continueList)).toBeNull()
  })

  test('Tab goes one level under the item above and no further, so the key leaves the field again', () => {
    const deeper = (text: string, at: number) => indentList(text, at, at, false)
    const back = (text: string, at: number) => indentList(text, at, at, true)
    expect(edited('- a\n- b|', deeper)).toBe('- a\n  - b|')
    expect(edited('1. a\n2. b|', deeper)).toBe('1. a\n   2. b|')
    expect(edited('- a\n  - b|', deeper)).toBeNull()
    expect(edited('- a|', deeper)).toBeNull()
    expect(edited('text|', deeper)).toBeNull()
    expect(edited('- a\n  - b|', back)).toBe('- a\n- b|')
    expect(edited('- a|', back)).toBeNull()
  })
})

describe('pictures', () => {
  test('the address is made safe for markdown', () => {
    expect(imageMarkdown('shot [1].png', '/files/a b)')).toBe('![shot 1.png](/files/a%20b%29)')
  })

  test('stand on a line of their own', () => {
    expect(edited('see |', (text, at) => ownLine(text, at, 'P'))).toBe('see \nP|')
    expect(edited('a|b', (text, at) => ownLine(text, at, 'P'))).toBe('a\nP\n|b')
    expect(edited('a\n|\nb', (text, at) => ownLine(text, at, 'P'))).toBe('a\nP|\nb')
    expect(edited('- a|\nb', (text, at) => ownLine(text, at, 'T', true))).toBe('- a\n\nT\n|\nb')
  })

  test('their place moves with what is written before it, not with what is written at it', () => {
    expect(placeAfter(5, 'hello world', 'oh, hello world')).toBe(9)
    expect(placeAfter(5, 'hello', 'hello you')).toBe(5)
    expect(placeAfter(5, 'hello world', 'hello')).toBe(5)
    expect(placeAfter(8, 'hello world', 'held')).toBe(3)
  })
})

test('a button shows as pressed where a press takes the mark off', () => {
  const on = (marked: string): Format[] => {
    const [start, end] = [marked.indexOf('{'), marked.indexOf('}') - 1]
    return [...formatsAt(marked.replace(/[{}]/g, ''), start, end)]
  }
  expect(on('**{}**')).toEqual(['bold'])
  expect(on('{**invoice**\n**paid** }')).toEqual(['bold'])
  expect(on('{**invoice**\npaid}')).toEqual([])
  expect(on('{_**both**_}')).toEqual(['bold', 'italic'])
})
