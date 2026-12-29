// A text with what was searched for marked in it.
import { h, type FunctionalComponent } from 'vue'
import { highlight } from '../../ui/listbox'

export const Marked: FunctionalComponent<{ text: string; query: string }> = ({ text, query }) => highlight(text, query).map(({ text: run, match }) => (match ? h('mark', run) : run))
Marked.props = ['text', 'query']
