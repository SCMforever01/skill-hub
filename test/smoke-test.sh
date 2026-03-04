#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CLI=(node "$ROOT_DIR/packages/cli/bin/skill.js")
TMP_HOME="$(mktemp -d)"
SMOKE_SKILL_DIR="$ROOT_DIR/skills/test/smoke-skill"
PROJECT_CLAUDE_DIR="$ROOT_DIR/.claude"

cleanup() {
  rm -rf "$SMOKE_SKILL_DIR"
  rm -rf "$TMP_HOME"
  rm -rf "$PROJECT_CLAUDE_DIR"
}

trap cleanup EXIT

run_and_capture() {
  local description="$1"
  shift

  local output
  local status

  set +e
  output="$(HOME="$TMP_HOME" "$@" 2>&1)"
  status=$?
  set -e

  if [[ $status -ne 0 ]]; then
    echo "[FAIL] $description"
    echo "$output"
    exit 1
  fi

  echo "$output"
}

assert_contains() {
  local description="$1"
  local output="$2"
  local expected="$3"

  if [[ "$output" != *"$expected"* ]]; then
    echo "[FAIL] $description"
    echo "Expected output to contain: $expected"
    echo "Actual output:"
    echo "$output"
    exit 1
  fi
}

# Clean up any leftover project-scope state from previous runs
rm -rf "$PROJECT_CLAUDE_DIR"

echo "[smoke] --help"
run_and_capture "skill --help should run" "${CLI[@]}" --help >/dev/null

echo "[smoke] search commit"
search_output="$(run_and_capture "skill search commit should run" "${CLI[@]}" search commit)"
assert_contains "skill search commit should include git/commit" "$search_output" "git/commit"

echo "[smoke] list --global"
run_and_capture "skill list --global should run" "${CLI[@]}" list --global >/dev/null

echo "[smoke] install git/commit"
install_output="$(run_and_capture "skill install git/commit should succeed" "${CLI[@]}" install git/commit)"
assert_contains "skill install output should be meaningful" "$install_output" "Installed git/commit"

echo "[smoke] list --project"
list_project_output="$(run_and_capture "skill list --project should run" "${CLI[@]}" list --project)"
assert_contains "project list should include git/commit" "$list_project_output" "git/commit@"

echo "[smoke] new test/smoke-skill"
new_output="$(run_and_capture "skill new test/smoke-skill should succeed" "${CLI[@]}" new test/smoke-skill)"
assert_contains "skill new output should be meaningful" "$new_output" "Created new skill"

if [[ ! -d "$SMOKE_SKILL_DIR" ]]; then
  echo "[FAIL] skill new should create directory: $SMOKE_SKILL_DIR"
  exit 1
fi

echo "[smoke] publish skills/git/commit"
publish_output="$(run_and_capture "skill publish skills/git/commit should pass validation" "${CLI[@]}" publish skills/git/commit)"
assert_contains "publish output should indicate validation passed" "$publish_output" "validation passed"

echo "[smoke] registry list"
registry_output="$(run_and_capture "skill registry list should run" "${CLI[@]}" registry list)"
assert_contains "registry list should contain official" "$registry_output" "official"


echo "[smoke] info git/commit"
info_output="$(run_and_capture "skill info git/commit should run" "${CLI[@]}" info git/commit)"
assert_contains "skill info should show trigger" "$info_output" "/commit"

echo "[smoke] review skills/git/commit"
review_output="$(run_and_capture "skill review should run" "${CLI[@]}" review skills/git/commit)"
assert_contains "skill review should show score" "$review_output" "/ 10"

echo "[smoke] run git/commit --dry-run"
run_output="$(run_and_capture "skill run --dry-run should work" "${CLI[@]}" run git/commit --dry-run)"
assert_contains "run dry-run should show header" "$run_output" "Dry Run"
assert_contains "run dry-run should show limits" "$run_output" "Limits:"

echo "[smoke] run --help"
run_and_capture "skill run --help should work" "${CLI[@]}" run --help >/dev/null

echo "[smoke] uninstall git/commit"
uninstall_output="$(run_and_capture "skill uninstall git/commit should succeed" "${CLI[@]}" uninstall git/commit)"
assert_contains "skill uninstall output" "$uninstall_output" "Uninstalled git/commit"

echo "[smoke] install with namespace"
ns_output="$(run_and_capture "skill install with namespace should succeed" "${CLI[@]}" install git/commit --namespace team-private)"
assert_contains "namespace install output" "$ns_output" "Installed git/commit"

echo "[smoke] uninstall git/commit (namespace cleanup)"
run_and_capture "uninstall namespace skill" "${CLI[@]}" uninstall git/commit >/dev/null

echo "[smoke] evaluate skills/git/commit"
eval_output="$(run_and_capture "skill evaluate should run" "${CLI[@]}" evaluate skills/git/commit)"
assert_contains "evaluate should show score" "$eval_output" "/ 10"
assert_contains "evaluate should show skill name" "$eval_output" "git/commit"

echo "[smoke] install release/pipeline"
pipeline_install="$(run_and_capture "install pipeline should succeed" "${CLI[@]}" install release/pipeline)"
assert_contains "pipeline install output" "$pipeline_install" "Installed release/pipeline"

echo "[smoke] run release/pipeline --dry-run"
pipeline_run="$(run_and_capture "pipeline dry-run should work" "${CLI[@]}" run release/pipeline --dry-run)"
assert_contains "pipeline should show Pipeline label" "$pipeline_run" "Pipeline"

echo "[smoke] uninstall release/pipeline"
run_and_capture "uninstall pipeline" "${CLI[@]}" uninstall release/pipeline >/dev/null

echo "[smoke] search release"
search_release="$(run_and_capture "search release should find pipeline" "${CLI[@]}" search release)"
assert_contains "search should find pipeline" "$search_release" "release/pipeline"

echo "smoke test passed"
