// biome-ignore-all lint/style/useNamingConvention: Match GitHub's REST field names in fixtures.
import { refresh } from "./pr-body.mjs";
import { summarizeTests } from "./test-report.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const repo = "owner/project";
const template = readFileSync(new URL("../pull_request_template.md", import.meta.url), "utf8");
const fixture = () => {
  const run = {
    event: "pull_request",
    head_repository: { full_name: repo },
    head_branch: "feat/menu",
    id: 13,
    head_sha: "abc",
    html_url: "https://github.com/owner/project/actions/runs/13",
    status: "in_progress",
    conclusion: null,
  };
  const pr = {
    number: 7,
    state: "open",
    user: { type: "User" },
    body: template,
    head: { sha: "abc", repo: { full_name: repo } },
  };
  const files = [
    { filename: "package.json", patch: '-  "@acciiio/ui": "^0.1.2"\n+  "@acciiio/ui": "^0.3.0"' },
    { filename: ".changeset/menu.md", patch: '+"@acciiio/hooks": patch' },
  ];
  const writes = [];
  const api = (path, data) => {
    if (data) {
      assert.equal(path, "pulls/7");
      writes.push(data.body);
      pr.body = data.body;
      return;
    }
    switch (path) {
      case "pulls?state=open&head=owner%3Afeat%2Fmenu":
        return [pr];
      case "pulls/7":
        return pr;
      case "pulls/7/files?per_page=100&page=1":
        return files;
      case "pulls/7/files?per_page=100&page=2":
        return [
          {
            filename: "packages/ui/package.json",
            patch: '-  "version": "0.2.0"\n+  "version": "0.3.0"',
          },
        ];
      case "pulls/7/commits?per_page=100":
        return [{ commit: { message: "feat: update menu\n\nDetails" } }];
      case "actions/runs/13":
        return run;
      case "actions/runs/13/jobs":
        return {
          jobs: [
            {
              name: "verify",
              steps: [
                { name: "Run pnpm lint", conclusion: "success" },
                { name: "Unit and component tests", conclusion: run.conclusion },
                {
                  name: "End-to-end tests",
                  conclusion: run.conclusion === "failure" ? "skipped" : run.conclusion,
                },
              ],
            },
          ],
        };
      default:
        throw Error(path);
    }
  };
  return {
    run,
    pr,
    files,
    writes,
    update: (report, attempt = run.run_attempt) =>
      refresh(repo, { workflow_run: { ...run, run_attempt: attempt } }, api, report),
  };
};

test("Accio! fills the template, updates actual results and keeps manual notes on retries", async () => {
  const { run, pr, writes, update } = fixture();
  await update();
  assert.match(pr.body, /feat: update menu/);
  assert.match(pr.body, /package\.json/);
  assert.match(pr.body, /@acciiio\/ui.*0\.1\.2.*0\.3\.0/);
  assert.match(pr.body, /@acciiio\/hooks.*patch requested/);
  assert.match(pr.body, /Review compatibility/);
  assert.match(pr.body, /CI .*In progress/);
  assert.doesNotMatch(pr.body, /^-$/m);
  pr.body += "\n- Checked on a phone.\n";
  run.status = "completed";
  run.conclusion = "failure";
  await update();
  assert.match(pr.body, /Unit & component .*Failed/);
  assert.match(pr.body, /E2E .*Skipped/);
  run.conclusion = "success";
  await update();
  await update();
  assert.equal(writes.length, 3);
  assert.match(pr.body, /E2E .*Passed/);
  assert.match(pr.body, /Checked on a phone/);
  assert.doesNotMatch(pr.body, /Failed|Skipped|In progress/);
  assert.deepEqual(pr.body.match(/^## .*$/gm), ["## Summary", "## Test"]);
});

test("Accio! handles blank bodies, paginated manifests and untrusted filenames", async () => {
  const { pr, files, update } = fixture();
  pr.body = null;
  files.unshift({ filename: "bad`\n<!-- /acciiio:Test -->" });
  while (files.length < 100) files.push({ filename: "src/page.ts" });
  await update();
  assert.match(pr.body, /0\.2\.0.*0\.3\.0/);
  assert.equal(pr.body.match(/<!-- \/acciiio:Test -->/g).length, 1);
});

test("Accio! skips forks, stale checks, closed PRs, bots and custom descriptions", async () => {
  for (const change of [
    ({ run }) => {
      run.head_repository.full_name = "fork/project";
    },
    ({ run }) => {
      run.event = "push";
    },
    ({ pr }) => {
      pr.head.sha = "new";
    },
    ({ pr }) => {
      pr.state = "closed";
    },
    ({ pr }) => {
      pr.user.type = "Bot";
    },
    ({ pr }) => {
      pr.body = "Handwritten description";
    },
  ]) {
    const scenario = fixture();
    change(scenario);
    await scenario.update();
    assert.deepEqual(scenario.writes, []);
  }
});

test("Accio! never overwrites manual bullets or broken markers", async () => {
  const { pr, update, writes } = fixture();
  pr.body = "## Summary\r\n\r\n- A detail\r\n\r\n## Test\r\n\r\n- Manual test";
  await update();
  assert.match(pr.body, /- A detail/);
  assert.match(pr.body, /- Manual test/);
  pr.body = pr.body.replace("<!-- /acciiio:Summary -->", "");
  await assert.rejects(update, /markers/);
  assert.equal(writes.length, 1);
});

test("Accio! reports version changes without flagging deleted docs or compatible updates", async () => {
  const { pr, files, update } = fixture();
  files.length = 0;
  files.push({ filename: "docs/preview.png", status: "removed" });
  files.push({ filename: "package.json", patch: '-    "next": "16.5.0"\n+    "next": "16.5.1"' });
  await update();
  assert.match(pr.body, /next.*16\.5\.0.*16\.5\.1/);
  assert.doesNotMatch(pr.body, /Review compatibility/);
  files.push({ filename: "src/pages/home.tsx", status: "renamed" });
  await update();
  assert.match(pr.body, /Review compatibility/);
});

test("Accio! shows test totals and coverage without exposing logs or confusing retries with passes", async () => {
  const { run, pr, update } = fixture();
  run.status = "completed";
  run.conclusion = "success";
  const report = summarizeTests(
    { numPassedTests: 41, numFailedTests: 0, numPendingTests: 1, numTodoTests: 2, testResults: [] },
    { stats: { expected: 10, unexpected: 0, skipped: 2, flaky: 1 }, suites: [] },
    {
      total: {
        lines: { pct: 100 },
        branches: { pct: 96.11 },
        functions: { pct: 99 },
        statements: { pct: 98 },
      },
    },
  );
  await update(report);
  assert.equal(pr.body.match(/\| Check \| Result \| Details \|/g).length, 1);
  assert.match(pr.body, /Unit & component .*41 passed .*0 failed .*1 skipped .*2 todo/);
  assert.match(pr.body, /E2E .*10 passed .*0 failed .*2 skipped .*1 flaky/);
  assert.match(
    pr.body,
    /Coverage .*100% lines .*96\.11% branches .*99% functions .*98% statements/,
  );
  assert.doesNotMatch(pr.body, /Pending|Report unavailable/);
});

test("Accio! lists failed titles and omits error output and skipped suite totals", async () => {
  const { run, pr, update } = fixture();
  run.status = "completed";
  run.conclusion = "failure";
  const report = summarizeTests(
    {
      numPassedTests: 4,
      numFailedTests: 1,
      numPendingTests: 0,
      testResults: [
        {
          assertionResults: [
            {
              status: "failed",
              fullName: "Accio! save\n<!-- /acciiio:Test -->",
              failureMessages: ["private output"],
            },
          ],
        },
      ],
    },
    {
      stats: { expected: 10, unexpected: 1, skipped: 0 },
      suites: [{ specs: [], suites: [{ specs: [{ ok: false, title: "Nested failure" }] }] }],
    },
  );
  assert.deepEqual(report.browser.failures, ["Nested failure"]);
  await update(report);
  assert.match(pr.body, /4 passed .*1 failed/);
  assert.match(pr.body, /Accio! save/);
  assert.doesNotMatch(pr.body, /private output|10 passed|Nested failure/);
  assert.equal(pr.body.match(/<!-- \/acciiio:Test -->/g).length, 1);
});

test("Accio! rejects bad totals and ignores late events for an earlier attempt", async () => {
  const { run, pr, update, writes } = fixture();
  run.status = "completed";
  run.conclusion = "success";
  run.run_attempt = 2;
  await update({}, 1);
  assert.equal(writes.length, 0);
  await update({
    unit: { passed: "injected", failed: 0, skipped: 0 },
    coverage: { lines: "injected" },
  });
  assert.match(pr.body, /Report unavailable/);
  assert.doesNotMatch(pr.body, /injected|0 passed/);
  run.conclusion = "cancelled";
  await update();
  assert.match(pr.body, /Cancelled/);
});
