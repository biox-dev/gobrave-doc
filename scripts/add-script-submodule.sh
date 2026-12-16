#!/usr/bin/env bash
#
# Usage:
#   scripts/add-script-submodule.sh https://github.com/biox-dev/vst-heatmap-selected-genes
#
set -euo pipefail

if [ "$#" -ne 1 ]; then
  echo "Usage: $0 <script-repo-url>" >&2
  echo "Example: $0 https://github.com/biox-dev/vst-heatmap-selected-genes" >&2
  exit 1
fi

repo_url="${1%/}"
name="$(basename "${repo_url%.git}")"
target="docs/scripts/${name}"

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${script_dir}/.."

git submodule add "${repo_url%.git}.git" "${target}"

echo "Added script submodule '${name}' to ${target}"
