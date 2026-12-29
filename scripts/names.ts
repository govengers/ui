// Which names a piece of code takes from around it: no members, no keys, none that it declares
// itself. Works on the syntax tree Vue's compiler makes of a script and of the expressions in a template.

type Tree = { type: string; [key: string]: unknown }
const isTree = (value: unknown): value is Tree => typeof value === 'object' && value !== null && typeof (value as Tree).type === 'string'

/** What a pattern declares: `{ rows: all, ...rest }` is `all` and `rest`. */
export function declared(pattern: unknown): string[] {
  if (Array.isArray(pattern)) return pattern.flatMap(declared)
  if (!isTree(pattern)) return []
  switch (pattern.type) {
    case 'Identifier': return [String(pattern['name'])]
    case 'ObjectPattern': return declared(pattern['properties'])
    case 'ObjectProperty': return declared(pattern['value'])
    case 'ArrayPattern': return declared(pattern['elements'])
    case 'AssignmentPattern': return declared(pattern['left'])
    case 'RestElement': return declared(pattern['argument'])
    case 'VariableDeclaration': return declared(pattern['declarations'])
    case 'VariableDeclarator': case 'FunctionDeclaration': case 'ClassDeclaration': return declared(pattern['id'])
    default: return []
  }
}

/** What a node declares for all it holds: its parameters, the variables of its block, the one of its loop. */
function inside(node: Tree): string[] {
  if (node.type === 'BlockStatement') return declared(node['body'])
  const loop = [node['init'], node['left']].filter(each => isTree(each) && each.type === 'VariableDeclaration')
  return declared([node['params'], node['parameters'], node['param'], loop].flat())
}

const named = new Set(['MemberExpression', 'OptionalMemberExpression'])
const keyed = new Set(['ObjectProperty', 'ObjectMethod', 'ClassMethod', 'ClassProperty', 'TSPropertySignature', 'TSMethodSignature'])

/** What a piece of code gives another value: `done` of `done.value += 1` and of `done = 1`. */
export function written(node: unknown): string[] {
  if (Array.isArray(node)) return node.flatMap(written)
  if (!isTree(node)) return []
  let at = node.type === 'AssignmentExpression' ? node['left'] : node.type === 'UpdateExpression' ? node['argument'] : undefined
  while (isTree(at) && named.has(at.type)) at = at['object']
  return [...(isTree(at) && at.type === 'Identifier' ? [String(at['name'])] : []), ...Object.entries(node).filter(([key]) => key !== 'loc').flatMap(([, value]) => written(value))]
}

export function taken(node: unknown, around: ReadonlySet<string> = new Set()): string[] {
  if (Array.isArray(node)) return node.flatMap(each => taken(each, around))
  if (!isTree(node)) return []
  const bound = new Set([...around, ...inside(node)])
  const skip = named.has(node.type) && !node['computed'] ? 'property' : keyed.has(node.type) && !node['computed'] ? 'key' : node.type === 'TSQualifiedName' ? 'right' : ''
  const own = node.type === 'Identifier' && !bound.has(String(node['name'])) ? [String(node['name'])] : []
  return [...own, ...Object.entries(node).filter(([key]) => key !== skip && key !== 'loc' && !key.endsWith('Comments')).flatMap(([, value]) => taken(value, bound))]
}
