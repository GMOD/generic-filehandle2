import { expect, test, vi } from 'vitest'

import { RemoteFile } from '../src/index.ts'
import {
  constantMockFetch,
  rangeMockFetch,
  toString,
  wholeFileMockFetch,
} from './helpers.ts'

import type { FilehandleOptions } from '../src/index.ts'

/**
 * A subclass that serves bytes from memory, which is the shape this seam
 * exists for — a cache holds bytes, and should not have to build a Response
 * for `read` to take apart again.
 */
class MemoryBackedFile extends RemoteFile {
  public fetchBytesCalls: { length: number; position: number }[] = []
  private contents: Uint8Array
  constructor(
    url: string,
    contents: Uint8Array,
    opts?: ConstructorParameters<typeof RemoteFile>[1],
  ) {
    super(url, opts)
    this.contents = contents
  }
  // eslint-disable-next-line @typescript-eslint/require-await
  protected override async fetchBytes(
    length: number,
    position: number,
    _opts: FilehandleOptions,
  ) {
    this.fetchBytesCalls.push({ length, position })
    return this.contents.slice(position, position + length)
  }
}

const CONTENTS = new TextEncoder().encode('abcdefghijklmnopqrstuvwxyz')

test('read() routes through fetchBytes, and an override serves bytes with no fetch', async () => {
  const fetch = vi.fn()
  const file = new MemoryBackedFile('http://fakehost/x', CONTENTS, { fetch })
  const buf = await file.read(5, 3)
  expect(toString(buf)).toEqual('defgh')
  expect(file.fetchBytesCalls).toEqual([{ length: 5, position: 3 }])
  // the whole point: no Response was built, so no fetch happened
  expect(fetch).not.toHaveBeenCalled()
})

test('read() keeps its argument validation in front of the seam', async () => {
  const file = new MemoryBackedFile('http://fakehost/x', CONTENTS)

  // a zero-length read short-circuits without reaching the seam
  expect((await file.read(0, 0)).length).toEqual(0)
  expect(file.fetchBytesCalls).toEqual([])

  // NaN is rejected before the seam too, so an override never sees one
  await expect(file.read(Number.NaN, 0)).rejects.toThrow(TypeError)
  await expect(file.read(10, Number.NaN)).rejects.toThrow(TypeError)
  expect(file.fetchBytesCalls).toEqual([])
})

test('the default fetchBytes still goes through this.fetch, so fetch overrides keep working', async () => {
  // A subclass that wraps fetch rather than fetchBytes is the pre-existing
  // pattern and must be unaffected by the seam existing.
  const seen: string[] = []
  class FetchWrappingFile extends RemoteFile {
    override async fetch(input: RequestInfo, init: RequestInit | undefined) {
      seen.push(String(input))
      return super.fetch(input, init)
    }
  }
  const file = new FetchWrappingFile('http://fakehost/test.txt', {
    fetch: rangeMockFetch(),
  })
  const buf = await file.read(3, 0)
  expect(toString(buf)).toEqual('tes')
  expect(seen).toEqual(['http://fakehost/test.txt'])
})

test('an override receives the caller opts', async () => {
  let received: FilehandleOptions | undefined
  class OptsFile extends RemoteFile {
    // eslint-disable-next-line @typescript-eslint/require-await
    protected override async fetchBytes(
      length: number,
      position: number,
      opts: FilehandleOptions,
    ) {
      received = opts
      return CONTENTS.slice(position, position + length)
    }
  }
  const controller = new AbortController()
  const onProgress = () => undefined
  const file = new OptsFile('http://fakehost/x')
  await file.read(2, 0, { signal: controller.signal, onProgress })
  expect(received?.signal).toBe(controller.signal)
  expect(received?.onProgress).toBe(onProgress)
})

test('stat() still works over an overridden fetchBytes', async () => {
  // stat falls back to read(10, 0), which now lands on the seam
  class SizedFile extends MemoryBackedFile {
    // eslint-disable-next-line @typescript-eslint/require-await
    override async stat() {
      return { size: CONTENTS.length }
    }
  }
  const file = new SizedFile('http://fakehost/x', CONTENTS)
  expect((await file.stat()).size).toEqual(26)
})

/** A subclass that makes the ranged request itself, the way a cache's miss does. */
class OwnRequestFile extends RemoteFile {
  protected override async fetchBytes(
    length: number,
    position: number,
    opts: FilehandleOptions,
  ) {
    const res = await this.fetch(
      this.url,
      this.buildRequest(opts, {
        range: `bytes=${position}-${position + length - 1}`,
      }),
    )
    return new Uint8Array(await res.arrayBuffer())
  }
}

test('a subclass builds its request the way the base class would', async () => {
  const fetch = rangeMockFetch()
  const file = new OwnRequestFile('http://fakehost/test.txt', {
    fetch,
    headers: { Authorization: 'Basic abc' },
    overrides: { credentials: 'include' },
  })
  expect(toString(await file.read(3, 0))).toEqual('tes')
  expect(fetch).toHaveBeenCalledWith(
    'http://fakehost/test.txt',
    expect.objectContaining({
      credentials: 'include',
      headers: { Authorization: 'Basic abc', range: 'bytes=0-2' },
    }),
  )
})

class BodyWatchingFile extends RemoteFile {
  public events: string[] = []
  protected override async readFileBody(
    ...args: Parameters<RemoteFile['readFileBody']>
  ) {
    this.events.push('body starts')
    try {
      return await super.readFileBody(...args)
    } finally {
      this.events.push('body ends')
    }
  }
}

test('a subclass sees a whole-file body start and end, and only for a response that has one', async () => {
  const file = new BodyWatchingFile('http://fakehost/test.txt', {
    fetch: wholeFileMockFetch(),
  })
  expect(await file.readFile('utf8')).toEqual('testing\n')
  expect(file.events).toEqual(['body starts', 'body ends'])

  const refused = new BodyWatchingFile('http://fakehost/test.txt', {
    fetch: constantMockFetch('', 404),
  })
  await expect(refused.readFile()).rejects.toThrow(/HTTP 404/)
  expect(refused.events).toEqual([])
})

function unreadResponse(status: number, body: object) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(),
    body,
  })
}

test('a response whose body goes unread lets go of it', async () => {
  const cancel = vi.fn().mockResolvedValue(undefined)
  const url = 'http://fakehost/test.txt'

  const refused = new RemoteFile(url, {
    fetch: unreadResponse(500, { cancel }),
  })
  await expect(refused.read(10, 0)).rejects.toThrow(/HTTP 500/)
  await expect(refused.readFile()).rejects.toThrow(/HTTP 500/)

  const pastEnd = new RemoteFile(url, {
    fetch: unreadResponse(416, { cancel }),
  })
  expect(await pastEnd.read(10, 100)).toEqual(new Uint8Array(0))

  // a server that ignores the range at an offset is sending the whole file,
  // once and again past the cache
  const unranged = new RemoteFile(url, {
    fetch: unreadResponse(200, { cancel }),
  })
  await expect(unranged.read(10, 5)).rejects.toThrow(/expected 206/)

  expect(cancel).toHaveBeenCalledTimes(5)
})

test('a body without cancel() does not mask the error status', async () => {
  const file = new RemoteFile('http://fakehost/test.txt', {
    fetch: unreadResponse(500, {}),
  })
  await expect(file.read(10, 0)).rejects.toThrow(/HTTP 500/)
})
