import { expect, it, onTestFinished } from "vitest";

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SCRIPT = join(import.meta.dirname, "../scripts/setup-project.ts");

const fixture = () => {
  const dir = mkdtempSync(join(tmpdir(), "genesis-setup-"));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, "src/shared/config"), { recursive: true });
  writeFileSync(join(dir, "src/shared/config/project.json"), "{}");
  writeFileSync(join(dir, "package.json"), '{"name":"genesis","private":true}');
  writeFileSync(join(dir, "README.md"), "# Genesis\n\n## Scripts\n\nKeep this section.\n");
  return {
    read: (path: string) => readFileSync(join(dir, path), "utf8"),
    run: (...args: string[]) =>
      spawnSync(process.execPath, [SCRIPT, ...args], {
        cwd: dir,
        encoding: "utf8",
        input: "",
      }),
  };
};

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
});
