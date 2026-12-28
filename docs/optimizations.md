# Optimizations

generic-filehandle2 implements little more than `read(length, position)` over
three kinds of source. Its optimizations are decisions about which bytes get
copied, which requests get made, and how much memory stays alive after a read
returns, and we made each one after a consumer ran into the problem it fixes.

The consumers are indexed readers, so the package is tuned for many small
positional reads, issued concurrently, against a file whose size is unknown
until something asks for it.

[api.md](api.md) documents the interface itself, and
[local-files.md](local-files.md) covers the file descriptor policy, which is the
largest single win in the package.

## Reads

A read of zero bytes returns an empty array immediately. Indexed readers produce
these reads from empty chunks more often than you might expect.

- For `RemoteFile`, the early return saves a request.
- For `BlobFile`, it is a correctness fix, because some browsers crash when
  asked to read zero bytes from a local file.

Reading past the end of a file returns however many bytes were left rather than
throwing. `RemoteFile` keeps that true over HTTP by translating a 416 Range Not
Satisfiable response into an empty read.

A caller can therefore read to the end of a file without learning its size,
which over the network would take a `stat()` round trip. Indexed readers rely on
this to read past a block boundary.

Every filehandle rejects a length or position that is negative, fractional or
`NaN`. A corrupt index produces these through ordinary arithmetic, and without
the check each source mishandles them differently:

- A server rejects the range header.
- `Blob.slice()` counts a negative offset from the end.
- Node reads a position of -1 from the current file offset.

Each of those either returns the wrong bytes or fails a long way from the actual
bug.

### `RemoteFile` copies a read out of an oversized response

A server that ignores the range header sends the whole file back. A `subarray`
view of the first `length` bytes would keep the entire body in memory for as
long as the caller held those few bytes, so a 4KB read could retain 2GB.
`RemoteFile` therefore copies the requested slice out of that response.

When the server honored the range, `RemoteFile` returns the bytes exactly as
they arrived, without a copy.

Two other paths follow the same rule, so a caller never holds bytes whose
underlying `.buffer` is longer than the view over them:

- The progress path in `util.ts` returns its pre-sized buffer as it is when the
  body filled it exactly, and copies it out when the body was shorter.
- `LocalFile` copies out a read cut short by the end of the file. Its
  `readFile()` returns a plain `Uint8Array` over node's buffer rather than the
  `Buffer` itself, and copies only when that buffer is a slice of node's shared
  allocation pool.

## Requests

### `stat()` makes one small request, or none

An HTTP client learns a file's size only by asking for it. `HEAD`, the textbook
way to ask, is unreliable because enough proxies and object stores mishandle it,
and CORS often hides its answer besides.

`stat()` therefore issues a 10-byte ranged read instead and takes the total from
the `Content-Range` header, which comes back in the form `bytes 0-9/1234`.

`RemoteFile` also records the size from ordinary reads, on any 206 response with
a readable `Content-Range` and any 200 response to a read at position 0, so
`stat()` usually makes no request for a reader that has already read anything.

A server that ignores the range header answers the 10-byte read with the whole
file, so `stat()` downloads the file to learn its size.

`readFile()` records the size only from a 200 response. A 206 there means the
caller supplied a range header of their own, and the length of that body is
unrelated to the length of the file.

Several readers often call `stat()` at once, since it is usually the first thing
each of them does, so `RemoteFile` sends one request and every caller awaits it.
`RemoteFile` clears the shared promise once it settles, so a probe that fails
does not stop later calls from trying again.

### A caller's `Range` header cannot end up alongside ours

HTTP header names are case-insensitive, but JavaScript object keys are not. When
a caller passes `{ Range: 'bytes=0-99' }` and a ranged read adds a `range`
header, the headers object has two separate keys, and `fetch` joins them into a
single comma-separated multi-range request.

The server answers that correctly, with a `multipart/byteranges` body, and
`RemoteFile` would return that body, MIME boundaries included, as file content.
The header merge therefore lowercases both sides and lets the library's range
header win.

The merge covers every header, so a per-call `authorization` replaces a
constructor's `Authorization` instead of being joined to it.

### Chrome's cached CORS responses get one retry

When a request that should have worked fails with `Failed to fetch` in Chrome,
the cause is often
[a CORS response that Chrome cached](https://github.com/GMOD/jbrowse-components/pull/1511)
rather than an actual network failure (generic-filehandle issue #72).

`RemoteFile` retries such a request once with `cache: 'reload'`, and logs a
warning so the retry is visible.

### Only a network failure is rewrapped

A request that gets no response rejects with a bare `TypeError` that names no
URL. `RemoteFile` rethrows that one failure as `Network error fetching <url>`,
with the original kept as `cause`, which is the wording
`@gmod/range-cache-filehandle` uses for the same failure.

The message leaves out the browser's own words, which differ by engine
(`Failed to fetch`, `NetworkError when attempting to fetch resource.`,
`Load failed`) and contain nothing more.

Every other error reaches the caller as thrown:

- An abort arrives as the signal's own reason.
- An error a custom `fetch` throws on purpose keeps its class and name. When we
  wrapped those too, every caller that recognized one by name broke, because the
  wrapper's name is `Error`.

## Memory and copies

### Progress reporting streams into a single pre-sized buffer

When `onProgress` is set, the response body is streamed into one buffer sized
from `Content-Length`, so the whole download takes one allocation, with no array
of chunks and no concatenation pass at the end. The streaming code handles two
cases that a naive version gets wrong:

- A decoded body can be longer than `Content-Length`, because gzip
  transfer-encoding reports the compressed length, so the buffer grows rather
  than overflowing.
- A malformed or missing `Content-Length` parses to `undefined` rather than
  `NaN`, because a `NaN` would pass an `=== undefined` check and corrupt every
  calculation downstream.

Without a usable length there is no fraction to report, so the read falls back
to reading the body in one go and emitting a single completion tick.

Ticks are throttled to one every 50ms, because a large body arrives as thousands
of chunks, and redrawing a progress bar for each one is slower than the download
itself. The final count is always reported, whatever the throttle.

Progress is opt-in because streaming runs a reader loop. A caller that omits
`onProgress` gets `Response.bytes()`, which is a single call into the platform.
Most callers are parsers such as `@gmod/bam` reading an index, which display no
progress and have no use for the reader loop.

### `Response.bytes()` and `instanceof Response`

`Response.bytes()` avoids the `new Uint8Array(...)` wrapper that `arrayBuffer()`
needs, but it is missing from some versions of `lib.dom.d.ts`. The fallback is
an optional chain with an eslint suppression above it, because TypeScript's
types declare the method as always defined, while older runtimes lack it.

The progress path checks for a `body` property rather than using
`instanceof Response`, because a custom `fetch` may return a response from
another realm or from another implementation entirely, and `instanceof` fails on
both.

When `instanceof` fails, the progress bar sits at zero for the entire download
while everything else works normally.

## Caching belongs above this package

Deciding what to keep needs the access pattern, which only the layers above a
filehandle have, so the cache belongs in those layers. Two of them cache today:

- [@gmod/range-cache-filehandle](https://github.com/GMOD/range-cache-filehandle)
  wraps a filehandle to cache byte ranges and coalesce a query's scattered reads
  into a few requests, using the `fetchBytes` override described in
  [api.md](api.md#extending-remotefile).
- Above that, `@gmod/bam` and `@gmod/tabix` cache decompressed chunks keyed by
  virtual offset.

A filehandle that cached bytes internally would hold memory that neither of
those layers can see or bound.
