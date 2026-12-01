# generic-filehandle2

Read whichever doc is relevant before proposing a change to the read path:
measurements rule out several of the obvious simplifications there.

- [docs/api.md](docs/api.md): the interface.
- [docs/optimizations.md](docs/optimizations.md): why the read path looks the
  way it does.
- [docs/local-files.md](docs/local-files.md): how `LocalFile` manages its file
  descriptor, and the `browser` export condition that stubs it out.

Keep the `browser` condition in `package.json`, ahead of the others; without it
every Vite browser build fails.
