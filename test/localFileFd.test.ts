import { beforeEach, expect, test, vi } from 'vitest'

import { LocalFile } from '../src/index.ts'
import { toString } from './helpers.ts'

import type * as fsPromises from 'fs/promises'
import type { FileHandle } from 'fs/promises'

const FIXTURE = require.resolve('./data/test.txt')

interface Opened {
  fh: FileHandle
  closed: boolean
}

// Every descriptor LocalFile opens, and whether it was closed: the tests
// observe real descriptors rather than the class's private fields
const opened: Opened[] = []

let beforeRead: ((entry: Opened, position: number) => Promise<void>) | undefined

vi.mock('fs/promises', async importOriginal => {
  const actual = await importOriginal<typeof fsPromises>()
  return {
    ...actual,
    open: async (...args: Parameters<typeof actual.open>) => {
      const fh = await actual.open(...args)
      const entry: Opened = { fh, closed: false }
      const close = fh.close.bind(fh)
      fh.close = () => {
        entry.closed = true
        return close()
      }
      opened.push(entry)
      const read = fh.read.bind(fh)
      Object.defineProperty(fh, 'read', {
        value: async (
          buffer: Uint8Array,
          offset: number,
          length: number,
          position: number,
        ) => {
          await beforeRead?.(entry, position)
          return read(buffer, offset, length, position)
        },
      })
      return fh
    },
  }
})

beforeEach(() => {
  opened.length = 0
  beforeRead = undefined
})

const held = () => opened.filter(entry => !entry.closed)

// closes the held descriptor behind LocalFile's back, the Samba/NFS hazard that
// cannot be provoked from outside on a local disk
async function killHandle() {
  const [entry] = held()
  if (!entry) {
    throw new Error('expected a held descriptor to kill')
  }
  await entry.fh.close()
}

test('a held descriptor gives the same bytes as opening per read', async () => {
  const cached = new LocalFile(FIXTURE)
  const perRead = new LocalFile(FIXTURE, { cacheFd: false })
  const cases: [number, number][] = [
    [3, 0],
    [2, 6],
    [8, 0],
    [100, 0],
  ]
  for (const [len, pos] of cases) {
    const a = await cached.read(len, pos)
    const b = await perRead.read(len, pos)
    expect(toString(a)).toEqual(toString(b))
  }
  await cached.close()
})

test('cacheFd: false restores open-per-read', async () => {
  const file = new LocalFile(FIXTURE, { cacheFd: false })
  expect(toString(await file.read(3, 0))).toEqual('tes')
  // nothing is retained between reads
  expect(opened).toHaveLength(1)
  expect(held()).toHaveLength(0)
})

test('a stale descriptor is reopened rather than surfacing as an error', async () => {
  // The Samba/NFS hazard: EBADF/ESTALE on a descriptor held across reads.
  const file = new LocalFile(FIXTURE)
  expect(toString(await file.read(3, 0))).toEqual('tes')
  await killHandle()
  expect(toString(await file.read(3, 0))).toEqual('tes')
  expect(opened).toHaveLength(2)
  await file.close()
})

test('concurrent reads failing one by one on a stale descriptor all recover', async () => {
  const file = new LocalFile(FIXTURE)
  await file.read(1, 0)
  const stale = opened[0]
  beforeRead = async (entry, position) => {
    await new Promise(r => setTimeout(r, position * 5))
    if (entry === stale) {
      throw Object.assign(new Error('stale descriptor'), { code: 'EBADF' })
    }
  }
  const reads = [0, 1, 2, 3, 4].map(position => file.read(1, position))
  const results = await Promise.all(reads)
  expect(results.map(r => toString(r))).toEqual(['t', 'e', 's', 't', 'i'])
  expect(opened).toHaveLength(2)
  await file.close()
})

test('repeated descriptor death is survivable', async () => {
  const file = new LocalFile(FIXTURE)
  for (let i = 0; i < 5; i++) {
    expect(toString(await file.read(3, 0))).toEqual('tes')
    await killHandle()
  }
  expect(toString(await file.read(3, 0))).toEqual('tes')
  await file.close()
})

test('a genuinely unreadable file still throws its real error', async () => {
  // the retry must not turn a real failure into an infinite reopen loop, nor
  // mask the errno the caller needs
  const file = new LocalFile('/nonexistent/nope.txt')
  await expect(file.read(10, 0)).rejects.toThrow(
    expect.objectContaining({ code: 'ENOENT' }),
  )
})

test('concurrent reads share a single open()', async () => {
  const file = new LocalFile(FIXTURE)
  // Fire six reads without awaiting, the way an indexed reader does: they must
  // share one open rather than race six.
  const reads = [
    file.read(3, 0),
    file.read(2, 6),
    file.read(8, 0),
    file.read(3, 0),
    file.read(2, 6),
    file.read(1, 1),
  ]
  const results = await Promise.all(reads)
  expect(results.map(r => toString(r))).toEqual([
    'tes',
    'g\n',
    'testing\n',
    'tes',
    'g\n',
    'e',
  ])
  expect(opened).toHaveLength(1)
  await file.close()
})

test('close() releases the descriptor and reading again reopens', async () => {
  const file = new LocalFile(FIXTURE)
  await file.read(3, 0)
  expect(held()).toHaveLength(1)
  await file.close()
  expect(held()).toHaveLength(0)
  // still usable: close is a hint, not a teardown
  expect(toString(await file.read(3, 0))).toEqual('tes')
  await file.close()
})

test('close() during an in-flight open does not leave a descriptor held', async () => {
  const file = new LocalFile(FIXTURE)
  const read = file.read(3, 0)
  // close before the open settles: waiting it out is the only way to close the
  // descriptor it is about to install, and a caller that has closed and dropped
  // the object never calls again to clean it up
  await file.close()
  expect(opened[0]?.closed).toBe(true)
  // the read itself survives: it reopens, which is what a dead descriptor
  // always costs here
  expect(toString(await read)).toEqual('tes')
  await file.close()
})

test('read honors an aborted signal', async () => {
  const file = new LocalFile(FIXTURE)
  const controller = new AbortController()
  controller.abort()
  await expect(file.read(3, 0, { signal: controller.signal })).rejects.toThrow()
  // a zero-length read is answered before the signal check, as elsewhere
  expect((await file.read(0, 0, { signal: controller.signal })).length).toBe(0)
  await file.close()
})

test('an aborted read does not reopen and retry', async () => {
  // The retry exists for stale descriptors. A cancellation must not spend a
  // reopen and a second read on its way to throwing.
  const file = new LocalFile(FIXTURE)
  await file.read(3, 0)
  const controller = new AbortController()
  const reading = file.read(3, 0, { signal: controller.signal })
  controller.abort()
  await expect(reading).rejects.toThrow()
  // the descriptor was dropped rather than reopened behind a second attempt
  expect(opened).toHaveLength(1)
  expect(held()).toHaveLength(0)
  await file.close()
})

test('the idle timer releases a descriptor nothing is reading', async () => {
  const file = new LocalFile(FIXTURE, { fdIdleTimeoutMs: 20 })
  await file.read(3, 0)
  expect(held()).toHaveLength(1)
  await new Promise(r => setTimeout(r, 60))
  expect(held()).toHaveLength(0)
  // and the file still works afterwards
  expect(toString(await file.read(3, 0))).toEqual('tes')
  await file.close()
})

test('reads keep the descriptor alive; the clock is since the last read', async () => {
  const file = new LocalFile(FIXTURE, { fdIdleTimeoutMs: 60 })
  for (let i = 0; i < 5; i++) {
    await new Promise(r => setTimeout(r, 20))
    await file.read(3, 0)
    expect(held()).toHaveLength(1)
  }
  expect(opened).toHaveLength(1)
  await file.close()
})

test('fdIdleTimeoutMs: 0 holds the descriptor until close', async () => {
  const file = new LocalFile(FIXTURE, { fdIdleTimeoutMs: 0 })
  await file.read(3, 0)
  await new Promise(r => setTimeout(r, 50))
  expect(held()).toHaveLength(1)
  await file.close()
  expect(held()).toHaveLength(0)
})

test('an fdIdleTimeoutMs past what setTimeout holds is not taken for 1ms', async () => {
  const file = new LocalFile(FIXTURE, { fdIdleTimeoutMs: Infinity })
  await file.read(3, 0)
  await new Promise(r => setTimeout(r, 50))
  expect(held()).toHaveLength(1)
  await file.close()
})

// Electron's renderer, and anything else that resolves the node entry while
// keeping DOM timers: `fs/promises` is real so this is the right class, but
// `setTimeout` returns a number, which has no `unref`. Reaching for it threw
// out of the read itself — in JBrowse Desktop that surfaced as a text search
// adapter failing, with nothing naming a timer.
test('a read succeeds where setTimeout returns a number, as in a DOM context', async () => {
  const realSetTimeout = globalThis.setTimeout
  const timers: ReturnType<typeof realSetTimeout>[] = []
  // the DOM signature: an opaque numeric handle, no unref. defineProperty,
  // because node's typings rule out a setTimeout that returns a number
  Object.defineProperty(globalThis, 'setTimeout', {
    configurable: true,
    writable: true,
    value: (fn: () => void, ms?: number) => {
      timers.push(realSetTimeout(fn, ms))
      return timers.length
    },
  })
  try {
    const file = new LocalFile(FIXTURE)
    expect(toString(await file.read(3, 0))).toEqual('tes')
    // and the second read, which is the one that clears the previous timer
    expect(toString(await file.read(2, 4))).toEqual('in')
    await file.close()
  } finally {
    globalThis.setTimeout = realSetTimeout
    for (const t of timers) {
      clearTimeout(t)
    }
  }
})
