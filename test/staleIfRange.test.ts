import { expect, test } from 'vitest'

import { RemoteFile } from '../src/index.ts'
import { capturingMockFetch, createResponse, toString } from './helpers.ts'

const CONTENTS = 'abcdefghijklmnopqrstuvwxyz'
const url = 'http://fakehost/test.txt'

function rangeOf(init: RequestInit) {
  const [start = 0, end = 0] =
    /bytes=(\d+)-(\d+)/
      .exec(new Headers(init.headers).get('range') ?? '')
      ?.slice(1)
      .map(Number) ?? []
  return [start, end] as const
}

// a server that answers 200 with the whole file until asked past the cache,
// as one does when the browser sends If-Range with a replaced file's validator
function staleCacheServer() {
  return capturingMockFetch((_url, init) => {
    if (init.cache === 'reload' && new Headers(init.headers).has('range')) {
      const [start, end] = rangeOf(init)
      return createResponse(CONTENTS.slice(start, end + 1), 206, {
        'content-range': `bytes ${start}-${end}/${CONTENTS.length}`,
      })
    }
    return createResponse(CONTENTS, 200)
  })
}

test('a range read answered with the whole file is asked again past the cache', async () => {
  const { fetch, inits } = staleCacheServer()
  const file = new RemoteFile(url, { fetch })
  expect(toString(await file.read(5, 3))).toEqual('defgh')
  expect(inits.map(i => i.cache)).toEqual(['no-cache', 'reload'])
  expect(inits.map(rangeOf)).toEqual([
    [3, 7],
    [3, 7],
  ])
  expect(await file.stat()).toEqual({ size: CONTENTS.length })
})

test('a read at offset 0 gets its range, not the whole file', async () => {
  const { fetch, inits } = staleCacheServer()
  const file = new RemoteFile(url, { fetch })
  expect(toString(await file.read(4, 0))).toEqual('abcd')
  expect(inits).toHaveLength(2)
})

test('a subclass calling fetch with a Headers range gets the retry', async () => {
  const { fetch } = staleCacheServer()
  const file = new RemoteFile(url, { fetch })
  const res = await file.fetch(url, {
    headers: new Headers({ range: 'bytes=10-12' }),
  })
  expect(res.status).toEqual(206)
})

test('a request already past the cache is not asked twice', async () => {
  for (const cache of ['reload', 'no-store'] as const) {
    const { fetch, inits } = capturingMockFetch(() =>
      createResponse(CONTENTS, 200),
    )
    const file = new RemoteFile(url, { fetch, overrides: { cache } })
    expect(toString(await file.read(4, 0))).toEqual('abcd')
    expect(inits).toHaveLength(1)
  }
})

test('a whole-file read answered 200 is not asked twice', async () => {
  const { fetch, inits } = staleCacheServer()
  const file = new RemoteFile(url, { fetch })
  expect(await file.readFile('utf8')).toEqual(CONTENTS)
  expect(inits).toHaveLength(1)
})

test('a server that ignores ranges costs one extra request per handle', async () => {
  const { fetch, inits } = capturingMockFetch(() =>
    createResponse(CONTENTS, 200),
  )
  const file = new RemoteFile(url, { fetch })
  expect(toString(await file.read(4, 0))).toEqual('abcd')
  expect(toString(await file.read(4, 0))).toEqual('abcd')
  expect(inits.map(i => i.cache)).toEqual(['no-cache', 'reload', 'no-cache'])
})

test('requests revalidate with the server unless overrides say otherwise', async () => {
  const { fetch, inits } = capturingMockFetch(() => createResponse('abc', 200))
  await new RemoteFile(url, { fetch }).readFile()
  await new RemoteFile(url, {
    fetch,
    overrides: { cache: 'force-cache' },
  }).readFile()
  expect(inits.map(i => i.cache)).toEqual(['no-cache', 'force-cache'])
})
