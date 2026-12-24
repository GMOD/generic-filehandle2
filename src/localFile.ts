import { open, readFile, stat } from 'fs/promises'

import { assertByteRange } from './util.ts'

import type {
  BufferEncoding,
  FilehandleOptions,
  GenericFilehandle,
  ReadFileOptions,
  ReadFileTextOptions,
  Stats,
} from './filehandle.ts'
import type { FileHandle } from 'fs/promises'

export interface LocalFileOptions {
  /** Keep the file descriptor open between reads. Default true. See docs/local-files.md */
  cacheFd?: boolean
  /** Close a held descriptor after this many idle milliseconds. Default 30s; `0` keeps it until `close()` */
  fdIdleTimeoutMs?: number
}

function isUnrefable(timer: unknown): timer is { unref: () => void } {
  return (
    typeof timer === 'object' &&
    timer !== null &&
    'unref' in timer &&
    typeof timer.unref === 'function'
  )
}

/** Past this, setTimeout fires after 1ms */
const MAX_TIMEOUT_MS = 2 ** 31 - 1

function closeQuietly(fh: FileHandle) {
  return fh.close().catch(() => undefined)
}

function toPlainBytes(buf: Uint8Array<ArrayBuffer>) {
  return buf.byteLength === buf.buffer.byteLength
    ? new Uint8Array(buf.buffer)
    : new Uint8Array(buf)
}

export default class LocalFile implements GenericFilehandle {
  private filename: string

  /** The path this handle reads */
  public get source() {
    return this.filename
  }

  private cacheFd: boolean
  private fdIdleTimeoutMs: number
  private fh: FileHandle | undefined
  private opening: Promise<FileHandle> | undefined
  private idleTimer: ReturnType<typeof setTimeout> | undefined

  public constructor(source: string, opts: LocalFileOptions = {}) {
    this.filename = source
    this.cacheFd = opts.cacheFd ?? true
    this.fdIdleTimeoutMs = Math.min(
      opts.fdIdleTimeoutMs ?? 30_000,
      MAX_TIMEOUT_MS,
    )
  }

  private touch() {
    if (this.fdIdleTimeoutMs <= 0) {
      return
    }
    if (this.idleTimer !== undefined) {
      clearTimeout(this.idleTimer)
    }
    this.idleTimer = setTimeout(() => {
      this.idleTimer = undefined
      void this.dropHandle()
    }, this.fdIdleTimeoutMs)
    if (isUnrefable(this.idleTimer)) {
      this.idleTimer.unref()
    }
  }

  private async handle() {
    if (this.fh) {
      return this.fh
    }
    this.opening ??= open(this.filename, 'r').then(
      fh => {
        this.fh = fh
        this.opening = undefined
        return fh
      },
      (e: unknown) => {
        this.opening = undefined
        throw e
      },
    )
    return this.opening
  }

  private async dropHandle() {
    if (this.idleTimer !== undefined) {
      clearTimeout(this.idleTimer)
      this.idleTimer = undefined
    }
    const fh = this.fh ?? (await this.opening?.catch(() => undefined))
    this.fh = undefined
    if (fh) {
      await closeQuietly(fh)
    }
  }

  public async read(
    length: number,
    position = 0,
    opts: FilehandleOptions = {},
  ): Promise<Uint8Array<ArrayBuffer>> {
    assertByteRange(length, position)
    if (length === 0) {
      return new Uint8Array(0)
    }
    opts.signal?.throwIfAborted()
    if (!this.cacheFd) {
      return this.readWithOwnHandle(length, position, opts)
    }
    for (let attempt = 0; ; attempt++) {
      const fh = await this.handle()
      try {
        const bytes = await this.readFrom(fh, length, position, opts)
        this.touch()
        return bytes
      } catch (e) {
        if (this.fh === fh) {
          await this.dropHandle()
        }
        if (attempt > 0 || opts.signal?.aborted) {
          throw e
        }
      }
    }
  }

  private async readFrom(
    fh: FileHandle,
    length: number,
    position: number,
    opts: FilehandleOptions,
  ) {
    const arr = new Uint8Array(length)
    const { bytesRead } = await fh.read(arr, 0, length, position)
    opts.signal?.throwIfAborted()
    return bytesRead === length ? arr : arr.slice(0, bytesRead)
  }

  private async readWithOwnHandle(
    length: number,
    position: number,
    opts: FilehandleOptions,
  ) {
    let fd
    try {
      fd = await open(this.filename, 'r')
      return await this.readFrom(fd, length, position, opts)
    } finally {
      if (fd) {
        await closeQuietly(fd)
      }
    }
  }

  public async readFile(
    options?: ReadFileOptions,
  ): Promise<Uint8Array<ArrayBuffer>>
  public async readFile(options: ReadFileTextOptions): Promise<string>
  public async readFile(
    options?: FilehandleOptions | BufferEncoding,
  ): Promise<Uint8Array<ArrayBuffer> | string> {
    const body = await readFile(this.filename, options)
    return typeof body === 'string' ? body : toPlainBytes(body)
  }

  public async stat(): Promise<Stats> {
    return stat(this.filename)
  }

  /** Release the held descriptor; a later read reopens the file */
  public async close(): Promise<void> {
    await this.dropHandle()
  }
}
