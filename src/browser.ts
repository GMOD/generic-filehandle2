import type {
  FilehandleOptions,
  GenericFilehandle,
  ReadFileOptions,
  ReadFileTextOptions,
} from './filehandle.ts'
import type { LocalFileOptions } from './localFile.ts'

export * from './filehandle.ts'
export type { LocalFileOptions } from './localFile.ts'

export { default as BlobFile } from './blobFile.ts'
export { default as RemoteFile } from './remoteFile.ts'

/** Stub for the node `LocalFile` in browser builds: reads reject, and `close()` resolves */
export class LocalFile implements GenericFilehandle {
  /** The path this stub was handed */
  public readonly source: string

  public constructor(source: string, _opts: LocalFileOptions = {}) {
    this.source = source
  }

  private unimplemented(): Promise<never> {
    return Promise.reject(
      new Error(`LocalFile is unimplemented in the browser (${this.source})`),
    )
  }

  readFile(options?: ReadFileOptions): Promise<Uint8Array<ArrayBuffer>>
  readFile(options: ReadFileTextOptions): Promise<string>
  readFile(_options?: unknown): Promise<never> {
    return this.unimplemented()
  }
  read(
    _length: number,
    _position?: number,
    _opts?: FilehandleOptions,
  ): Promise<never> {
    return this.unimplemented()
  }
  stat(): Promise<never> {
    return this.unimplemented()
  }
  close(): Promise<void> {
    return Promise.resolve()
  }
}
