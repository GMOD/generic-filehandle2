import {
  assertByteRange,
  readBody,
  splitReadFileOptions,
  toBytes,
} from './util.ts'

import type {
  BufferEncoding,
  FilehandleOptions,
  GenericFilehandle,
  ReadFileOptions,
  ReadFileTextOptions,
  Stats,
} from './filehandle.ts'

/**
 * Reads a `Blob` or `File` handed to the page.
 *
 * Adapted by Robert Buels and Garrett Stevens from the BlobFetchable object in
 * the Dalliance Genome Explorer, which is copyright Thomas Down 2006-2011.
 */
export default class BlobFile implements GenericFilehandle {
  /** Always undefined: a blob has no path or URL */
  public readonly source?: undefined

  private blob: Blob

  public constructor(blob: Blob) {
    this.blob = blob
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
    const bytes = await toBytes(this.blob.slice(position, position + length))
    opts.signal?.throwIfAborted()
    return bytes
  }

  public async readFile(
    options?: ReadFileOptions,
  ): Promise<Uint8Array<ArrayBuffer>>
  public async readFile(options: ReadFileTextOptions): Promise<string>
  public async readFile(
    options?: FilehandleOptions | BufferEncoding,
  ): Promise<Uint8Array<ArrayBuffer> | string> {
    const { encoding, opts } = splitReadFileOptions(options)
    opts.signal?.throwIfAborted()
    const body = await readBody(this.blob, encoding)
    opts.signal?.throwIfAborted()
    return body
  }

  public stat(): Promise<Stats> {
    return Promise.resolve({ size: this.blob.size })
  }

  public close(): Promise<void> {
    return Promise.resolve()
  }
}
