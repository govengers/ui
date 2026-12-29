// Where livewire's generator puts what a page imports: `api.ts` has the descriptors and the parameters of
// a read, `types.ts` the records, `filters.ts` what a list may be narrowed and ordered by. The demonstrator
// has all of it in one file (`@/fake/api`), a project with a server in three, one without a server the same
// three over its own rows (templates/prototype/). So a copy is right in both, and stays so when the server comes.

const parameters = /(ListQuery|DistinctQuery|HistoryQuery|Parameters)$/
const narrowing = /(Filter|Condition|Sort(Field|Term)|DistinctField)$/

/** `import { live, type Order } from '@/api/api'` as one import for each file of the client. */
export function clientImports(statement: string): string {
  const [, only, list] = /^import (type )?\{ ([^}]+) \} from '@\/api\/api'$/.exec(statement) ?? []
  if (list === undefined) return statement
  const names = list.split(',').map(name => name.trim()).filter(Boolean).map(name => ({ name: name.replace(/^type /, ''), type: only !== undefined || name.startsWith('type ') }))
  const fileOf = ({ name, type }: { name: string; type: boolean }): string => !type || parameters.test(name) ? 'api' : narrowing.test(name) ? 'filters' : 'types'
  return ['api', 'filters', 'types'].flatMap(file => {
    const own = names.filter(name => fileOf(name) === file)
    if (own.length === 0) return []
    const types = own.every(({ type }) => type)
    return [`import ${types ? 'type ' : ''}{ ${own.map(({ name, type }) => (type && !types ? `type ${name}` : name)).join(', ')} } from '@/api/${file}'`]
  }).join('\n')
}
