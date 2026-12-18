import { describe, expect, it } from "vitest";

import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (path: string) => readFileSync(join(import.meta.dirname, "..", path), "utf8");

describe("Genesis releases", () => {
  it("Accio! runs checks before a manual release from the upstream main branch", () => {
    const release = read(".github/workflows/release.yml");
    expect(release).toContain("workflow_dispatch:");
    expect(release).toContain("github.repository == 'acciiio/genesis'");
    expect(release).toContain("github.ref == 'refs/heads/main'");
    expect(release).toContain("uses: ./.github/workflows/checks.yml");
    expect(release).toContain("needs: checks");
    expect(release).toContain('--target "$GITHUB_SHA"');
    expect(release).toContain("--generate-notes");
    expect(read(".github/workflows/checks.yml")).toContain("workflow_call:");
  });

  it("Accio! publishes only with the release owner's environment token", () => {
    const release = read(".github/workflows/release.yml");
    expect(release).toContain("github.actor == 'charmingjae'");
    expect(release).toContain("github.triggering_actor == 'charmingjae'");
    expect(release).toContain("permissions: {}");
    expect(release).toContain("name: github-release");
    expect(release).toContain(`GH_TOKEN: \${{ secrets.RELEASE_TOKEN }}`);
    expect(release).not.toContain("github.token");
    const identityCheck = release.indexOf('if [[ "$(gh api user --jq .login)" != charmingjae ]]');
    expect(identityCheck).toBeGreaterThan(-1);
    expect(release.indexOf("gh release create")).toBeGreaterThan(identityCheck);
  });
});
