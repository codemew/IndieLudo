# IndieLudo

The app is in `ludo/`; `ludo/README.md` explains it, its commands and its layout.

## Knowledge base (Graphify)

`graphify-out/graph.json` is a map of the code: every file, function, class and heading, and what calls, imports or contains what. `graphify-out/GRAPH_REPORT.md` is its summary. Both are in git.

### Always keep it up to date

After every code change, before committing, and again before opening or merging a pull request, run this in the repository's root and put the result in the same commit or pull request:

```bash
uvx --from graphifyy==0.9.133 graphify update . --force
```

It takes a few seconds, runs on this machine only, and needs no API key. The package is `graphifyy`, with two y's; similar names belong to other people. If it can't be run, say so in the reply instead of leaving an old graph without a word. If a merge conflicts in `graphify-out/`, take either side and run the command again.

### Using it

Install the lookups once per machine: `uv tool install graphifyy==0.9.133` (they are then in `~/.local/bin`). Measured on this project in December 2026:

- **Before opening a big file:** `graphify outline FILE` lists its functions with line numbers, at about a tenth of the file's size or less. Then read only those lines. This saves the most.
- **Who uses this?** `graphify callers FILE:NAME`, `graphify importers FILE`, `graphify def NAME`, `graphify chain FROM TO`. The links it gives were always right, but some are missing (it found 85% of the calling files), so check with a search before renaming or removing anything.
- **Which files does a task touch?** A plain keyword search did better than `graphify query` (57% against 36% of the files that past changes needed). Search first.
- **`graphify tests NAME` misses tests** written as nameless functions, which most here are. Search in `ludo/tests` and `ludo/e2e` instead.
- It doesn't see what is connected only by a name in quotes: socket events such as `chess:start`, screens in `go('…')`, CSS classes. Search for those.
