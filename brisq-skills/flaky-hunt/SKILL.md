---
name: flaky-hunt
description: Find flaky tests in GitHub Actions history, confirm them by re-running, and open one issue per flaky test.
---

# flaky-hunt

Goal: a short, confirmed list of flaky tests, each with an issue that shows the evidence. Do not change test code in this skill.

## 1. Find suspects
1. Get failed runs on the default branch from the last 30 days:
   `gh run list --branch <default> --status failure --limit 100 --json databaseId,headSha,workflowName,createdAt`
2. A run is suspicious when the **same commit** (`headSha`) also has a successful run of the same workflow (a re-run passed).
3. For each suspicious run, read the failing job log (`gh run view <id> --log-failed`) and extract failing test names from the test runner's output (Jest/Vitest `●`, pytest `FAILED`, Go `--- FAIL`, RSpec `rspec ./…`, JUnit summaries).
4. Rank tests by how many distinct commits they failed on.

## 2. Confirm
For the top 10 suspects, run each test alone 20 times locally, or in CI with a temporary workflow on a branch `ci/flaky-hunt`:
- Jest/Vitest: `--runInBand -t "<name>"` in a loop
- pytest: `pytest "<nodeid>" --count=20` (pytest-repeat) or a shell loop
- Go: `go test -run '^<Name>$' -count=20 ./<pkg>`
A test is **flaky** if it both passes and fails on the same code. Record the failure rate and the first lines of each distinct error.

## 3. Report
- Delete the temporary workflow branch when done.
- Open one GitHub issue per confirmed flaky test, titled `Flaky: <test name>`, labelled `flaky` (create the label if missing). Include: failure rate, links to the CI runs, the error excerpts, and a guess at the cause (timing/sleep, shared state, test order, network, time zone, random data) marked clearly as a guess.
- Reply with a summary table: test · failure rate · issue link.
