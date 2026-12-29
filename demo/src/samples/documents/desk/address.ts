// The desk keeps what is open and which half of the pile is shown in the address: a reload, the way
// back on a phone and a link to one document all work by themselves.
import type { RouteLocationNormalizedLoaded, RouteLocationRaw } from 'vue-router'

export const halves = ['all', 'approve', 'file'] as const
export type Half = (typeof halves)[number]
export interface DeskPlace { doc?: string | undefined; show?: Half | undefined }

export const halfOf = (route: RouteLocationNormalizedLoaded): Half => halves.find((half) => half === route.query['pile']) ?? 'all'
export const docOf = (route: RouteLocationNormalizedLoaded): string | undefined => (typeof route.query['doc'] === 'string' ? route.query['doc'] : undefined)
export function addressOf(route: RouteLocationNormalizedLoaded, { doc, show = halfOf(route) }: DeskPlace): RouteLocationRaw {
  return { name: 'desk', query: { ...(show === 'all' ? {} : { pile: show }), ...(doc === undefined ? {} : { doc }) } }
}
