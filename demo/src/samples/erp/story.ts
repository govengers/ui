// The guided minute (specification, part 6), as far as there are views for it: from five late orders
// to none. Each builder of a further view adds its steps here.
import type { Story } from '../sample'
import { messages } from './messages'

const told = (key: keyof typeof messages.en.erp.story) => (): string => messages[document.documentElement.lang === 'de' ? 'de' : 'en'].erp.story[key]

export const story: Story = {
  goal: messages.en.erp.story.goal,
  steps: [
    { path: '/', target: { selector: '[data-page="shortages"] .ui-page-header' }, say: told('open'), look: true },
    // On a phone the list and the part are two steps, so these two say where they are.
    { path: '/?part=AC-650', target: { selector: '[data-page="shortages"] .ui-pane-foot [data-next]' }, say: told('pick') },
    { target: { selector: '[data-page="shortages"] [data-action="applyFixes"]' }, say: told('apply') },
    { path: '/', target: { selector: '[data-row="CS-125"] .ui-item__press' }, say: told('castor') },
    { target: { selector: '[data-page="shortages"] .ui-pane-foot a[data-next]' }, say: told('delivery') },
    { target: { selector: '[data-page="receiving"] [data-action="bookReceipt"]' }, say: told('bookIn') },
    { target: { selector: '[data-page="receiving"] .goes' }, say: told('booked'), look: true },
    { path: '/production', target: { selector: '[data-page="production.board"] .ui-action-bar [data-action="moveOperation"]' }, say: told('hall') },
    { path: '/sales/SO-4140', target: { selector: '[data-page="sales.detail"] [data-action="confirmSalesOrder"]' }, say: told('order') },
    { target: { selector: '[data-page="sales.detail"] .answer' }, say: told('end'), look: true },
  ],
}
