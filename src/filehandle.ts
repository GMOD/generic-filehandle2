/** Reports bytes downloaded for a single fetch; `total` comes from Content-Length */
export type ProgressCallback = (bytesReceived: number, total?: number) => void

export type BufferEncoding =
  | 'ascii'
  | 'utf8'
  | 'utf-8'
  | 'utf16le'
  | 'utf-16le'
  | 'ucs2'
  | 'ucs-2'
  | 'base64'
  | 'base64url'
  | 'latin1'
  | 'binary'
  | 'hex'

export type Fetcher = (
  input: RequestInfo,
  init?: RequestInit,
) => Promise<Response>

export interface FilehandleOptions {
  signal?: AbortSignal
  headers?: Record<string, string>
  overrides?: Omit<RequestInit, 'headers'>
  encoding?: BufferEncoding
  /** @deprecated Has an effect only in the `RemoteFile` constructor, whose options are {@link RemoteFileOptions} */
  fetch?: Fetcher
  /** Opt-in download progress, which streams the body instead of reading it in one call */
  onProgress?: ProgressCallback
}

/** `read()` options */
export type ReadOptions = Omit<FilehandleOptions, 'fetch'>

/** Second argument of the `RemoteFile` constructor */
export interface RemoteFileOptions extends Pick<
  FilehandleOptions,
  'signal' | 'headers' | 'overrides'
> {
  /** Makes every request, in place of `globalThis.fetch` */
  fetch?: Fetcher
}

export interface Stats {
  size: number
  /** Set by `LocalFile` */
  mtimeMs?: number
  /** Set by `LocalFile` */
  ino?: number
}

/** `readFile()` arguments for the byte-returning call */
export type ReadFileOptions = Omit<ReadOptions, 'encoding'>

/** `readFile()` arguments for the string-returning call */
export type ReadFileTextOptions =
  BufferEncoding | (ReadFileOptions & { encoding: BufferEncoding })

export interface GenericFilehandle {
  /** The URL or path the handle was constructed with, or undefined for a {@link BlobFile} */
  readonly source?: string

  read(
    length: number,
    position: number,
    opts?: ReadOptions,
  ): Promise<Uint8Array<ArrayBuffer>>

  readFile(options?: ReadFileOptions): Promise<Uint8Array<ArrayBuffer>>
  readFile(options: ReadFileTextOptions): Promise<string>
  stat(): Promise<Stats>
  close(): Promise<void>
}
