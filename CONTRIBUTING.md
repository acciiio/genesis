# Contributing to Genesis

Start with [the conventions](docs/conventions.md). Check [current work](docs/progress.md) and use an issue to discuss changes that affect the starter architecture. Follow [the security policy](SECURITY.md) for vulnerabilities.

1. Use Node 26 and pnpm 12.29.0. Create a branch from `main` or work in a fork. Keep the Genesis identity when contributing upstream.
2. Run `pnpm install --frozen-lockfile` and `pnpm exec playwright install chromium --only-shell`.
3. Add a test for the behavior and check that it fails before the fix. Prefix test names with `Accio!`.
4. Run `pnpm lint`, `pnpm typecheck`, `pnpm test:coverage` and `pnpm test:e2e`. Run `pnpm audit` for dependency changes.
5. For setup changes, initialize a disposable copy, verify it and keep its generated files out of the pull request.
6. Update the English documentation and include a [migration guide](docs/migrations/README.md) if existing apps need changes.
7. Open a pull request against `main`. Describe compatibility and test results. The required `verify` check must pass before an organization owner can merge it.

Shared components, hooks and utilities live in [core](https://github.com/acciiio/core). Keep local overrides out of the lockfile and workspace settings.

## Maintainers

Follow [the release procedure](docs/releases.md) after merging. The template has its own version history, independent of the npm packages.
