// AgentCursor mounted (D69, D108): what the pause rule reads from a real element, over the clicks a
// plan makes. The engine's own logic is in cursor.test.ts.
import { expect, test } from 'bun:test'
import type { Component } from 'vue'
import { mount, settle } from '../../scripts/test/mount'
import type { DriveStep, DriveTarget } from '../agent/types'
import AgentCursor from './AgentCursor.vue'

/** Runs one step against `html`; says what was clicked, whether the cursor waits for Go, and the error. */
async function run(html: string, step: DriveStep) {
  const page = document.createElement('div')
  page.innerHTML = html
  document.body.append(page)
  const clicked: string[] = []
  page.addEventListener('click', event => {
    event.preventDefault() // jsdom does not implement a form's submit
    clicked.push((event.target as Element).id)
  })
  const errors: string[] = []
  const view = mount(AgentCursor as Component, () => ({ plan: { goal: 'x', steps: [step] }, speed: 1000, onError: (message: string) => errors.push(message) }))
  await new Promise(resolve => setTimeout(resolve, 20)) // two waits of under 1 ms at this speed
  await settle()
  const go = [...document.querySelectorAll('button')].some(button => button.textContent === 'Go')
  view.unmount()
  page.remove()
  return { clicked, go, errors }
}

const click = (target: DriveTarget): DriveStep => ({ kind: 'click', target })

test.each([
  ['a selector on a mutating action', '<button id="x" type="button" data-action="deleteCustomer">Delete</button>', { selector: '#x' }],
  ['a selector inside the action', '<button type="button" data-action="deleteCustomer"><span id="x">Delete</span></button>', { selector: '#x' }],
  ['a field that is a submit', '<form><button id="x" name="save">Save</button></form>', { field: 'save' }],
  ['a submit outside its form', '<form id="f"></form><button id="x" form="f">Save</button>', { selector: '#x' }],
  ['an image submit', '<form><input id="x" type="image" alt="Save"></form>', { selector: '#x' }],
  ['the label of a submit', '<form><label id="x" for="s">Save</label><input id="s" type="submit"></form>', { selector: '#x' }],
] as [string, string, DriveTarget][])('waits for the user on %s', async (_, html, target) => {
  expect(await run(html, click(target))).toEqual({ clicked: [], go: true, errors: [] })
})

test('clicks a control that neither names an action nor submits', async () => {
  expect(await run('<form><button id="x" type="button">Tab</button></form>', click({ selector: '#x' }))).toEqual({ clicked: ['x'], go: false, errors: [] })
  expect(await run('<button id="x">No form</button>', click({ selector: '#x' }))).toEqual({ clicked: ['x'], go: false, errors: [] })
})

test('refuses a click and a fill inside data-agent-ui', async () => {
  const dock = '<div data-agent-ui><textarea id="t" name="message"></textarea><button id="x" type="button" data-action="decide">Approve</button></div>'
  const refused = { clicked: [], go: false, errors: ['target belongs to the agent UI'] }
  expect(await run(dock, click({ action: 'decide' }))).toEqual(refused)
  expect(await run(dock, { kind: 'fill', target: { field: 'message' }, value: 'yes' })).toEqual(refused)
})
