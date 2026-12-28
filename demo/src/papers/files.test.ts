// What the demos say about their files is true: a reader who saves one gets what stood there.
import { expect, test } from 'bun:test'
import { statSync } from 'node:fs'
import { afterPhoto, beforePhoto, benchPhoto, offerFile, profileFile, sillPhoto } from './files'

test('the sizes are those of the files', () => {
  const places = new Map([[offerFile, 'offer-2214.pdf'], [profileFile, 'profile-1905-rev-C.dxf'], ...[beforePhoto, sillPhoto, benchPhoto, afterPhoto].map((photo) => [photo, `photos/${photo.name}`] as const)] as [{ size: number }, string][])
  for (const [file, place] of places) expect([place, file.size]).toEqual([place, statSync(`${import.meta.dir}/${place}`).size])
})
