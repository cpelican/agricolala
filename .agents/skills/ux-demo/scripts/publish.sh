#!/usr/bin/env bash
# Pushes a folder of media to the orphan branch pr-assets/<topic>, checks that every
# file loads, and prints an <img> tag for each.
# A retake replaces the files. Older links keep working, as they name their commit.
#
# Usage: publish.sh <topic> <media folder>
set -euo pipefail

topic=${1:?topic}
media=$(cd "${2:?media folder}" && pwd)
[[ $topic =~ ^[a-z0-9]+(-[a-z0-9]+)*$ ]] || { echo "The topic must be in kebab-case." >&2; exit 1; }
cd "$(git rev-parse --show-toplevel)"

ref="refs/heads/pr-assets/$topic"
shopt -s nullglob
files=("$media"/*.gif "$media"/*.png)
[[ ${#files[@]} -gt 0 ]] || { echo "No GIF or PNG in $media." >&2; exit 1; }

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export GIT_INDEX_FILE="$tmp/index"
for file in "${files[@]}"; do
  git update-index --add --cacheinfo "100644,$(git hash-object -w "$file"),$(basename "$file")"
done
# The branch holds no app: Vercel reads this file from the pushed commit and skips the build.
git update-index --add --cacheinfo "100644,$(printf '{"git":{"deploymentEnabled":false}}\n' | git hash-object -w --stdin),vercel.json"
tree=$(git write-tree)
unset GIT_INDEX_FILE

parent=$(git ls-remote origin "$ref" | cut -f1)
if [[ -n $parent ]]; then
  git fetch --quiet origin "$ref"
  commit=$(git commit-tree "$tree" -p "$parent" -m "Retake the $topic media")
else
  commit=$(git commit-tree "$tree" -m "Media for the $topic pull request")
fi

# Without a large buffer, GitHub drops pushes of a few MB.
git -c http.postBuffer=157286400 push --quiet origin "${commit}:$ref"
# GitHub caches a 404 for minutes, so request no URL before the branch is there.
[[ $(git ls-remote origin "$ref" | cut -f1) == "$commit" ]] || { echo "Push failed." >&2; exit 1; }

repo=$(gh repo view --json nameWithOwner --jq .nameWithOwner)
for file in "${files[@]}"; do
  url="https://raw.githubusercontent.com/$repo/$commit/$(basename "$file")"
  curl --fail --silent --show-error --retry 5 --retry-all-errors --retry-delay 5 -o "$tmp/download" "$url"
  cmp "$file" "$tmp/download"
  echo "<img src=\"$url\" width=\"300\" alt=\"TODO\">"
done
