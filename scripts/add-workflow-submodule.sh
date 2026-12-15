#!/usr/bin/env bash
#
# Usage:
#   scripts/add-workflow-submodule.sh https://github.com/biox-dev/prokka-eggnog-workflow
#
set -euo pipefail

if [ "$#" -ne 1 ]; then
  echo "Usage: $0 <workflow-repo-url>" >&2
  echo "Example: $0 https://github.com/biox-dev/prokka-eggnog-workflow" >&2
  exit 1
fi

repo_url="${1%/}"
name="$(basename "${repo_url%.git}")"
target="docs/workflows/${name}"

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${script_dir}/.."

git submodule add "${repo_url%.git}.git" "${target}"

echo "Added workflow submodule '${name}' to ${target}"
