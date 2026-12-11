import { expect, test } from 'vitest'

import { testBlobFile, toString } from './helpers.ts'

test('reads whole file', async () => {
  const fileContents = await testBlobFile().readFile()
  expect(toString(fileContents)).toEqual('testing\n')
})
test('reads whole file with encoding', async () => {
  const blobFile = testBlobFile()
  expect(await blobFile.readFile('utf8')).toEqual('testing\n')
  expect(await blobFile.readFile({ encoding: 'utf8' })).toEqual('testing\n')
  expect(await blobFile.readFile('utf-8')).toEqual('testing\n')

  // @ts-expect-error passing invalid encoding to test runtime error
  await expect(blobFile.readFile('fakeEncoding')).rejects.toThrow(
    /unsupported encoding/,
  )
})
test('readFile honors an aborted signal, as read() does', async () => {
  const controller = new AbortController()
  controller.abort()
  await expect(
    testBlobFile().readFile({ signal: controller.signal }),
  ).rejects.toThrow(/abort/i)
})
test('reads file part', async () => {
  const buf = await testBlobFile().read(3, 0)
  expect(toString(buf)).toEqual('tes')
})
test('reads zero length file part', async () => {
  const buf = await testBlobFile().read(0, 0)
  expect(toString(buf)).toEqual('')
})
test('reads file part clipped at end', async () => {
  const buf = await testBlobFile().read(3, 6)
  expect(toString(buf)).toEqual('g\n')
})
test.each([
  [-3, 0],
  [1, -2],
  [1.5, 0],
  [1, 0.5],
  [1, Number.NaN],
  [1, Number.POSITIVE_INFINITY],
  [0, -1],
])('rejects an invalid length %s or position %s', async (length, position) => {
  await expect(testBlobFile().read(length, position)).rejects.toThrow(
    /invalid length or position/,
  )
})
test('gets stat', async () => {
  const s = await testBlobFile().stat()
  expect(s.size).toEqual(8)
})
