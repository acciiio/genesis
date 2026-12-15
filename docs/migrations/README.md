# Upgrading a Genesis project

A project created from the template has its own history. Record the Genesis tag or commit you started from in the app's README.

1. Find your starting point in [Releases](https://github.com/acciiio/genesis/releases). Compare its tag with the target tag in GitHub.
2. Read the intervening releases in order. Apply only the relevant configuration, dependency and source changes on a branch. Preserve your app's identity, permissions and deployment settings.
3. For compatible shared package updates, run `pnpm up "@acciiio/*"`. Review changed version ranges and the lockfile. Run `pnpm audit` after updating dependencies.
4. Run lint, type checking, coverage and the production browser tests. Record the new baseline after review.

## After v0.1.0

[Move to Core UI 0.3.0](core-ui-0.3.md) covers the Sonner migration, removal of the temporary toast patch, app checks and rollback.

## v0.1.0

First tagged baseline. New projects can start from the template. For an earlier untagged checkout, run `next typegen` before `tsc -p tsconfig.test.json` and move app branding into `src/shared/config/project.json`. Reserve `pnpm setup:project` for fresh copies.

## Writing the next guide

For each release requiring manual changes, add a file named after the target tag, link it here and include it in the release notes. Cover the source and target versions, breaking changes, affected paths, dependency commands, before-and-after configuration, verification and rollback. Routine patches can use the release notes alone.
