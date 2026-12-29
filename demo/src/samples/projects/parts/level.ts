// The level of the headings inside an issue: under the title of a page it is the second, under that of an entry or
// a pane the third. The same parts stand in all of them.
import { inject, provide, type InjectionKey } from 'vue'

const key: InjectionKey<2 | 3> = Symbol('level')
export const provideLevel = (level: 2 | 3): void => provide(key, level)
export const useLevel = (): 2 | 3 => inject(key, 3)
