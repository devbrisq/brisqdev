---
name: right-size
description: Measure how much CPU and memory each GitHub Actions job really uses and move it to the runner size that fits, then open a pull request.
---

# right-size

Goal: each job runs on the smallest machine that doesn't make it slower, and jobs that are CPU-bound get more cores.

## 1. Measure
On a branch `ci/right-size`, add a first step to every job that samples usage in the background:

```yaml
- name: measure
  shell: bash
  run: |
    ( while true; do
        echo "$(date +%s) $(nproc) $(cat /proc/loadavg | cut -d' ' -f1) $(free -m | awk '/Mem:/{print $3}')" >> /tmp/usage.log
        sleep 5
      done ) &
```

and a last step with `if: always()` that uploads `/tmp/usage.log` as an artifact. Run the workflows 3 times.

## 2. Decide, per job
From the logs, compute for each job: duration, peak memory (MB), and average load ÷ cores.
- **Peak memory above 80% of the machine** → go up one size (risk of OOM).
- **Average load ÷ cores above 0.8 and the job is longer than 5 min** → try the next size up; keep it only if the job gets at least 30% faster.
- **Average load ÷ cores below 0.3 and peak memory below 40%** → go down one size.
- Otherwise leave it.

brisq sizes, if the repo uses brisq: `brisq` (2 vCPU · 8 GB), `brisq-4vcpu` (16 GB), `brisq-8vcpu` (32 GB), `brisq-16vcpu` (64 GB), `brisq-32vcpu` (128 GB). For GitHub-hosted runners use the matching larger-runner labels the organization has set up; don't invent labels.

## 3. Report
Remove the measuring steps, apply the new `runs-on` values, and open a PR with a table: job · old size · new size · duration before/after · peak memory · est. cost change per month (runs per month × minutes × price per minute).
