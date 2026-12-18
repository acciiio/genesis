import { expect, it, onTestFinished } from "vitest";

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SCRIPT = join(import.meta.dirname, "../scripts/setup-project.ts");

const RELEASE = "if: github.repository == 'acciiio/genesis'";

const fixture = (release = RELEASE) => {
  const dir = mkdtempSync(join(tmpdir(), "genesis-setup-"));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, "src/shared/config"), { recursive: true });
  mkdirSync(join(dir, ".github/workflows"), { recursive: true });
  mkdirSync(join(dir, "tests"));
  mkdirSync(join(dir, "docs"));
  writeFileSync(join(dir, ".github/workflows/checks.yml"), "name: Checks");
  writeFileSync(join(dir, ".github/workflows/release.yml"), release);
  writeFileSync(join(dir, "tests/release.test.ts"), "// Genesis release checks");
  writeFileSync(join(dir, "docs/releases.md"), "# Genesis releases");
  writeFileSync(join(dir, "docs/progress.md"), "# Progress\n\nGenesis history");
  writeFileSync(join(dir, "SECURITY.md"), "Report to the Genesis maintainers.");
  writeFileSync(join(dir, "src/shared/config/project.json"), "{}");
  writeFileSync(join(dir, "package.json"), '{"name":"genesis","private":true}');
  writeFileSync(join(dir, "README.md"), "# Genesis\n\n## Scripts\n\nKeep this section.\n");
  return {
    exists: (path: string) => existsSync(join(dir, path)),
    read: (path: string) => readFileSync(join(dir, path), "utf8"),
    run: (...args: string[]) =>
      spawnSync(process.execPath, [SCRIPT, ...args], {
        cwd: dir,
        encoding: "utf8",
        input: "",
      }),
  };
};

it("Accio! leaves an app's own release workflow intact", () => {
  const { read, run } = fixture("name: Custom");
  expect(run("my-admin", "My Admin", "Manage deliveries.").status).toBe(1);
  expect(read(".github/workflows/release.yml")).toBe("name: Custom");
  expect(read("src/shared/config/project.json")).toBe("{}");
});

it("Accio! removes only upstream release files and starts fresh project notes", () => {
  const { exists, read, run } = fixture();
  const result = run("my-admin", "My Admin", "Manage deliveries.");
  expect(result.status, result.stderr).toBe(0);
  expect(exists(".github/workflows/release.yml")).toBe(false);
  expect(exists("tests/release.test.ts")).toBe(false);
  expect(exists("docs/releases.md")).toBe(false);
  expect(read(".github/workflows/checks.yml")).toBe("name: Checks");
  expect(read("docs/progress.md")).toContain("My Admin");
  expect(read("docs/progress.md")).not.toContain("Genesis history");
  expect(read("SECURITY.md")).not.toContain("Genesis maintainers");
});

it("Accio! sets up an app once and keeps its scripts and private flag", () => {
  const { read, run } = fixture();
  const args = ["my-admin", "Home & Co.", "Manage deliveries."];
  const result = run(...args);
  expect(result.status, result.stderr).toBe(0);
  expect(JSON.parse(read("package.json"))).toMatchObject({ name: "my-admin", private: true });
  expect(JSON.parse(read("src/shared/config/project.json"))).toEqual({
    displayName: args[1],
    description: args[2],
  });
  expect(read("README.md")).toContain("Home & Co.");
  expect(read("README.md")).toContain("Keep this section.");
  expect(run("another", "Another", "Example").status).toBe(1);
  expect(read("package.json")).toContain("my-admin");
});

it.each([
  ["../bad", "Example", "Example"],
  ["genesis", "Example", "Example"],
  ["app", " ", "Example"],
  ["app", "Example", "two\nlines"],
])("Accio! leaves the template intact on invalid input %j %j %j", (...args) => {
  const { read, run } = fixture();
  const original = read("package.json");
  const result = run(...args);
  expect(result.status).toBe(1);
  expect(result.stderr).toMatch(/Choose a new|Enter a project/);
  expect(read("package.json")).toBe(original);
  expect(read("src/shared/config/project.json")).toBe("{}");
  expect(read("README.md")).toMatch(/^# Genesis/);
  expect(read(".github/workflows/release.yml")).toBe(RELEASE);
  expect(read("docs/progress.md")).toContain("Genesis history");
});
