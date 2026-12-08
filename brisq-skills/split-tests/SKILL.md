---
name: split-tests
description: Split a slow GitHub Actions test job into parallel shards balanced by past test timing, and open a pull request.
---

# split-tests

Goal: the slowest test job finishes in roughly (current time ÷ shards) without dropping or duplicating any test.

## 1. Pick the job
1. From the last 20 successful runs, find the test job with the longest median duration (`gh run view <id> --json jobs`).
2. Only continue if it takes more than 8 minutes. Otherwise tell the user it isn't worth splitting and stop.

## 2. Choose a shard count
Target 4–6 minutes per shard. `shards = ceil(median_minutes / 5)`, capped at 8. Remember each shard pays its own setup time; measure setup (checkout + install) from the log and include it.

## 3. Split
Prefer the test runner's own sharding, in this order:
- **Jest/Vitest/Playwright:** `--shard=${{ matrix.shard }}/${{ strategy.job-total }}`
- **pytest:** `pytest-split` with a stored `.test_durations` file (`--splits N --group i`), generated with `--store-durations`
- **Go:** split packages: `go list ./...` then assign packages to shards by past `go test -json` elapsed time (greedy: longest first into the emptiest shard)
- **RSpec/Minitest:** `knapsack` or `parallel_tests` with runtime logs
- **Anything else:** split test files by name hash, and say in the PR that timing-based balancing would be better.

Add a `strategy.matrix.shard: [1..N]` and keep `fail-fast: false` so one failing shard doesn't hide others.

## 4. Keep checks green
If branch protection requires the old job name, add a final job `tests` that `needs:` all shards and fails if any shard failed, so the required check still exists.

## 5. Verify and report
Work on branch `ci/split-tests`. Run it, confirm the total test count across shards equals the count before, and open a PR with: old duration, new wall-clock duration, per-shard durations, and the shard count reasoning.
