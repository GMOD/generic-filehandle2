import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { RemoteFile } from '../src/index.ts'
import {
  capturingMockFetch,
  constantMockFetch,
  createResponse,
  invalidByteRanges,
  rangeMockFetch,
  toString,
  wholeFileMockFetch,
} from './helpers.ts'

import type { FilehandleOptions } from '../src/index.ts'

// Mock implementation for fetch
let mockFetch: (input: RequestInfo, init?: RequestInit) => Promise<Response>

beforeEach(() => {
  // Reset the mock fetch implementation before each test
  mockFetch = vi.fn().mockImplementation((url: string) => {
    throw new Error(`Unhandled fetch request to ${url}`)
  })
})

afterEach(() => {
  vi.resetAllMocks()
})

test('reads file', async () => {
  mockFetch = wholeFileMockFetch()
  const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
  const b = await f.readFile()
  expect(toString(b)).toEqual('testing\n')
})

test('reads file with response buffer method disabled', async () => {
  // createResponse has no .bytes(), so this exercises the arrayBuffer fallback
  mockFetch = wholeFileMockFetch()
  const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
  const b = await f.readFile()
  expect(toString(b)).toEqual('testing\n')
})

test('reads file with encoding', async () => {
  mockFetch = wholeFileMockFetch()
  const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
  const fileText = await f.readFile('utf8')
  expect(fileText).toEqual('testing\n')
  const fileText2 = await f.readFile({ encoding: 'utf8' })
  expect(fileText2).toEqual('testing\n')
  // node's readFile takes either spelling, so LocalFile does; the other
  // handles have to agree or the encoding depends on which one you hold
  expect(await f.readFile('utf-8')).toEqual('testing\n')

  // @ts-expect-error passing invalid encoding to test runtime error
  await expect(f.readFile('fakeEncoding')).rejects.toThrow(
    /unsupported encoding/,
  )
})

test('an unsupported encoding is refused without a request', async () => {
  const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
  await expect(f.readFile('latin1')).rejects.toThrow(
    'unsupported encoding: latin1',
  )
  expect(mockFetch).not.toHaveBeenCalled()
})

test('reads remote partially', async () => {
  mockFetch = rangeMockFetch()
  const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
  const buf = await f.read(3, 0)
  expect(toString(buf)).toEqual('tes')
})

test('reads remote clipped at the end', async () => {
  mockFetch = rangeMockFetch()
  const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
  const buf = await f.read(3, 6)
  expect(toString(buf).replace('\0', '')).toEqual('g\n')
})

test("a caller's own Range header does not double up with ours", async () => {
  const { fetch, inits } = capturingMockFetch(() => createResponse('tes', 206))
  const f = new RemoteFile('http://fakehost/test.txt', {
    fetch,
    headers: { Range: 'bytes=0-100', Authorization: 'Basic abc' },
  })
  await f.read(3, 0)
  // two spellings of the same header become one comma-joined multi-range
  // request; only the range this read asked for survives
  const headers = inits[0]?.headers
  expect(headers).toMatchObject({ range: 'bytes=0-2' })
  expect(headers).not.toHaveProperty('Range')
  // and every other header keeps the casing the caller wrote
  expect(headers).toMatchObject({ Authorization: 'Basic abc' })
})

test('a per-call header replaces the constructor header it respells', async () => {
  const { fetch, inits } = capturingMockFetch(() => createResponse('tes', 206))
  const f = new RemoteFile('http://fakehost/test.txt', {
    fetch,
    headers: { Authorization: 'Bearer old' },
  })
  await f.read(3, 0, { headers: { authorization: 'Bearer new' } })
  // left as two keys, fetch joins them into "Bearer old, Bearer new"
  expect(inits[0]?.headers).toEqual({
    authorization: 'Bearer new',
    range: 'bytes=0-2',
  })
})

test('throws error', async () => {
  mockFetch = constantMockFetch('', 500)
  const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
  const res = f.read(10, 0)
  await expect(res).rejects.toThrow(/HTTP 500/)
})

test('throws error if file missing', async () => {
  mockFetch = constantMockFetch('Not Found', 404)
  const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
  const res = f.read(10, 0)
  await expect(res).rejects.toThrow(/HTTP 404/)
})

test.each(invalidByteRanges)(
  'rejects an invalid length %s or position %s',
  async (length, position) => {
    const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
    await expect(f.read(length, position)).rejects.toThrow(
      /invalid length or position/,
    )
  },
)

test('zero read', async () => {
  mockFetch = rangeMockFetch()
  const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
  const buf = toString(await f.read(0, 0))
  expect(buf).toBe('')
})

test('stat', async () => {
  mockFetch = rangeMockFetch()
  const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
  const stat = await f.stat()
  expect(stat.size).toEqual(8)
})

test('stat falls back to body length when server returns 200 without content-range', async () => {
  mockFetch = constantMockFetch('hello!', 200)
  const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
  const stat = await f.stat()
  expect(stat.size).toEqual(6)
})

test('readFile reports progress for a Response from another implementation', async () => {
  const payload = new TextEncoder().encode('testing\n')
  // what a custom fetch built on node-fetch, or one crossing a realm, hands
  // back: everything a Response has, but not the global Response class
  const foreign = {
    ok: true,
    status: 200,
    headers: { get: (n: string) => (n === 'content-length' ? '8' : null) },
    body: new Response(payload).body,
    text: () => Promise.resolve('testing\n'),
    arrayBuffer: () => Promise.resolve(payload.buffer),
  }
  mockFetch = vi.fn().mockImplementation(() => Promise.resolve(foreign))

  const ticks: number[] = []
  const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
  const b = await f.readFile({
    onProgress: received => {
      ticks.push(received)
    },
  })

  expect(toString(b)).toEqual('testing\n')
  expect(ticks).toEqual([0, payload.byteLength])
})

test('readFile reports streaming download progress', async () => {
  const payload = new TextEncoder().encode('testing\n')
  mockFetch = vi.fn().mockImplementation(() =>
    Promise.resolve(
      new Response(payload, {
        status: 200,
        headers: { 'content-length': `${payload.byteLength}` },
      }),
    ),
  )

  const ticks: [number, number | undefined][] = []
  const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
  const b = await f.readFile({
    onProgress: (received, total) => {
      ticks.push([received, total])
    },
  })

  expect(toString(b)).toEqual('testing\n')
  // starts at 0 with the known total, ends fully received
  expect(ticks[0]).toEqual([0, payload.byteLength])
  expect(ticks.at(-1)).toEqual([payload.byteLength, payload.byteLength])
})

test('read reports progress, falling back to a final tick without a stream', async () => {
  mockFetch = rangeMockFetch()
  const ticks: [number, number | undefined][] = []
  const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
  const b = await f.read(8, 0, {
    onProgress: (received, total) => {
      ticks.push([received, total])
    },
  })

  expect(toString(b)).toEqual('testing\n')
  // mocked response has no streamable body, so we still get a completion tick
  expect(ticks.at(-1)?.[0]).toEqual(8)
})

test('readFile progress grows past an understated content-length', async () => {
  const payload = new TextEncoder().encode('testing\n')
  mockFetch = vi.fn().mockImplementation(() =>
    // content-length understates the actual body (mimics gzip transfer-encoding
    // where the header is the compressed size)
    Promise.resolve(
      new Response(payload, {
        status: 200,
        headers: { 'content-length': '2' },
      }),
    ),
  )

  const ticks: [number, number | undefined][] = []
  const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
  const b = await f.readFile({
    onProgress: (received, total) => {
      ticks.push([received, total])
    },
  })

  expect(toString(b)).toEqual('testing\n')
  expect(ticks.at(-1)?.[0]).toEqual(payload.byteLength)
})

test('readFile progress tolerates a malformed content-length', async () => {
  const payload = new TextEncoder().encode('testing\n')
  mockFetch = vi.fn().mockImplementation(() =>
    Promise.resolve(
      new Response(payload, {
        status: 200,
        headers: { 'content-length': 'not-a-number' },
      }),
    ),
  )

  const ticks: [number, number | undefined][] = []
  const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
  const b = await f.readFile({
    onProgress: (received, total) => {
      ticks.push([received, total])
    },
  })

  expect(toString(b)).toEqual('testing\n')
  // an unusable header means no total to report, never a NaN one
  expect(ticks.every(([, total]) => total === undefined || !isNaN(total))).toBe(
    true,
  )
  expect(ticks.at(-1)?.[0]).toEqual(payload.byteLength)
})

test('overrides can set fetch params that the defaults would clobber', async () => {
  const { fetch, inits } = capturingMockFetch(() =>
    createResponse('hello', 206, { 'content-range': 'bytes 0-4/5' }),
  )

  const f = new RemoteFile('http://fakehost/test.txt', {
    fetch,
    overrides: { mode: 'no-cors', redirect: 'manual', credentials: 'include' },
  })
  await f.read(5, 0)

  expect(inits[0]?.mode).toBe('no-cors')
  expect(inits[0]?.redirect).toBe('manual')
  expect(inits[0]?.credentials).toBe('include')
  // still defaulted when the caller didn't ask for anything else
  expect(inits[0]?.method).toBe('GET')
})

test('signal is taken from the constructor, per-call opts, or overrides', async () => {
  const { fetch, inits } = capturingMockFetch(() =>
    createResponse('hello', 206, { 'content-range': 'bytes 0-4/5' }),
  )

  const viaOverrides = new AbortController()
  const f1 = new RemoteFile('http://fakehost/test.txt', {
    fetch,
    overrides: { signal: viaOverrides.signal },
  })
  await f1.read(5, 0)
  expect(inits[0]?.signal).toBe(viaOverrides.signal)

  const viaConstructor = new AbortController()
  const f2 = new RemoteFile('http://fakehost/test.txt', {
    fetch,
    signal: viaConstructor.signal,
  })
  await f2.read(5, 0)
  expect(inits[1]?.signal).toBe(viaConstructor.signal)

  // a per-call signal wins over both
  const viaCall = new AbortController()
  await f2.read(5, 0, { signal: viaCall.signal })
  expect(inits[2]?.signal).toBe(viaCall.signal)
})

test('read does not retain the whole body when the server ignores range', async () => {
  mockFetch = constantMockFetch(new Uint8Array(100_000), 200)

  const f = new RemoteFile('http://fakehost/big.bin', { fetch: mockFetch })
  const buf = await f.read(10, 0)

  expect(buf.byteLength).toBe(10)
  // a subarray view here would keep all 100kb alive for as long as the caller
  // holds these 10 bytes
  expect(buf.buffer.byteLength).toBe(10)
})

test('readFile records the size so a later stat does not refetch', async () => {
  mockFetch = constantMockFetch('hello!', 200)

  const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
  await f.readFile()
  const stat = await f.stat()

  expect(stat.size).toEqual(6)
  expect(mockFetch).toHaveBeenCalledTimes(1)
})

test('concurrent stat calls share a single request', async () => {
  mockFetch = constantMockFetch('hello!', 206, {
    'content-range': 'bytes 0-5/6',
  })

  const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
  const [a, b] = await Promise.all([f.stat(), f.stat()])

  expect(a.size).toEqual(6)
  expect(b.size).toEqual(6)
  expect(mockFetch).toHaveBeenCalledTimes(1)
})

test('a failed stat probe does not poison later stat calls', async () => {
  mockFetch = vi
    .fn()
    .mockImplementationOnce(() => createResponse('', 500))
    .mockImplementation(() => createResponse('hello!', 200))

  const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
  await expect(f.stat()).rejects.toThrow(/HTTP 500/)
  expect((await f.stat()).size).toEqual(6)
})

test('readFile reports progress when it decodes text', async () => {
  // a BOM, and a chunk boundary inside the two-byte é, both of which
  // Response.text() handles
  const body = new TextEncoder().encode('\uFEFFcafé au lait')
  const fetch = () =>
    Promise.resolve(
      new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(body.slice(0, 7))
            controller.enqueue(body.slice(7))
            controller.close()
          },
        }),
        { headers: { 'content-length': `${body.length}` } },
      ),
    )
  const ticks: [number, number | undefined][] = []
  const f = new RemoteFile('http://fakehost/test.txt', { fetch })
  const text = await f.readFile({
    encoding: 'utf8',
    onProgress: (received, total) => {
      ticks.push([received, total])
    },
  })
  expect(text).toBe('café au lait')
  expect(ticks[0]).toEqual([0, body.length])
  expect(ticks.at(-1)).toEqual([body.length, body.length])
})

test('readFile decodes text from a response whose body is not a web stream', async () => {
  const bytes = new TextEncoder().encode('testing')
  // what node-fetch returns: a node stream, which has no getReader
  const foreign = {
    ok: true,
    status: 200,
    headers: new Headers({ 'content-length': '7' }),
    body: { pipe: () => undefined },
    arrayBuffer: () => Promise.resolve(bytes.buffer),
  }
  mockFetch = vi.fn().mockResolvedValue(foreign)
  const received: number[] = []
  const f = new RemoteFile('http://fakehost/test.txt', { fetch: mockFetch })
  const text = await f.readFile({
    encoding: 'utf8',
    onProgress: n => {
      received.push(n)
    },
  })
  expect(text).toBe('testing')
  expect(received).toEqual([7])
})

test('fetch and per-call options are typed only where they have an effect', async () => {
  const fetch = () => Promise.resolve(new Response('abc'))
  const f = new RemoteFile('http://fakehost/test.txt', { fetch })
  // @ts-expect-error fetch belongs to the constructor
  await f.read(1, 0, { fetch })
  // @ts-expect-error fetch belongs to the constructor
  await f.readFile({ fetch })
  // the type a subclass may give its own constructor's options
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  const opts: FilehandleOptions = { fetch }
  new RemoteFile('http://fakehost/test.txt', opts)
  // @ts-expect-error onProgress belongs to a call
  new RemoteFile('http://fakehost/test.txt', { onProgress: () => undefined })
  // @ts-expect-error encoding belongs to a call
  new RemoteFile('http://fakehost/test.txt', { encoding: 'utf8' })
})
