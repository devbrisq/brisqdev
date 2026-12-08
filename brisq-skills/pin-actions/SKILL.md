---
name: pin-actions
description: Pin every third-party action in GitHub Actions workflows to a full commit SHA, keeping the version as a comment, and open a pull request.
---

# pin-actions

Goal: every `uses:` points at a full 40-character commit SHA, so a moved or hijacked tag can't change what runs.

## Steps
1. Find every `uses:` in `.github/workflows/*.yml`, `.github/workflows/*.yaml` and `action.yml` files of local composite actions.
2. Skip: local actions (`./…`), Docker references (`docker://…`), and lines already pinned to a 40-character SHA.
3. For each `owner/repo[/path]@ref`:
   - Resolve the ref to a commit: `gh api repos/<owner>/<repo>/commits/<ref> --jq .sha`
   - If the ref is a branch (`@main`, `@master`), resolve the latest release tag instead (`gh api repos/<owner>/<repo>/releases/latest --jq .tag_name`) and pin to that, and call this out in the PR because behaviour may change.
   - Rewrite as `uses: owner/repo@<sha> # <tag>`
4. Keep indentation and quoting exactly as they were.
5. Add `.github/dependabot.yml` with the `github-actions` ecosystem (weekly) if no such entry exists, so pins get update PRs.
6. Work on branch `ci/pin-actions`, run the workflows once, and open a PR listing each action: old ref → tag → SHA.

Never change `with:` inputs or anything else in this skill.
