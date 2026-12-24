import { expect, test } from 'vitest'

import { RemoteFile } from '../src/index.ts'
import { constantMockFetch, toString } from './helpers.ts'

const url = 'http://fakehost/test.txt'

function fileAnswering(body: string, contentRange: string) {
  return new RemoteFile(url, {
    fetch: constantMockFetch(body, 206, { 'content-range': contentRange }),
  })
}

test('a 206 for some other range is not returned as the one asked for', async () => {
  const file = fileAnswering('abcde', 'bytes 0-4/26')
  await expect(file.read(5, 10)).rejects.toThrow(
    `${url} answered "bytes 0-4/26" to a request for bytes 10-14`,
  )
})

test('a 206 that stops before the file does is not returned as the end of the file', async () => {
  const file = fileAnswering('abcde', 'bytes 0-4/26')
  await expect(file.read(20, 0)).rejects.toThrow(
    `${url} answered "bytes 0-4/26" to a request for bytes 0-19`,
  )
})

test('a 206 clamped to the end of the file is a short read', async () => {
  const file = fileAnswering('yz', 'bytes 24-25/26')
  expect(toString(await file.read(20, 24))).toEqual('yz')
})

test('a Content-Range with no size, or one that does not parse, is not checked for length', async () => {
  for (const header of ['bytes 0-4/*', '0-4/26', 'bytes=0-4/26']) {
    const file = fileAnswering('abcde', header)
    expect(toString(await file.read(20, 0))).toEqual('abcde')
  }
})
