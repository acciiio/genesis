# Genesis releases

The Git tag is the version of the starter. The root package stays private at `0.0.0`. Genesis publishes GitHub Releases only. Core publishes its packages separately.

## Configure the publisher

1. Sign in as `charmingjae` and [create a fine-grained token](https://github.com/settings/personal-access-tokens/new?name=Genesis%20GitHub%20Releases&target_name=acciiio&contents=write&expires_in=90). Select `acciiio` as the resource owner, **Only select repositories** and **genesis**. Grant **Contents → Read and write**. Set an expiry and obtain organization approval if required.
2. In **Settings → Environments → github-release**, verify that only the `main` branch is allowed. Under **Environment secrets**, add `RELEASE_TOKEN` with the new token. Use a dedicated token for Genesis and replace the secret before it expires.
3. Only `charmingjae` can run the publish job, including reruns. The job checks the token owner before creating a tag. A missing, invalid or mismatched token stops publication.

## Publish from main

1. Merge the reviewed pull request after `verify` passes. Check the [main workflow](https://github.com/acciiio/genesis/actions/workflows/checks.yml).
2. Sign in as `charmingjae`. Open [Release](https://github.com/acciiio/genesis/actions/workflows/release.yml), select **Run workflow** on `main`, choose the increment and run it once. For the [Core UI migration](migrations/core-ui-0.3.md), choose **minor** because consumers may need to change their toast imports.
3. The workflow reruns Checks on the selected commit. Only the publish step receives `RELEASE_TOKEN`. It checks that main still points to that commit and that no stable version tag already points to it.
4. Verify the author (`charmingjae`), tag, source archive and generated notes on the [Releases page](https://github.com/acciiio/genesis/releases). Link any relevant [migration guide](migrations/README.md).

| Increment | Use | Example |
| --- | --- | --- |
| patch | Compatible fixes, security updates and dependency refreshes | v0.1.0 → v0.1.1 |
| minor | New starter features, including breaking changes before 1.0 | v0.1.1 → v0.2.0 |
| major | First stable API or a breaking change after 1.0 | v0.9.0 → v1.0.0 |

If verification fails, fix it through a pull request. If main moved, dispatch again on the new head. If a release failed after tag creation, verify the existing tag's SHA and finish that release from the same tag. The **Protect release tags** ruleset blocks updates and deletions for `v*`. Correct a published version with a new release.

## New projects

Running `pnpm setup:project` removes the upstream release workflow, its tests and this guide from the new app.

**Use this template** starts from the default branch. For a reproducible starting point, download the source archive of the chosen release and initialize a new repository. The Genesis Release workflow runs only in `acciiio/genesis`. Configure your own release process, repository rules and security reporting separately.
