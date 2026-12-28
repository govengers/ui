// context: what the lines tell their rows, so that a row only draws again when something of its own changed.
import { inject, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import type { ListOption } from '../../listbox'
import type { MenuItem } from '../../Menu/menu'
import type { OptionSearch } from '../../OptionList/options'
import type { Line, LineField, LineOption, Tax } from './lines'

/** The props of LineItems that its parts read. */
export interface LineSettings {
  /** What these are the lines of. */
  of?: string | number | undefined
  name: string
  currency: string
  digits?: number | undefined
  units?: readonly ListOption[] | undefined
  taxes?: readonly Tax[] | undefined
  taxLabel?: string | undefined
  gross?: boolean | undefined
  discounts?: boolean | undefined
  items?: readonly LineOption[] | undefined
  search?: OptionSearch | undefined
  itemsOnly?: boolean | undefined
  defaults?: Partial<Line> | undefined
  readonly?: boolean | undefined
}

export interface LinesContext {
  settings: LineSettings
  /** The columns there are. */
  fields: ComputedRef<LineField[]>
  /** The head of a column. */
  title: (field: LineField) => string
  money: (cents: number) => string
  /** The articles to pick from, each with what it costs. */
  offer: { readonly options: readonly LineOption[] | undefined; readonly search: OptionSearch | undefined }
  /** Its first words, or its number. */
  nameOf: (line: Line) => string
  /** "1,500 pcs at 1.84" */
  howOf: (line: Line, above?: number) => string
  put: (id: string, patch: Partial<Line>) => void
  pick: (id: string, option: LineOption) => void
  remove: (id: string, event?: MouseEvent) => void
  menuOf: (id: string) => MenuItem[]
  /** The card that is open where the lines are cards. */
  opened: Ref<string | null>
  /** For the element of a line: it is lifted by its grip only, so that words and amounts in it can be marked. */
  itemOf: (id: string) => Record<string, unknown>
}

const key: InjectionKey<LinesContext> = Symbol('ui lines')
export { key as linesKey }
export function useLinesContext(): LinesContext {
  const context = inject(key)
  if (!context) throw new Error('This is a part of LineItems and stands only in it')
  return context
}
