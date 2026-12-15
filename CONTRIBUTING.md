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

## Pull request descriptions

Open a pull request with the default **Summary** and **Test** headings or an empty body. When checks start and finish, GitHub Actions fills in the commit subjects, changed paths, version changes and a link to the run. The Test table shows the status of each check, Vitest and Playwright totals, and line, branch, function and statement coverage. Failed suites list up to three test names each. The run link opens the logs. Missing reports leave the counts unavailable. A compatibility reminder flags changes worth reviewing, including major upgrades and minor upgrades before 1.0.

Write your own bullets outside the `<!-- acciiio:... -->` blocks. The workflow replaces only those blocks on later pushes and retries. It skips forks, bot authors, custom descriptions without both headings, and runs for older commits. The workflow uses the default branch and the built-in GitHub token. No extra secrets are required.

Run `node --test .github/scripts/pr-body.test.mjs` to check the formatting and update rules locally.

## Maintainers

Follow [the release procedure](docs/releases.md) after merging. The template has its own version history, independent of the npm packages.
