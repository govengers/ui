// What a file shows and where it can be had: four photographs, the drawings (drawings/), documents set
// from data/papers.ts, the climate log as rows. The load list has nothing to show, only its file.
import { defineAsyncComponent, shallowReactive, type Component } from 'vue'
import type { PageInfo } from '../../../../ui/blocks/PageViewer/pages'
import { a4 } from '../../../../ui/blocks/PageViewer/pages'
import { climateHead, climateLog, climateRow, readings } from './data/climate'
import { files } from './data/files'
import { papers } from './data/papers'
import crate from './photographs/crate-2-corner.webp'
import gallery from './photographs/gallery-2-morning.webp'
import crackEdge from './photographs/pane-7-crack-edge.webp'
import crackLeft from './photographs/pane-7-crack-left.webp'
import type { FileItem, Id } from './types'

/** Every photograph of the seed is 1200 by 900 pixels; what the visitor adds joins them for this visit. */
const photographs = shallowReactive<Record<Id, string>>({ f4: crate, f5: crackLeft, f6: crackEdge, f7: gallery })
const own: ReadonlySet<Id> = new Set(Object.keys(photographs))
/** The address of a file's picture, when it is one. */
export const pictureOf = (file: Id): string | undefined => photographs[file]
/** Its size, where it is known before the picture is loaded. */
export const pixelsOf = (file: Id): { width: number; height: number } | undefined => (own.has(file) ? { width: 1200, height: 900 } : undefined)

/** What the visitor brought along. */
const brought = shallowReactive<Record<Id, string>>({})
let log: string | undefined
/** Where a file can be saved from. The documents lie in documents/ under their own names; how they are made: README.md. */
export function hrefOf({ id, name }: Pick<FileItem, 'id' | 'name'>): string | undefined {
  if (id === 'f10') return (log ??= URL.createObjectURL?.(new Blob([climateLog()], { type: 'text/csv;charset=utf-8' })))
  return brought[id] ?? photographs[id] ?? (files.some((file) => file.id === id) ? new URL(`./documents/${name}`, import.meta.url).href : undefined)
}
/** Keeps a file somebody picked for as long as the page is open. */
export function keepFile(id: Id, file: File): void {
  const address = URL.createObjectURL(file)
  brought[id] = address
  if (file.type.startsWith('image/')) photographs[id] = address
}

/** A3 on its side: the paper of every drawing, in CSS pixels at 100%. */
const landscape: PageInfo = { width: 1587, height: 1123 }
const FloorPlan = defineAsyncComponent(() => import('./drawings/FloorPlan.vue'))
const BaseJoint = defineAsyncComponent(() => import('./drawings/BaseJoint.vue'))
const Paper = defineAsyncComponent(() => import('./drawings/Paper.vue'))
/** A document whose pages are drawn: the component takes `page`, counted from 1. */
export interface Drawn { component: Component; props?: Record<string, unknown>; paper: PageInfo; pages: number }
const drawings: Readonly<Record<Id, Drawn>> = {
  f1: { component: FloorPlan, props: { revision: 'D' }, paper: landscape, pages: 3 },
  f2: { component: FloorPlan, props: { revision: 'C' }, paper: landscape, pages: 3 },
  f3: { component: BaseJoint, paper: landscape, pages: 1 },
}
export function drawnOf(file: Id): Drawn | undefined {
  const paper = papers[file]
  return drawings[file] ?? (paper && { component: Paper, props: { of: file }, paper: { ...a4 }, pages: paper.pages.length })
}

/** The first rows of a table that is a file, with its head. */
export interface Rows { head: readonly string[]; rows: readonly (readonly string[])[]; count: number }
let climate: Rows | undefined
export function rowsOf(file: Id): Rows | undefined {
  if (file !== 'f10') return undefined
  if (climate === undefined) {
    const all = readings()
    climate = { head: climateHead, rows: all.slice(0, 6).map(climateRow), count: all.length }
  }
  return climate
}
/** It has something to look at, so it opens large. */
export const canShow = (file: Id): boolean => pictureOf(file) !== undefined || drawnOf(file) !== undefined || rowsOf(file) !== undefined
