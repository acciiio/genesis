# genesis

A Next.js starter for public sites and internal business apps. Shared components come from the `@acciiio` packages, built in `acciiio/core`.

Node 26 · pnpm 12.29.0 · Next.js 16 (App Router) · React 19 · Tailwind CSS v4 · Feature-Sliced Design

```sh
pnpm install
pnpm dev
```

Open http://localhost:3000. Pages are not indexed by search engines unless a page opts in (conventions 5.6).

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Development server |
| `pnpm build` | Production build with type check |
| `pnpm start` | Serve the production build |
| `pnpm lint` | Biome, then Steiger (FSD rules) on `src` |
| `pnpm lint:fix` | Biome fixes: formatting, import order, class order |

`pnpm lint` and `pnpm build` must pass before every commit.

## Structure

```
app/                     # Next.js routes only; each file re-exports a page or widget
pages/README.md          # keeps Next.js from routing src/pages (do not delete)
src/
  app/                   # FSD app layer: providers, global CSS
  pages/                 # home, not-found
  widgets/app-layout/    # shell: sidebar, header, menu items
docs/                    # conventions and progress
patches/                 # Steiger plugin fix (see progress, known issues)
```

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
