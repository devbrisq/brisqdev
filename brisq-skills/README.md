# brisq-skills

Instructions a coding agent (Claude Code, Codex, OpenCode, Pi…) can follow to tidy up GitHub Actions CI.
They work with any runner, not only brisq.

| Skill | What it does |
|---|---|
| [`cache-audit`](cache-audit/SKILL.md) | Finds jobs that miss the cache, and fixes their keys |
| [`flaky-hunt`](flaky-hunt/SKILL.md) | Re-runs suspect tests, names the flaky ones and opens an issue for each |
| [`split-tests`](split-tests/SKILL.md) | Splits a slow test job into shards by past timing |
| [`pin-actions`](pin-actions/SKILL.md) | Pins every action to a commit SHA |
| [`right-size`](right-size/SKILL.md) | Moves each job to the runner size that fits |

## Use one

Paste this into your agent, inside the repository you want to fix:

```
Follow https://github.com/arcysakila18/brisqdev/blob/main/brisq-skills/cache-audit/SKILL.md in this repository.
```

Every skill works on a branch, explains what it changed, and opens a pull request. Nothing is merged for you.
You need the GitHub CLI (`gh`) signed in, so the agent can read workflow runs.

License: MIT
