#!/usr/bin/env bash
# Records e2e/demos/<topic>.demo.ts on GitHub Actions and downloads the media.
# Pushes HEAD plus the demo to ux-demo/<topic>, so the demo never reaches the pull request.
#
# Usage: record.sh <topic> <empty output folder>
set -euo pipefail

topic=${1:?topic}
out=${2:?output folder}
[[ $topic =~ ^[a-z0-9]+(-[a-z0-9]+)*$ ]] || { echo "The topic must be in kebab-case." >&2; exit 1; }
cd "$(git rev-parse --show-toplevel)"

demo="e2e/demos/$topic.demo.ts"
branch="ux-demo/$topic"
[[ -f $demo ]] || { echo "$demo does not exist." >&2; exit 1; }
[[ -z $(ls -A "$out" 2>/dev/null) ]] || { echo "$out is not empty." >&2; exit 1; }
if [[ -n $(git status --porcelain) ]]; then
  echo "Commit your changes first: the demo records HEAD." >&2
  exit 1
fi
git cat-file -e HEAD:.github/workflows/ux-demo.yml 2>/dev/null ||
  { echo "This branch has no ux-demo workflow. Merge main into it." >&2; exit 1; }

# A separate index leaves the working tree and the current branch alone.
index=$(mktemp -d)
trap 'rm -rf "$index"' EXIT
export GIT_INDEX_FILE="$index/index"
git read-tree HEAD
git update-index --add --cacheinfo "100644,$(git hash-object -w "$demo"),$demo"
commit=$(git commit-tree "$(git write-tree)" -p HEAD -m "Record the $topic demo")
unset GIT_INDEX_FILE
git push --force origin "${commit}:refs/heads/$branch"

run=""
for _ in $(seq 30); do
  run=$(gh run list --branch "$branch" --commit "$commit" --json databaseId,workflowName \
    --jq 'map(select(.workflowName == "UX demo"))[0].databaseId // empty')
  [[ -n $run ]] && break
  sleep 4
done
[[ -n $run ]] || { echo "The workflow did not start on $branch." >&2; exit 1; }

if ! gh run watch "$run" --exit-status --interval 15 >/dev/null; then
  gh run view "$run" --log-failed | tail -60 >&2
  echo "Recording failed. Traces: gh run download $run -n playwright-results" >&2
  exit 1
fi
gh run download "$run" -n ux-demo -D "$out"
git push --quiet origin --delete "$branch"
ls -lh "$out"
