#!/bin/sh
# Runs the Impeccable design detector hook (SessionStart, PostToolUse on
# Edit|Write, Stop) for sessions that would otherwise miss it.
#
# The Impeccable skill lives in .claude/skills/impeccable, which git ignores,
# so it exists only in the main checkout. `impeccable hooks on` wires the hook
# into .claude/settings.local.json with a path under $CLAUDE_PROJECT_DIR, which
# does nothing in a worktree session. This wrapper:
#   1. does nothing when this project has its own launcher and its own
#      settings.local.json already wires it (that hook runs; no double run);
#   2. runs this project's launcher when it exists but is not wired;
#   3. otherwise runs the main checkout's launcher, found through git;
#   4. otherwise does nothing.
# It never edits the skill. A missing launcher is normal, so it stays silent.

rel=.claude/skills/impeccable/scripts/impeccable
proj=${CLAUDE_PROJECT_DIR:-$PWD}

if [ -x "$proj/$rel" ]; then
  if grep -q "skills/impeccable/scripts/impeccable" "$proj/.claude/settings.local.json" 2>/dev/null; then
    exit 0
  fi
  exec "$proj/$rel" hook
fi

common=$(git -C "$proj" rev-parse --path-format=absolute --git-common-dir 2>/dev/null) || exit 0
case $common in
  */.git) main=${common%/.git} ;;
  *) exit 0 ;;
esac
[ -x "$main/$rel" ] || exit 0
exec "$main/$rel" hook
