# Genesis

A Next.js starter for public sites and internal apps. Start with a responsive sidebar, breadcrumbs and a home page. Add your first screen using the same structure and checks.

**[Use this template](https://github.com/acciiio/genesis/generate)** · [Releases](https://github.com/acciiio/genesis/releases) · [Migration guides](docs/migrations/README.md)

## What's included

- Next.js 16 App Router, React 19, TypeScript and Tailwind CSS v4
- Feature-Sliced Design with Steiger, Biome and typed routes
- Shared components from [acciiio/core](https://github.com/acciiio/core) with theme, tooltips, modals and toasts
- Security headers, opt-in indexing, Chromium component tests and production browser tests

## Start a project

Create a repository from the template and clone it. Use Node 26 and pnpm 12.29.0. In the new project, run

```sh
pnpm install --frozen-lockfile
pnpm setup:project
pnpm dev
```

Open [localhost:3000](http://localhost:3000). To contribute to Genesis itself, skip setup and follow [CONTRIBUTING.md](CONTRIBUTING.md).

### Project setup

Enter a lowercase package name, display name and short description. You can also provide all three at once.

```sh
pnpm setup:project my-admin "My Admin" "Internal administration dashboard"
```

Run setup once before editing this README. It updates the private package manifest, README introduction and [project identity](src/shared/config/project.json). The page metadata, sidebar, greeting and tests read the same identity. For later edits, update the identity file directly. Configure your new repository's branch protections and private reporting contact separately.

**Use this template** copies the default branch. For an exact version, start from a release archive. [Release instructions](docs/releases.md) cover version selection and publishing.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Development server |
| `pnpm build` | Production build with type check |
| `pnpm start` | Serve the production build |
| `pnpm lint` | Biome, then Steiger (FSD rules) on `src` |
| `pnpm lint:fix` | Biome fixes: formatting, import order, class order |
| `pnpm typecheck` | Generate Next.js route types, then check app, scripts, tests and config |
| `pnpm test` | Repository rules (Node) and component tests (headless Chromium) |
| `pnpm test:watch` | The same, rerun on change |
| `pnpm test:coverage` | The same, with 100% coverage required for `src`; report in `coverage/index.html` |
| `pnpm test:e2e` | Production build, then Playwright tests against `next start` on port 3918 |

After `pnpm install`, install the test browser once: `pnpm exec playwright install chromium --only-shell` (add `--with-deps` on Linux CI). Test rules are in conventions section 12.

The **Checks** workflow runs lint, type check, coverage and end-to-end tests on every pull request and push to `main`. All of them must pass before merging.

## Branches in Genesis and new repositories

In Genesis, `main` accepts changes only through pull requests, and only an organization owner can merge them (rulesets **Protect main** and **Owner merges only**). The `verify` job of the Checks workflow must pass before merging. Work on a branch and open a pull request; GitHub deletes the branch after the merge.

These settings are repository-specific. Configure them separately when you create an app.

## Security

- `next.config.ts` sends a Content Security Policy and other security headers on every response. Add an outside origin (API, analytics) to the matching CSP directive in the same change.
- Workflows pin actions to commit SHAs; Genesis refuses unpinned actions, and Dependabot proposes updates.
- pnpm refuses dependency versions whose publishing evidence got weaker (`trustPolicy: no-downgrade`).
- Keep secrets in `.env*` files, which are ignored. Commit only an `.env.example` without values.

Details and reasons: conventions section 13.

## Architecture

```
app/                     # Next.js routes only; each file re-exports a page or widget
pages/README.md          # keeps Next.js from routing src/pages (do not delete)
scripts/setup-project.ts   # one-time setup in a fresh copy
src/
  shared/config/         # project display name and description
  app/                   # FSD app layer: providers, global CSS
  pages/                 # home, not-found
  widgets/app-layout/    # shell: sidebar, header, menu items
tests/                   # Vitest: repository rules (*.test.ts) and component tests (*.test.tsx)
e2e/                     # Playwright tests against the production build
docs/                    # conventions and progress
patches/                 # Steiger plugin fix (see progress, known issues)
```

## Updating

Existing apps can apply [migration guides](docs/migrations/README.md) selectively. Template changes never update an existing app automatically. Dependabot checks npm daily, groups core updates and waits seven days for other routine releases. Review each pull request before merging.

## Shared packages

| Package | Import example |
| --- | --- |
| `@acciiio/ui` | `import { Button } from "@acciiio/ui/button"` |
| `@acciiio/hooks` | `import { useIsMobile } from "@acciiio/hooks/use-mobile"` |
| `@acciiio/utils` | `import { isDateValue } from "@acciiio/utils/date"` |

The app depends on `@acciiio/ui`, which brings `hooks` and `utils` with it. Before importing `hooks` or `utils` directly, add them with `pnpm add @acciiio/hooks @acciiio/utils`. Import one subpath per module.

- `src/app/styles/index.css` loads the theme with `@import "@acciiio/ui/theme.css"`. That import also lets Tailwind find the package's classes.
- `src/app/entrypoint/providers.tsx` mounts `TooltipProvider`, `ModalHost` and `Toaster` once.
- Component examples run in the core Lab: `pnpm dev` in `acciiio/core`, then open `/lab`.
- Update to new releases with `pnpm up "@acciiio/*"`. `pnpm-workspace.yaml` exempts `@acciiio/*` from pnpm's one-day minimum release age, so a new release installs right away.

### Temporary Toast patch

The published `@acciiio/ui@0.1.2` lacks the new `@acciiio/ui/toast` entry. pnpm applies `patches/acciiio-ui-0.1.2-toast.patch` to that version to supply Core's compiled Toast module and declarations and remove the old Sonner entry. A matching override drops the unused Sonner dependency. A normal frozen install works without the Core repository.

Once Core publishes the new entry, update the UI dependency, remove its patch and Sonner override from `pnpm-workspace.yaml`, delete the Toast patch, regenerate the lockfile and run the provider tests. Keep the separate Steiger patch.

### Unreleased core changes

With `core` and `genesis` in the same parent folder:

1. Add the overrides to `pnpm-workspace.yaml`:

   ```yaml
   overrides:
     "@acciiio/ui": "file:../core/packages/ui"
     "@acciiio/hooks": "file:../core/packages/hooks"
     "@acciiio/utils": "file:../core/packages/utils"
   ```

2. Run `pnpm build:packages` in core, then `pnpm install` here. Repeat both after each package change.
3. Before committing, remove the three overrides and run `pnpm install` again. The lockfile must point to npm.

## Docs

- [`docs/conventions.md`](docs/conventions.md): code rules with their reasons. Read before writing code.
- [`docs/progress.md`](docs/progress.md): stack, completed steps, open items and next steps.

When a change makes a document wrong, fix the document in the same change.

## Contributing and security

Read [CONTRIBUTING.md](CONTRIBUTING.md) before proposing a change. Use the [private reporting process](SECURITY.md) for vulnerabilities.

## License

[MIT](LICENSE). Copyright (c) 2026 acciiio. Keep the copyright and permission notice with copies of this starter.
