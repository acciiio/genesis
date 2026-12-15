import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Keep traces, stdout and stack traces out of the PR artifact.
const failedSpecs = (suites) =>
  suites.flatMap(({ specs, suites = [] }) => [
    ...specs.filter((spec) => !spec.ok).map((spec) => spec.title),
    ...failedSpecs(suites),
  ]);

export const summarizeTests = (unit, browser, coverage) => ({
  unit: unit && {
    passed: unit.numPassedTests,
    failed: unit.numFailedTests,
    skipped: unit.numPendingTests,
    todo: unit.numTodoTests,
    failures: unit.testResults
      .flatMap((suite) =>
        suite.assertionResults
          .filter((test) => test.status === "failed")
          .map((test) => test.fullName),
      )
      .slice(0, 3)
      .map((title) => title.slice(0, 140)),
  },
  browser: browser && {
    passed: browser.stats.expected,
    failed: browser.stats.unexpected,
    skipped: browser.stats.skipped,
    flaky: browser.stats.flaky,
    failures: failedSpecs(browser.suites)
      .slice(0, 3)
      .map((title) => title.slice(0, 140)),
  },
  coverage: coverage && {
    lines: coverage.total.lines.pct,
    branches: coverage.total.branches.pct,
    functions: coverage.total.functions.pct,
    statements: coverage.total.statements.pct,
  },
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const read = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : undefined);
  const report = summarizeTests(
    read(join(process.env.RUNNER_TEMP, "vitest.json")),
    read(join(process.env.RUNNER_TEMP, "playwright.json")),
    read("coverage/coverage-summary.json"),
  );
  console.log(JSON.stringify(report));
}
