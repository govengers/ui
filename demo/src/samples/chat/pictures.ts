// What a file shows: four photographs, and the drawings, which are drawn (drawings/). The others have no preview.
import { defineAsyncComponent, shallowReactive, type Component } from 'vue'
import type { PageInfo } from '../../../../ui/blocks/PageViewer/pages'
import crate from './photographs/crate-2-corner.webp'
import gallery from './photographs/gallery-2-morning.webp'
import crackEdge from './photographs/pane-7-crack-edge.webp'
import crackLeft from './photographs/pane-7-crack-left.webp'
import type { Id } from './types'

/** Every photograph is 1200 by 900 pixels; what the visitor adds joins them for this visit. */
const photographs = shallowReactive<Record<Id, string>>({ f4: crate, f5: crackLeft, f6: crackEdge, f7: gallery })
/** The address of a file's picture, when it is one. */
export const pictureOf = (file: Id): string | undefined => photographs[file]
export const keepPicture = (file: Id, address: string): void => { photographs[file] = address }

const FloorPlan = defineAsyncComponent(() => import('./drawings/FloorPlan.vue'))
const BaseJoint = defineAsyncComponent(() => import('./drawings/BaseJoint.vue'))
/** The paper of every drawing: A3 on its side, in CSS pixels at 100%. */
export const landscape: PageInfo = { width: 1587, height: 1123 }
/** The drawing behind a file, with what tells its revisions apart; `page` counts from 1. */
export const drawings: Readonly<Record<Id, { component: Component; props?: Record<string, unknown> }>> = {
  f1: { component: FloorPlan, props: { revision: 'D' } },
  f2: { component: FloorPlan, props: { revision: 'C' } },
  f3: { component: BaseJoint },
}
