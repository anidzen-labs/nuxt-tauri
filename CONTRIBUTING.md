# Contributing

This package has one author. Pull requests and co-authorship are not accepted. A bug goes to the
issues of this repository, a vulnerability goes through [`SECURITY.md`](SECURITY.md).

## Commit messages

Conventional Commits, subject line only:

```text
<type>: <short, imperative description>
```

Types: `feat`, `fix`, `chore`, `refactor`, `docs`, `test`, `ci`, `build`, `perf`, `style`.

One author per commit, no `Co-authored-by:` trailers.

## Changes

- Work goes on `dev` and reaches `main` through a pull request with a green pipeline.
- `pnpm run lint`, `pnpm run typecheck`, `pnpm run test` and `pnpm run build` pass locally.
- A change of behaviour comes with a test, a line in `CHANGELOG.md` and the same change in
  `README.md`, `README.ru.md` and `README.hy.md`.
