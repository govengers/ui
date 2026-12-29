import { afterEach, describe as about, expect, test } from 'bun:test'
import { describe, nameOf, wordsIn } from './target'

afterEach(() => { document.body.innerHTML = '' })
const page = (html: string): HTMLElement => { document.body.innerHTML = html; return document.body }
const one = (selector: string): Element => document.querySelector(selector)!

about('describe', () => {
  test('says page, part, role, name and call of what is pressed, from the icon in it', () => {
    page('<div data-page="invoices.list"><section><h2>Open invoices</h2><button class="ui-button" data-action="createInvoice"><svg id="i"></svg><span>New invoice</span></button></section></div>')
    expect(describe(one('svg'))).toMatchObject({ page: 'invoices.list', within: 'Open invoices', role: 'button', name: 'New invoice', action: 'createInvoice', pieces: ['ui-button'] })
  })

  test('never says what stands in a field', () => {
    page('<form aria-label="Sign in"><label for="p">Password</label><input id="p" name="password" type="password" value="hunter2"><textarea name="note" placeholder="A note">secret words</textarea></form>')
    ;(one('input') as HTMLInputElement).value = 'hunter2'
    const said = JSON.stringify([describe(one('input')), describe(one('textarea')), describe(one('form')), describe(one('label'))])
    expect(said).not.toContain('hunter2')
    expect(said).not.toContain('secret words')
    expect(describe(one('input'))).toMatchObject({ name: 'Password', field: 'password', role: 'text field', within: 'Sign in' })
    // A press on the label is one on its field.
    expect(describe(one('label')).field).toBe('password')
  })

  test('leaves out what somebody has written into the page itself', () => {
    page('<div id="box">Note: <div contenteditable="true">secret words</div></div>')
    expect(wordsIn(one('#box'))).toBe('Note:')
    page('<div aria-label="Note" contenteditable="plaintext-only"><p><span>secret words</span></p></div>')
    expect(describe(one('span'))).toMatchObject({ name: 'Note' })
    expect(JSON.stringify(describe(one('span')))).not.toContain('secret')
  })

  test('gives half a page no name, and no words of it', () => {
    page(`<main><p>${'word '.repeat(60)}</p></main>`)
    expect(nameOf(one('main'))).toBe('')
  })

  test('knows the files of its components from the innermost, as Vue writes them while it develops', () => {
    page('<div><button>Save</button></div>')
    const app = { type: { __file: '/p/src/App.vue' }, parent: null }
    Object.assign(one('button'), { __vueParentComponent: { type: { __file: '/p/src/ui/Button/Button.vue' }, parent: { type: {}, parent: app } } })
    expect(describe(one('button')).sources).toEqual(['/p/src/ui/Button/Button.vue', '/p/src/App.vue'])
  })

  test('leads back to the element', () => {
    page('<div data-page="a"><ul><li><a href="#">One</a></li><li><a href="#">Two</a></li></ul></div>')
    const { path } = describe(document.querySelectorAll('a')[1]!)
    expect(path).toBe('div[data-page="a"] > ul > li:nth-of-type(2) > a')
    expect(one(path)).toBe(document.querySelectorAll('a')[1]!)
  })
})
