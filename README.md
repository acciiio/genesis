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

Run setup once in a fresh copy before editing any files. It updates the private package manifest, README introduction and [project identity](src/shared/config/project.json). The page metadata, sidebar, greeting and tests read the same identity. For later edits, update the identity file directly.

Setup removes the Genesis release workflow, its tests and publishing guide. It starts a new progress log and replaces the upstream security policy. The Checks workflow and Dependabot stay in place. Configure branch protections and add your private reporting contact to `SECURITY.md`.

Genesis requires pull requests, passing checks and owner approval on `main`. These repository settings do not transfer to new apps.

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
| `pnpm audit` | Check dependencies for known vulnerabilities |
| `pnpm test` | Repository rules (Node) and component tests (headless Chromium) |
| `pnpm test:watch` | The same, rerun on change |
| `pnpm test:coverage` | The same, with 100% coverage required for `src`; report in `coverage/index.html` |
| `pnpm test:e2e` | Production build, then Playwright tests against `next start` on port 3918 |

After `pnpm install`, install the test browser once: `pnpm exec playwright install chromium --only-shell` (add `--with-deps` on Linux CI). Test rules are in conventions section 12.

The **Checks** workflow runs lint, type check, coverage and end-to-end tests on every pull request and push to `main`. All of them must pass before merging.

## Security

- `next.config.ts` sends a Content Security Policy and other security headers on every response. Add an outside origin (API, analytics) to the matching CSP directive in the same change.
- Workflows pin actions to commit SHAs and Dependabot proposes updates.
- pnpm refuses dependency versions whose publishing evidence got weaker (`trustPolicy: no-downgrade`).
- Keep secrets in `.env*` files, which are ignored. Commit only an `.env.example` without values.

Details and reasons: conventions section 13.

## Architecture

```
app/                     # Next.js routes, metadata and special files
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
patches/                 # Steiger plugin fix (see pnpm-workspace.yaml)
```

## Updating

Existing apps can apply [migration guides](docs/migrations/README.md) selectively. Template changes never update an existing app automatically. Dependabot checks npm daily, groups core updates and waits seven days for other routine releases. Review each pull request before merging.

## Shared packages

The app imports UI directly. Its published package installs Hooks and Utils. The table lists the versions resolved by the current lockfile.

| Package | Version | Import example |
| --- | --- | --- |
| [@acciiio/ui](https://www.npmjs.com/package/@acciiio/ui) | 0.3.0 | `import { Result } from "@acciiio/ui/result"` |
| [@acciiio/hooks](https://www.npmjs.com/package/@acciiio/hooks) | 0.1.3 | `import { useIsMobile } from "@acciiio/hooks/use-mobile"` |
| [@acciiio/utils](https://www.npmjs.com/package/@acciiio/utils) | 0.2.0 | `import { isDateValue } from "@acciiio/utils/date"` |

Add Hooks or Utils as direct dependencies when you first import them in application code. Import each module through its public subpath.

- [Global styles](src/app/styles/index.css) load `@acciiio/ui/theme.css` once. The theme registers the compiled components with Tailwind.
- [Providers](src/app/entrypoint/providers.tsx) mount `TooltipProvider`, `ModalHost` and a single top-center `Toaster`. In client event handlers, import `toast` from `@acciiio/ui/toast` and call `toast.add({ type: "success", title: "Saved" })`.
- The [404 page](src/pages/not-found/ui/not-found-page.tsx) uses `Result` and a Next.js link styled with `buttonVariants()`. The link keeps its native navigation behavior.
- Browse [Core Lab examples](https://github.com/acciiio/core#explore-the-lab) for forms, trees, feedback and layouts. Run `pnpm dev` in Core to open `/lab`.

Use `pnpm up "@acciiio/*"` for compatible updates. A range such as `^0.1.2` excludes UI 0.3.0. Follow the [Core UI migration guide](docs/migrations/core-ui-0.3.md) to upgrade an older app. Run `pnpm list "@acciiio/*" --depth 2` to verify the resolved versions.

### Unreleased core changes

With `core` and this repository in the same parent folder:

1. Merge these entries into the existing `overrides` map in `pnpm-workspace.yaml`. Keep the Steiger override.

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
