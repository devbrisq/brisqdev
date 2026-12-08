---
name: cache-audit
description: Find GitHub Actions jobs that miss or don't use a dependency cache, fix their cache keys, and open a pull request.
---

# cache-audit

Goal: every job that installs dependencies restores them from cache, and the cache key changes only when the dependencies do.

## 1. Collect evidence
1. List workflows: `ls .github/workflows/`.
2. For each workflow, read the last 20 runs on the default branch:
   `gh run list --workflow <file> --branch <default> --limit 20 --json databaseId,conclusion`
3. For 5 of those runs, fetch logs: `gh run view <id> --log` and search for:
   - `Cache restored from key`, `Cache hit occurred` → hit
   - `Cache not found for input keys` → miss
   - install steps (`npm ci`, `pnpm install`, `pip install`, `bundle install`, `go mod download`, `gradle`, `cargo build`) with no cache step before them → no cache
4. Write a table: job · cache used? · hit rate · install time.

## 2. Diagnose each miss
Common causes, check in this order:
- **No cache at all.** Prefer the setup action's built-in cache (`actions/setup-node` with `cache: npm|pnpm|yarn`, `setup-python` with `cache: pip`, `setup-go` caches by default, `setup-java` with `cache: gradle|maven`, `ruby/setup-ruby` with `bundler-cache: true`). For Rust use `Swatinem/rust-cache`.
- **Key hashes the wrong file.** The key must hash the lockfile (`package-lock.json`, `pnpm-lock.yaml`, `poetry.lock`, `go.sum`, `Cargo.lock`, `Gemfile.lock`, `*.gradle*` + `gradle-wrapper.properties`), not `package.json` alone.
- **Key includes something that changes every run** (`github.sha`, `github.run_id`, a timestamp). Remove it.
- **No `restore-keys`** fallback, so any lockfile change means a full cold install. Add a prefix fallback.
- **Matrix jobs share one key** across OS or language versions. Add `runner.os` and the version to the key.
- **Cache is saved but too big** (over 10 GB per repo evicts older entries). Exclude build outputs.

## 3. Fix
- Make the smallest change per job. Keep the existing style of the workflow file.
- Never cache secrets, `.env` files or credentials.
- Work on a branch `ci/cache-audit`.

## 4. Verify and report
1. Push the branch twice (an empty commit the second time) so the second run can hit the cache saved by the first.
2. Confirm the second run logs a cache hit for every job you touched.
3. Open a PR with the before/after table (hit rate, install time per job) and one line per change explaining why.
