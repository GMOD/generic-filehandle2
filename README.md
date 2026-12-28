# generic-filehandle2

[![NPM version](https://img.shields.io/npm/v/generic-filehandle2.svg?style=flat-square)](https://npmjs.org/package/generic-filehandle2)
![Build Status](https://img.shields.io/github/actions/workflow/status/GMOD/generic-filehandle2/publish.yml?branch=main)

This package reads bytes from a local file, a URL or a browser `Blob` through
one interface, so the same parser code works on all three.

| class        | reads from                                    | runs in           |
| ------------ | --------------------------------------------- | ----------------- |
| `LocalFile`  | a path on disk                                | Node              |
| `RemoteFile` | an HTTP(S) URL                                | browsers and Node |
| `BlobFile`   | a `Blob` or `File`, such as from a file input | browsers and Node |

## Install

```sh
npm install generic-filehandle2
```

## Usage

```js
import { BlobFile, LocalFile, RemoteFile } from 'generic-filehandle2'

const local = new LocalFile('/data/file.bam')
const remote = new RemoteFile('https://example.com/file.bam')
const blob = new BlobFile(new Blob(['some text']))
```

Every filehandle has the same methods:

```js
const bytes = await remote.read(100, 5000) // 100 bytes, starting at byte 5000
const all = await remote.readFile() // the whole file, as a Uint8Array
const text = await remote.readFile('utf8') // the whole file, as a string
const { size } = await remote.stat() // the file size in bytes
await remote.close() // closes the descriptor a LocalFile holds open
```

A read that runs past the end of the file returns the bytes that were left.
`read` and `readFile` also take an options object, for example with an
`AbortSignal` as `signal`.

## Remote files

The `RemoteFile` constructor takes options for its requests, such as headers or
a custom `fetch`:

```js
const remote = new RemoteFile('https://example.com/file.bam', {
  headers: { Authorization: `Bearer ${token}` },
})
```

- **Each `read` sends an HTTP range request.** The server must support range
  requests. If it sends the whole file instead, a read from any position except
  0 throws.
- **A cross-origin server must allow the request through CORS.** It must also
  send `Access-Control-Expose-Headers: Content-Range`, or `stat()` can report a
  size of 0.
- **Indexed parsers make many small reads.** For those, use
  `RemoteFileWithRangeCache` from
  [@gmod/range-cache-filehandle](https://github.com/GMOD/range-cache-filehandle)
  in place of `RemoteFile`. It caches the byte ranges it fetches and merges
  nearby reads into one request.

## Local files

`LocalFile` keeps its file descriptor open between reads, and closes it once
nothing has read from the file for 30 seconds. The `cacheFd` and
`fdIdleTimeoutMs` constructor options change this. If another program replaces
the file, call `close()` before reading the new one.

In a browser build, `LocalFile` is a stub whose reads reject, so code that
imports it still bundles.

## Documentation

- [docs/api.md](docs/api.md): every method, option and type, and how to extend
  `RemoteFile`
- [docs/local-files.md](docs/local-files.md): how `LocalFile` manages its
  descriptor, and the browser stub
- [docs/optimizations.md](docs/optimizations.md): why reads, requests and
  buffers work the way they do, with measurements

The original library is
[generic-filehandle](https://github.com/GMOD/generic-filehandle).

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) covers development and publishing.
