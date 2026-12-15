# Move a Genesis app to Core UI 0.3.0

This guide covers Genesis v0.1.0 with Sonner and checkouts that already switched to the temporary UI 0.1.2 toast patch. The numbers below refer to Core packages. Genesis has its own release tags.

## Upgrade

1. Start on a branch with a clean working tree. Record the current commit so you can restore the dependency and provider changes together.
2. If you used the temporary patch, remove `@acciiio/ui@0.1.2` from `patchedDependencies` and `@acciiio/ui@0.1.2>sonner` from `overrides` in `pnpm-workspace.yaml`. Delete `patches/acciiio-ui-0.1.2-toast.patch`. Keep the Steiger patch, its settings and the registry trust policy.
3. Run `pnpm add "@acciiio/ui@^0.3.0"`. Review `package.json` and `pnpm-lock.yaml` together. The starter resolves Hooks 0.1.3 and Utils 0.2.0 through UI. If your app imports either package directly, update that direct dependency too.
4. In [the client providers](../../src/app/entrypoint/providers.tsx), import `Toaster` from `@acciiio/ui/toast`. Keep one `<Toaster position="top-center" />` alongside `ModalHost` inside `TooltipProvider`. Replace old imports in app code and tests. If you already used the patch, the new imports work unchanged.

| Sonner in UI 0.1.x | Core UI 0.3.0 |
| --- | --- |
| `import { toast } from "@acciiio/ui/sonner"` | `import { toast } from "@acciiio/ui/toast"` |
| `toast(message)` | `toast.add({ title: message })` |
| `toast.success(message)` | `toast.add({ type: "success", title: message })` |
| `toast.error(message)` | `toast.add({ type: "error", title: message })` |
| `toast.dismiss(id)` | `toast.close(id)` |
| `toast.dismiss()` | `toast.close()` |

For a pending request, keep the ID returned by `toast.add` and call `toast.update(id, options)` on success or failure. Set `timeout: 0` for a persistent message. Handle rejections when using `toast.promise`. See the [provider tests](../../tests/providers.test.tsx).

The [404 page](../../src/pages/not-found/ui/not-found-page.tsx) is optional for existing apps. Keep the HTTP 404 response, a single top-level heading and a link home if you adapt its layout.

## Verify

```sh
pnpm install --frozen-lockfile
pnpm list "@acciiio/*" --depth 2
pnpm audit
pnpm exec playwright install chromium --only-shell
pnpm lint
pnpm typecheck
pnpm test:coverage
pnpm test:e2e
```

Confirm that only the intended notification closes when several are open. Check the sidebar on desktop and mobile and follow the home link from an unknown URL. The production browser tests exercise a real Next.js build.

## Roll back

Revert the migration commit on your branch, including the manifest, lockfile, workspace settings, provider, call sites and tests. Restore the patch file only if your previous checkout used it. Run `pnpm install --frozen-lockfile` and repeat the checks above.
