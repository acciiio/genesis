import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";

const prompt = async () => {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    console.log("Accio! Let's create your project.");
    return [
      await rl.question("Project name (kebab-case): "),
      await rl.question("Display name: "),
      await rl.question("Description: "),
    ];
  } finally {
    rl.close();
  }
};

const setup = async () => {
  const manifest = JSON.parse(readFileSync("package.json", "utf8"));
  const readme = readFileSync("README.md", "utf8");
  const scripts = readme.search(/^## Scripts\r?$/m);
  const release = ".github/workflows/release.yml";
  if (
    manifest.name !== "genesis" ||
    !/^# Genesis\r?\n/.test(readme) ||
    scripts < 0 ||
    (existsSync(release) &&
      !readFileSync(release, "utf8").includes("github.repository == 'acciiio/genesis'"))
  ) {
    throw new Error("Run setup once in a fresh copy of Genesis.");
  }

  const args = process.argv.slice(2);
  const values = args.length ? args : await prompt();
  const [name, displayName, description] = values.map((value) => value.trim().replace(/\s+/g, " "));
  if (values.length !== 3 || values.some((value) => !value.trim() || /[\r\n]/.test(value))) {
    throw new Error("Enter a project name, display name and description on single lines.");
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) || name.length > 214 || name === "genesis") {
    throw new Error("Choose a new lowercase package name such as my-admin.");
  }

  const project = { displayName, description };
  const heading = `# ${displayName}\n\n${description}\n\nRun \`pnpm install\` and \`pnpm dev\` to start locally.\n\n`;
  writeFileSync("src/shared/config/project.json", `${JSON.stringify(project, null, 2)}\n`);
  writeFileSync("README.md", heading + readme.slice(scripts));
  writeFileSync("docs/progress.md", `# Progress\n\nInitialized ${displayName} from Genesis.\n`);
  writeFileSync(
    "SECURITY.md",
    "# Security policy\n\nReport vulnerabilities privately to the project maintainers.\n" +
      "Maintainers should add a private reporting contact before launch.\n",
  );
  for (const path of [release, "tests/release.test.ts", "docs/releases.md"]) {
    rmSync(path, { force: true });
  }
  manifest.name = name;
  manifest.description = description;
  writeFileSync("package.json", `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Accio! ${displayName} is ready. Run pnpm dev to start.`);
  console.log("Set up branch protections and add a private reporting contact to SECURITY.md.");
};

setup().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
