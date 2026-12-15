import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Treat commit subjects, paths and version strings as data, including Markdown and mentions.
const code = (value) => `\`${value.replace(/[`<>\r\n]/g, " ").slice(0, 120)}\``;

const summarize = (files, commits) => {
  const subjects = commits.map(({ commit }) => commit.message.split("\n")[0]).filter(Boolean);
  const lines = [...new Set(subjects)].slice(-4).map(code);
  const paths = files.slice(0, 4).map(({ filename }) => code(filename));
  if (files.length > paths.length) paths.push(`+${files.length - paths.length} more`);
  if (paths.length) lines.push(paths.join(", "));

  const changes = new Set();
  let review = commits.some(({ commit }) => /^.*!:|^BREAKING[ -]CHANGE:/m.test(commit.message));
  for (const { filename, patch = "", status } of files) {
    if (
      (status === "removed" || status === "renamed") &&
      /^(?:packages|app|src)\//.test(filename)
    ) {
      review = true;
    }
    if (/^\.changeset\/[^/]+\.md$/.test(filename)) {
      for (const [, name, bump] of patch.matchAll(
        /^\+["']?(@acciiio\/[\w-]+)["']?:\s*(patch|minor|major)$/gm,
      )) {
        changes.add(`${code(name)} (${bump} requested)`);
        if (bump !== "patch") review = true;
      }
    }
    const manifest = filename.match(/^(?:packages\/([\w-]+)\/)?package\.json$/);
    if (!manifest) continue;
    const versions = new Map();
    for (const [, sign, key, value] of patch.matchAll(
      /^([-+]) +"([@\w./-]+)": *"([~^]?\d+\.\d+\.\d+[^"\n]*)"/gm,
    )) {
      const name = key === "version" ? (manifest[1] ? `@acciiio/${manifest[1]}` : "Project") : key;
      if (!versions.has(name)) versions.set(name, {});
      versions.get(name)[sign] = value;
    }
    for (const [name, pair] of versions) {
      if (pair["-"] === pair["+"]) continue;
      changes.add(
        `${code(name)} ${pair["-"] ? code(pair["-"]) : "new"} -> ${pair["+"] ? code(pair["+"]) : "removed"}`,
      );
      const oldVersion = pair["-"]?.replace(/^[~^]/, "").split(".");
      const newVersion = pair["+"]?.replace(/^[~^]/, "").split(".");
      if (
        oldVersion &&
        (!newVersion ||
          oldVersion[0] !== newVersion[0] ||
          (oldVersion[0] === "0" && oldVersion[1] !== newVersion[1]))
      )
        review = true;
    }
  }
  if (changes.size)
    lines.push([...changes].slice(0, 6).join(", ") + (changes.size > 6 ? " and more" : ""));
  if (review) lines.push("Review compatibility and any migration steps before merging.");
  return lines;
};

const labels = {
  success: "✅ Passed",
  failure: "❌ Failed",
  skipped: "Skipped",
  cancelled: "Cancelled",
  // biome-ignore lint/style/useNamingConvention: GitHub uses this conclusion for a timeout.
  timed_out: "Timed out",
};

const checks = new Map([
  ["Run node --test .github/scripts/pr-body.test.mjs", "PR automation"],
  ["Run pnpm lint", "Lint"],
  ["Run pnpm typecheck", "Type check"],
  ["Run pnpm build", "Build"],
  ['Run pnpm --filter "./packages/*" exec publint --strict', "Package validation"],
  ["Unit and component tests", "Unit & component"],
  ["End-to-end tests", "E2E"],
]);

// The report comes from the PR. Trust only the job API for pass/fail status.
const counts = (suite) => {
  const valid = (count) => Number.isSafeInteger(count) && count >= 0;
  if (!suite || ![suite.passed, suite.failed, suite.skipped].every(valid))
    return "Report unavailable";
  const parts = [`${suite.passed} passed`, `${suite.failed} failed`, `${suite.skipped} skipped`];
  if (valid(suite.flaky) && suite.flaky) parts.push(`${suite.flaky} flaky`);
  if (valid(suite.todo) && suite.todo) parts.push(`${suite.todo} todo`);
  return parts.join(" · ");
};

const testResults = (run, jobs, report) => {
  const lines = ["| Check | Result | Details |", "| --- | --- | --- |"];
  const steps = jobs.find((job) => job.name === "verify")?.steps ?? [];
  const failures = [];
  for (const { name, conclusion } of steps) {
    const label = checks.get(name);
    if (!label) continue;
    const finished = conclusion === "success" || conclusion === "failure";
    const suite = label === "E2E" ? report.browser : report.unit;
    const isTest = label === "E2E" || label === "Unit & component";
    const details = isTest && finished ? counts(suite) : "—";
    lines.push(`| ${label} | ${labels[conclusion] ?? conclusion ?? "Pending"} | ${details} |`);
    if (isTest && conclusion === "failure" && Array.isArray(suite?.failures)) {
      for (const title of suite.failures.slice(0, 3)) {
        if (typeof title === "string") failures.push(`- ${label} — ${code(title)}`);
      }
    }
    if (label === "Unit & component" && finished && report.coverage) {
      const { lines: covered, branches, functions, statements } = report.coverage;
      if (
        [covered, branches, functions, statements].every(
          (n) => Number.isFinite(n) && n >= 0 && n <= 100,
        )
      ) {
        lines.push(
          `| Coverage | ${covered}% lines | ${branches}% branches · ${functions}% functions · ${statements}% statements |`,
        );
      }
    }
  }
  const state = labels[run.conclusion] ?? run.conclusion ?? "In progress";
  if (lines.length === 2) lines.push(`| CI | ${state} | — |`);
  if (failures.length) lines.push("", "**Failed tests**", "", ...failures);
  lines.push("", `[View checks](${run.html_url}) · ${state}`);
  return lines;
};

// Never extract PR archives or execute their contents in this write-enabled workflow.
const readReport = (run) => {
  const file = `${process.env.RUNNER_TEMP}/pr-results/pr-tests-${run.run_attempt}.json`;
  if (!existsSync(file) || statSync(file).size > 16384) return {};
  try {
    return JSON.parse(readFileSync(file, "utf8")) ?? {};
  } catch {
    return {};
  }
};

// Only replace delimited blocks. Leave any notes above or below them intact.
const section = (body, title, lines) => {
  const start = `<!-- acciiio:${title} -->`;
  const end = `<!-- /acciiio:${title} -->`;
  const block = [start, "", ...lines, "", end].join("\n");
  const first = body.indexOf(start);
  const last = body.indexOf(end);
  if (first !== -1 || last !== -1) {
    if (
      first < 0 ||
      last < first ||
      first !== body.lastIndexOf(start) ||
      last !== body.lastIndexOf(end)
    ) {
      throw new Error(`Check the PR description markers in ${title}`);
    }
    return body.slice(0, first) + block + body.slice(last + end.length);
  }
  const heading = new RegExp(`^## ${title}[ \\t]*$(?:\\n[ \\t]*$)*(?:\\n-[ \\t]*$)*`, "m");
  return body.replace(heading, () => `## ${title}\n\n${block}`);
};

export const refresh = async (repo, event, api, report = {}) => {
  const run = event.workflow_run;
  if (run.event !== "pull_request" || run.head_repository?.full_name !== repo) return;
  const branch = encodeURIComponent(`${repo.split("/")[0]}:${run.head_branch}`);
  const pulls = await api(`pulls?state=open&head=${branch}`);
  const matches = pulls.filter(
    (pr) => pr.head.sha === run.head_sha && pr.head.repo?.full_name === repo,
  );
  if (matches.length !== 1 || matches[0].user.type === "Bot") return;
  const path = `pulls/${matches[0].number}`;

  const files = [];
  for (let page = 1; page <= 30; page++) {
    const part = await api(`${path}/files?per_page=100&page=${page}`);
    files.push(...part);
    if (part.length < 100) break;
  }
  const commits = await api(`${path}/commits?per_page=100`);
  // A completion or retry can overtake the start notification.
  const live = await api(`actions/runs/${run.id}`);
  if (event.action === "in_progress" && live.status === "completed") return;
  if (run.run_attempt !== live.run_attempt) return;
  const jobs = live.status === "completed" ? (await api(`actions/runs/${run.id}/jobs`)).jobs : [];
  const pr = await api(path);
  if (pr.state !== "open" || pr.head.sha !== run.head_sha) return;
  const original = (pr.body ?? "").replaceAll("\r\n", "\n");
  const source = original.trim() ? original : "## Summary\n\n## Test\n";
  if (!/^## Summary[ \t]*$/m.test(source) || !/^## Test[ \t]*$/m.test(source)) return;
  const summary = section(
    source,
    "Summary",
    summarize(files, commits).map((line) => `- ${line}`),
  );
  const body = section(summary, "Test", testResults(live, jobs, report));
  if (body !== original) await api(path, { body });
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const repo = process.env.GITHUB_REPOSITORY;
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
  const report = process.env.REPORT_READY === "true" ? readReport(event.workflow_run) : {};
  await refresh(
    repo,
    event,
    (path, update) => {
      const args = ["api", `repos/${repo}/${path}`];
      if (update) args.push("--method", "PATCH", "--input", "-");
      return JSON.parse(
        execFileSync("gh", args, {
          input: JSON.stringify(update),
          encoding: "utf8",
          maxBuffer: 32 * 1024 * 1024,
        }),
      );
    },
    report,
  );
}
