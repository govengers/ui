// A short round through the starter application: from the start page to an order that is paid.
import type { Story } from '../sample'

export const story: Story = {
  goal: 'Find a late order, look at it and mark it as paid',
  steps: [
    { target: { selector: 'nav a[href*="/orders"]' }, say: 'The number beside Orders is what waits for payment right now. Open them.', path: '/' },
    { target: { selector: 'a[href*="tab=open"]' }, say: 'Each tab is one step of an order. These are the ones waiting for money, the oldest first.', path: '/orders' },
    { target: { selector: 'tbody tr' }, say: 'This one is late. Open it.' },
    { target: { action: 'payOrders' }, say: 'The money has come in: mark it as paid. The start page, the customer and the number in the navigation follow at once.' },
    { target: { selector: 'nav a[href*="/orders"]' }, say: 'One less waiting. Undo in the message below takes it back.', look: true },
  ],
}
