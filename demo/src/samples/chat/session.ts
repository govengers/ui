// Who is signed in, for the pieces that ask the connection: the search keeps the last picks per person.
// The rows of the application live in state.ts; nothing else is read from this world.
import { worldOf } from '../../fake/world'
import { me, people } from './data/people'

interface Tables { people: { id: string; name: string }[] }

export const session = worldOf<Tables>().define({
  name: 'loftbell',
  seed: () => ({ people: people.map(({ id, name }) => ({ id, name })) }),
  user: { table: 'people', id: me },
  keep: ['people'],
  tables: { people: { fields: { name: 'string' }, sort: ['name'] } },
  reads: {},
  calls: {},
})
