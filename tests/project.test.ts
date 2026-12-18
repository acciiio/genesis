import { assert, describe, expect, it } from "vitest";

import { NAV_ITEMS } from "@/widgets/app-layout/config/nav-items";

import manifest from "../package.json" with { type: "json" };
import { readdirSync, readFileSync } from "node:fs";
import { builtinModules } from "node:module";
import { join, sep } from "node:path";

const ROOT = join(import.meta.dirname, "..");

const listFiles = (dir: string): string[] =>
  readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path.split(sep).join("/")];
  });

const read = (path: string) => readFileSync(join(ROOT, path), "utf8").replaceAll("\r\n", "\n");

// "app/(app)/order/[orderId]/page.tsx" → "/order/[orderId]"; route groups add no segment.
const toUrl = (pagePath: string) =>
  `/${pagePath
    .split("/")
    .slice(1, -1)
    .filter((segment) => !/^\(.+\)$/.test(segment))
    .join("/")}`;

const ROUTE_FILES = listFiles("app").filter((path) => path.endsWith(".tsx"));
const PAGE_URLS = ROUTE_FILES.filter((path) => path.endsWith("/page.tsx")).map(toUrl);
const NAV_ENTRIES = NAV_ITEMS.flatMap((item) => [item, ...(item.items ?? [])]);

// Next.js checks segment exports. Only the screen's default export belongs to the FSD rule.
const SCREEN_EXPORT = /^export \{ (\w+) as default \} from "@\/(pages|widgets)\/([a-z0-9-]+)";$/m;

describe("routes", () => {
  it("Accio! has a home page inside the shell and a 404 outside it", () => {
    expect(ROUTE_FILES).toContain("app/(app)/page.tsx");
    expect(ROUTE_FILES).toContain("app/(app)/layout.tsx");
    expect(ROUTE_FILES).toContain("app/not-found.tsx");
    expect(ROUTE_FILES).toContain("app/layout.tsx");
  });

  it("Accio! every menu entry points to an existing page", () => {
    for (const entry of NAV_ENTRIES) {
      expect(PAGE_URLS, entry.title).toContain(entry.to);
    }
  });

  it("Accio! menu titles and paths are unique", () => {
    const titles = NAV_ENTRIES.map((entry) => entry.title);
    const paths = NAV_ENTRIES.map((entry) => entry.to);
    expect(new Set(titles).size).toBe(titles.length);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("Accio! allows route metadata alongside a public screen export", () => {
    const screen = 'export { HomePage as default } from "@/pages/home";';
    expect([screen, "export const metadata = { robots: { index: true } };"].join("\n")).toMatch(
      SCREEN_EXPORT,
    );
    expect(["export const generateMetadata = async () => ({});", screen].join("\n")).toMatch(
      SCREEN_EXPORT,
    );
    expect(screen.replace("pages/home", "pages/home/ui/home-page")).not.toMatch(SCREEN_EXPORT);
  });

  it("Accio! screens re-export a page or widget through its public API", () => {
    for (const path of ROUTE_FILES) {
      if (path === "app/layout.tsx" || !/\/(page|layout|not-found)\.tsx$/.test(path)) continue;
      const match = read(path).match(SCREEN_EXPORT);
      assert.isNotNull(match, path);
      const [, name, layer, slice] = match;
      const publicApi = `src/${layer}/${slice}/index.ts`;
      expect(read(publicApi), `${path} → ${publicApi}`).toMatch(
        new RegExp(`export \\{[^}]*\\b${name}\\b[^}]*\\} from`),
      );
    }
  });

  it("Accio! keeps the root pages folder that stops Next.js from routing src/pages", () => {
    expect(readdirSync(join(ROOT, "pages"))).toEqual(["README.md"]);
  });

  it("Accio! keeps pages out of search engines unless a page opts in", () => {
    expect(read("app/layout.tsx")).toContain("robots: { index: false, follow: false }");
  });
});

describe("dependencies", () => {
  const importedPackages = () => {
    const specifiers = [...listFiles("app"), ...listFiles("src")].flatMap((path) =>
      [...read(path).matchAll(/(?:from|import)\s+"([^"]+)"/g)].map((match) => match[1]),
    );
    const packages = specifiers
      .filter((specifier) => !specifier.startsWith(".") && !specifier.startsWith("@/"))
      .map((specifier) => {
        const parts = specifier.split("/");
        return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
      })
      .filter((name) => !builtinModules.includes(name) && !name.startsWith("node:"));
    return [...new Set(packages)];
  };
  const imported = importedPackages();

  it("Accio! declares every package the app imports (conventions 2.6)", () => {
    const declared = { ...manifest.devDependencies, ...manifest.dependencies };
    expect(imported).toContain("@acciiio/ui");
    for (const name of imported) {
      expect(declared, name).toHaveProperty([name]);
    }
  });

  it("Accio! keeps packages the browser loads in dependencies", () => {
    const tooling = new Set(["tailwindcss", "shadcn"]);
    for (const name of imported.filter((pkg) => !tooling.has(pkg))) {
      expect(manifest.dependencies, name).toHaveProperty([name]);
    }
  });

  it("Accio! installs @acciiio packages from npm, not from a local core checkout", () => {
    expect(read("pnpm-workspace.yaml")).not.toMatch(
      /@acciiio\/[\w-]+["']?\s*:\s*["']?(file|link):/,
    );
    expect(read("pnpm-lock.yaml")).not.toMatch(/@acciiio\/[\w-]+@(file|link):/);
    expect(manifest.dependencies["@acciiio/ui"]).toMatch(/^\^\d+\.\d+\.\d+$/);
  });

  it("Accio! uses the published Core UI without the temporary toast patch", () => {
    expect(read("pnpm-workspace.yaml")).not.toMatch(/^\s*["']?@acciiio\/ui@[^\s"']+["']?\s*:/m);
    expect(read("pnpm-lock.yaml")).not.toMatch(/@acciiio\/ui@[^\s]*patch_hash=/);
  });

  it("Accio! pins pnpm to the version in packageManager", () => {
    const { packageManager, devEngines } = manifest;
    expect(packageManager).toBe(
      `${devEngines.packageManager.name}@${devEngines.packageManager.version}`,
    );
  });
});

describe("repository hygiene", () => {
  it("Accio! ignores env files, build output and test reports", () => {
    const ignored = read(".gitignore").split("\n");
    for (const pattern of [".env*", ".next", "node_modules", "coverage/", "test-results/"]) {
      expect(ignored, pattern).toContain(pattern);
    }
  });
});

describe("supply chain (conventions 13)", () => {
  it("Accio! refuses trust downgrades while @acciiio skips the release-age delay", () => {
    const workspace = read("pnpm-workspace.yaml");
    expect(workspace).toMatch(/^minimumReleaseAgeExclude:\n {2}- "@acciiio\/\*"$/m);
    expect(workspace).toMatch(/^trustPolicy: no-downgrade$/m);
    // A wider window than the release-age delay, so a fresh @acciiio release is always checked.
    const ignoreAfter = Number(workspace.match(/^trustPolicyIgnoreAfter: (\d+)$/m)?.[1]);
    expect(ignoreAfter).toBeGreaterThanOrEqual(1440);
  });

  it("Accio! pins every workflow action to a commit SHA", () => {
    const workflows = listFiles(".github/workflows").filter((path) => path.endsWith(".yml"));
    expect(workflows.length).toBeGreaterThan(0);
    for (const path of workflows) {
      const uses = [...read(path).matchAll(/^\s*(?:-\s+)?uses:\s*(\S+)/gm)].map(
        (match) => match[1],
      );
      for (const action of uses.filter((ref) => !ref.startsWith("./"))) {
        expect(action, `${path}: ${action}`).toMatch(/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/);
      }
    }
  });

  it("Accio! gives workflows read-only repository access by default", () => {
    for (const path of listFiles(".github/workflows").filter((file) => file.endsWith(".yml"))) {
      expect(read(path), path).toMatch(/^permissions:\n {2}contents: read$/m);
    }
  });

  it("Accio! keeps Dependabot updating the pinned actions", () => {
    const config = read(".github/dependabot.yml");
    expect(config).toContain("package-ecosystem: github-actions");
    expect(config).toContain("package-ecosystem: npm");
    expect(config).toContain("@acciiio/*");
  });
});
