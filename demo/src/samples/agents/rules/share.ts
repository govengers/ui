/** Divides a whole number by weights so that the parts are whole and add up to it again (largest remainder). */
export function share(total: number, weights: readonly number[]): number[] {
  const sum = weights.reduce((all, weight) => all + weight, 0)
  if (sum === 0) return weights.map(() => 0)
  const exact = weights.map((weight) => (total * weight) / sum)
  const parts = exact.map(Math.floor)
  const order = exact.map((value, at) => [value - Math.floor(value), at] as const).sort((left, right) => right[0] - left[0] || left[1] - right[1])
  for (let left = total - parts.reduce((all, part) => all + part, 0), turn = 0; left > 0; left--, turn++) parts[order[turn]![1]]! += 1
  return parts
}
