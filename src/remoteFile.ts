import {
  answersAnotherRange,
  assertByteRange,
  parseContentRangeSize,
  readBody,
  splitReadFileOptions,
  toBytes,
  toBytesWithProgress,
} from './util.ts'

import type {
  BufferEncoding,
  Fetcher,
  FilehandleOptions,
  GenericFilehandle,
  ProgressCallback,
  ReadFileOptions,
  ReadFileTextOptions,
  Stats,
} from './filehandle.ts'

function mergeHeaders(...sources: (Record<string, string> | undefined)[]) {
  const merged = new Map<string, [string, string]>()
  for (const source of sources) {
    for (const [name, value] of Object.entries(source ?? {})) {
      merged.set(name.toLowerCase(), [name, value])
    }
  }
  return Object.fromEntries(merged.values())
}

function isCancelable(body: unknown): body is { cancel: () => Promise<void> } {
  return (
    typeof body === 'object' &&
    body !== null &&
    'cancel' in body &&
    typeof body.cancel === 'function'
  )
}

function discardBody(res: Response) {
  const body: unknown = res.body
  if (isCancelable(body)) {
    body.cancel().catch(() => undefined)
  }
}

function isNetworkFailure(e: unknown) {
  return (
    typeof e === 'object' && e !== null && 'name' in e && e.name === 'TypeError'
  )
}

export default class RemoteFile implements GenericFilehandle {
  protected url: string

  /** The URL this handle fetches */
  public get source() {
    return this.url
  }

  private _stat?: Stats
  private statProbe?: Promise<unknown>
  private fetchImplementation: Fetcher
  private baseHeaders: Record<string, string>
  private baseOverrides: Omit<RequestInit, 'headers'>
  private baseSignal?: AbortSignal
  private rangesIgnored = false

  public constructor(source: string, opts: FilehandleOptions = {}) {
    this.url = source
    this.baseHeaders = opts.headers ?? {}
    this.baseOverrides = opts.overrides ?? {}
    this.baseSignal = opts.signal
    this.fetchImplementation =
      opts.fetch ?? ((input, init) => globalThis.fetch(input, init))
  }

  protected buildRequest(
    opts: FilehandleOptions,
    extraHeaders?: Record<string, string>,
  ): RequestInit {
    const signal = opts.signal ?? this.baseSignal
    return {
      method: 'GET',
      redirect: 'follow',
      mode: 'cors',
      cache: 'no-cache',
      ...this.baseOverrides,
      ...opts.overrides,
      headers: mergeHeaders(this.baseHeaders, opts.headers, extraHeaders),
      ...(signal ? { signal } : {}),
    }
  }

  public async fetch(
    input: RequestInfo,
    init?: RequestInit,
  ): Promise<Response> {
    const first = await this.fetchWorkingAroundCorsCache(input, init)
    if (this.mayBeStaleIfRange(first, init)) {
      discardBody(first)
      const again = await this.fetchWorkingAroundCorsCache(input, {
        ...init,
        cache: 'reload',
      })
      this.rangesIgnored = again.status === 200
      return again
    }
    return first
  }

  private mayBeStaleIfRange(res: Response, init?: RequestInit) {
    return (
      res.status === 200 &&
      !this.rangesIgnored &&
      init?.cache !== 'reload' &&
      init?.cache !== 'no-store' &&
      new Headers(init?.headers).has('range')
    )
  }

  private async fetchWorkingAroundCorsCache(
    input: RequestInfo,
    init: RequestInit | undefined,
  ) {
    const url = typeof input === 'string' ? input : input.url
    const wrapError = (e: unknown) =>
      isNetworkFailure(e) && !init?.signal?.aborted
        ? new Error(`Network error fetching ${url}`, { cause: e })
        : e
    try {
      return await this.fetchImplementation(input, init)
    } catch (e) {
      if (`${e}`.includes('Failed to fetch')) {
        console.warn(
          `generic-filehandle: refetching ${url} to attempt to work around chrome CORS header caching bug`,
        )
        try {
          return await this.fetchImplementation(input, {
            ...init,
            cache: 'reload',
          })
        } catch (e) {
          throw wrapError(e)
        }
      } else {
        throw wrapError(e)
      }
    }
  }

  public async read(
    length: number,
    position: number,
    opts: FilehandleOptions = {},
  ): Promise<Uint8Array<ArrayBuffer>> {
    assertByteRange(length, position)
    return length === 0
      ? new Uint8Array(0)
      : this.fetchBytes(length, position, opts)
  }

  /** The bytes for one range. Override to serve bytes some other way, such as from a cache; see docs/api.md */
  protected async fetchBytes(
    length: number,
    position: number,
    opts: FilehandleOptions,
  ): Promise<Uint8Array<ArrayBuffer>> {
    const res = await this.fetch(
      this.url,
      this.buildRequest(opts, {
        range: `bytes=${position}-${position + length - 1}`,
      }),
    )

    if (res.status === 416) {
      discardBody(res)
      return new Uint8Array(0)
    }

    this.checkOk(res)

    if ((res.status === 200 && position === 0) || res.status === 206) {
      const contentRange = res.headers.get('content-range')
      if (
        res.status === 206 &&
        answersAnotherRange(contentRange, length, position)
      ) {
        discardBody(res)
        throw new Error(
          `${this.url} answered "${contentRange}" to a request for bytes ${position}-${position + length - 1}`,
        )
      }
      const size = parseContentRangeSize(contentRange)
      if (size !== undefined) {
        this._stat = { size }
      }

      const resData = opts.onProgress
        ? await toBytesWithProgress(res, opts.onProgress)
        : await toBytes(res)
      if (!this._stat && res.status === 200) {
        this._stat = { size: resData.byteLength }
      }
      return resData.byteLength <= length ? resData : resData.slice(0, length)
    }

    discardBody(res)
    throw new Error(
      res.status === 200
        ? `${this.url} fetch returned status 200, expected 206`
        : `HTTP ${res.status} fetching ${this.url}`,
    )
  }

  private checkOk(res: Response) {
    if (!res.ok) {
      discardBody(res)
      throw new Error(`HTTP ${res.status} fetching ${this.url}`)
    }
  }

  public async readFile(
    options?: ReadFileOptions,
  ): Promise<Uint8Array<ArrayBuffer>>
  public async readFile(options: ReadFileTextOptions): Promise<string>
  public async readFile(
    options?: FilehandleOptions | BufferEncoding,
  ): Promise<Uint8Array<ArrayBuffer> | string> {
    const { encoding, opts } = splitReadFileOptions(options)
    const res = await this.fetch(this.url, this.buildRequest(opts))
    this.checkOk(res)
    const body = await this.readFileBody(res, encoding, opts.onProgress)
    if (res.status === 200 && typeof body !== 'string') {
      this._stat = { size: body.byteLength }
    }
    return body
  }

  /** Reads a whole-file response's body. Override to run code when the body starts and ends */
  protected readFileBody(
    res: Response,
    encoding: BufferEncoding | undefined,
    onProgress?: ProgressCallback,
  ) {
    return readBody(res, encoding, onProgress)
  }

  public async stat(): Promise<Stats> {
    if (!this._stat) {
      this.statProbe ??= this.read(10, 0).finally(() => {
        this.statProbe = undefined
      })
      await this.statProbe
    }
    return this._stat ?? { size: 0 }
  }

  public close(): Promise<void> {
    return Promise.resolve()
  }
}
