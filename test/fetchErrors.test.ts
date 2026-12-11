import { expect, test, vi } from 'vitest'

import { RemoteFile } from '../src/index.ts'

const URL = 'http://fakehost/test.txt'

class AuthNeededError extends Error {
  name = 'AuthNeededError'
}

test('a network failure is a network error fetching the URL, with the original as its cause', async () => {
  for (const words of [
    'fetch failed',
    'Failed to fetch',
    'NetworkError when attempting to fetch resource.',
    'Load failed',
  ]) {
    const failure = new TypeError(words)
    const f = new RemoteFile(URL, {
      fetch: vi.fn().mockRejectedValue(failure),
    })
    await expect(f.read(10, 0)).rejects.toMatchObject({
      message: `Network error fetching ${URL}`,
      cause: failure,
    })
  }
})

test('a network error names the URL of a Request too', async () => {
  const f = new RemoteFile(URL, {
    fetch: vi.fn().mockRejectedValue(new TypeError('fetch failed')),
  })
  await expect(f.fetch(new Request(URL))).rejects.toThrow(
    `Network error fetching ${URL}`,
  )
})

test('without a fetch option, the global fetch at the time of the read is used', async () => {
  const f = new RemoteFile(URL)
  const fetch = vi.fn().mockRejectedValue(new AuthNeededError('stubbed'))
  vi.stubGlobal('fetch', fetch)
  try {
    await expect(f.read(10, 0)).rejects.toThrow('stubbed')
    expect(fetch).toHaveBeenCalledOnce()
  } finally {
    vi.unstubAllGlobals()
  }
})

test('an error the fetch implementation throws reaches the caller as thrown', async () => {
  const thrown = new AuthNeededError('needs a login')
  const f = new RemoteFile(URL, { fetch: vi.fn().mockRejectedValue(thrown) })
  await expect(f.read(10, 0)).rejects.toBe(thrown)
  await expect(f.readFile()).rejects.toBe(thrown)
  await expect(f.stat()).rejects.toBe(thrown)
})

test("an abort reaches the caller as the signal's own reason", async () => {
  const fetch = (_url: RequestInfo, init?: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
        reject(init.signal?.reason)
      })
    })
  const f = new RemoteFile(URL, { fetch })

  const plain = new AbortController()
  const plainRead = f.read(10, 0, { signal: plain.signal })
  plain.abort()
  await expect(plainRead).rejects.toBe(plain.signal.reason)
  expect(plain.signal.reason).toMatchObject({ name: 'AbortError' })

  const reasoned = new AbortController()
  const reason = new Error('superseded by a newer view')
  const reasonedRead = f.read(10, 0, { signal: reasoned.signal })
  reasoned.abort(reason)
  await expect(reasonedRead).rejects.toBe(reason)
})

test('a fetch that reports its cancellation as a TypeError is not dressed up as a network failure', async () => {
  const cancelled = new TypeError('cancelled')
  const controller = new AbortController()
  controller.abort()
  const f = new RemoteFile(URL, { fetch: vi.fn().mockRejectedValue(cancelled) })
  await expect(f.read(10, 0, { signal: controller.signal })).rejects.toBe(
    cancelled,
  )
})
