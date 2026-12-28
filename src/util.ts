import type {
  BufferEncoding,
  ProgressCallback,
  ReadOptions,
} from './filehandle.ts'

function isByteOffset(n: number) {
  return Number.isSafeInteger(n) && n >= 0
}

export function assertByteRange(length: number, position: number) {
  if (!isByteOffset(length) || !isByteOffset(position)) {
    throw new TypeError(
      `read() called with an invalid length or position (length=${length}, position=${position}). The index file may be corrupt.`,
    )
  }
}

export async function toBytes(
  src: Response | Blob,
): Promise<Uint8Array<ArrayBuffer>> {
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  return src.bytes ? src.bytes() : new Uint8Array(await src.arrayBuffer())
}

export async function readBody(
  src: Response | Blob,
  encoding: BufferEncoding | undefined,
  onProgress?: ProgressCallback,
): Promise<Uint8Array<ArrayBuffer> | string> {
  if (onProgress && 'body' in src) {
    const bytes = await toBytesWithProgress(src, onProgress)
    return encoding ? new TextDecoder().decode(bytes) : bytes
  }
  return encoding ? src.text() : toBytes(src)
}

export function splitReadFileOptions(
  options: ReadOptions | BufferEncoding | undefined,
): { encoding?: BufferEncoding; opts: ReadOptions } {
  const opts = typeof options === 'string' ? { encoding: options } : options
  const encoding = opts?.encoding
  if (encoding && encoding !== 'utf8' && encoding !== 'utf-8') {
    throw new Error(`unsupported encoding: ${encoding}`)
  }
  return { encoding, opts: opts ?? {} }
}

export function parseContentRangeSize(
  contentRange: string | null,
): number | undefined {
  const size = /\/(\d+)$/.exec(contentRange ?? '')?.[1]
  return size === undefined ? undefined : parseInt(size, 10)
}

/**
 * Whether a 206's Content-Range describes other bytes than the range asked
 * for, short of it only where the file ends. A header that is hidden by CORS,
 * or that does not parse, says nothing either way.
 */
export function answersAnotherRange(
  contentRange: string | null,
  length: number,
  position: number,
) {
  const match = /^bytes (\d+)-(\d+)\/(\d+|\*)$/.exec(contentRange ?? '')
  if (!match) {
    return false
  }
  const [, start, end, size] = match
  return (
    Number(start) !== position ||
    (size !== '*' &&
      Number(end) < Math.min(position + length, Number(size)) - 1)
  )
}

export function parseContentLength(res: Response): number | undefined {
  const header = res.headers.get('content-length')
  const parsed = header === null ? Number.NaN : Number(header)
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : undefined
}

const PROGRESS_THROTTLE_MS = 50

/** False for the node stream that node-fetch and similar give as a body */
function isReadableStream(
  body: unknown,
): body is ReadableStream<Uint8Array<ArrayBuffer>> {
  return typeof body === 'object' && body !== null && 'getReader' in body
}

export async function toBytesWithProgress(
  res: Response,
  onProgress: ProgressCallback,
): Promise<Uint8Array<ArrayBuffer>> {
  const total = parseContentLength(res)
  const body: unknown = res.body
  if (!isReadableStream(body) || total === undefined) {
    const bytes = await toBytes(res)
    onProgress(bytes.byteLength, total ?? bytes.byteLength)
    return bytes
  }

  const reader = body.getReader()
  let out = new Uint8Array(total)
  let received = 0
  let lastTick = Date.now()
  onProgress(0, total)
  for (
    let chunk = await reader.read();
    !chunk.done;
    chunk = await reader.read()
  ) {
    if (received + chunk.value.byteLength > out.length) {
      const grown = new Uint8Array(
        Math.max(received + chunk.value.byteLength, out.length * 2),
      )
      grown.set(out.subarray(0, received))
      out = grown
    }
    out.set(chunk.value, received)
    received += chunk.value.byteLength
    const now = Date.now()
    if (now - lastTick >= PROGRESS_THROTTLE_MS) {
      lastTick = now
      onProgress(received, total)
    }
  }

  onProgress(received, total)
  return received === out.length ? out : out.slice(0, received)
}
