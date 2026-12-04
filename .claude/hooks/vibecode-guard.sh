#!/usr/bin/env bash
# PostToolUse hook for Edit|Write. Checks the file just edited under web/ for vibe-coded signs
# (rules in scripts/vibecode/rules.mjs, plain words in docs/vibecode-guard.md).
#
# Exit 2 with the findings on stderr: Claude Code shows them to Claude, which fixes them at once
# (the edit itself has already happened). Exit 0 and silent: nothing found, or the file is not
# web/ UI source. When the check cannot run (no node, unreadable input, the script broke) it
# warns the user and lets the edit stand: this is a quality guard, not a security guard.
# Written for bash 3.2 (macOS /bin/bash).

PROJ=${CLAUDE_PROJECT_DIR:-$PWD}
CLI=$PROJ/scripts/vibecode/cli.mjs

warn_open() {
  local m="vibecode-guard could not check this edit: $1. Edit allowed without checking."
  m=${m//\\/\\\\}; m=${m//\"/\\\"}
  printf '{"systemMessage":"%s"}\n' "$m"
  exit 0
}

INPUT=$(cat)
FILE=''; PARSED=0
if command -v jq >/dev/null 2>&1; then
  FILE=$(printf '%s' "$INPUT" | jq -er '.tool_input.file_path // ""' 2>/dev/null) && PARSED=1
elif command -v python3 >/dev/null 2>&1; then
  FILE=$(printf '%s' "$INPUT" | python3 -I -c 'import json,sys
d=json.load(sys.stdin)
sys.stdout.write((d.get("tool_input") or {}).get("file_path") or "")' 2>/dev/null) && PARSED=1
else
  # No JSON parser: take the first "file_path" string if it has no escapes in it.
  case $INPUT in
    *'"file_path"'*)
      rest=${INPUT#*\"file_path\"}; rest=${rest#*\"}; FILE=${rest%%\"*}
      case $FILE in *\\*) FILE='' ;; *) PARSED=1 ;; esac ;;
  esac
fi
[ "$PARSED" = 1 ] || warn_open "could not read the hook input"
[ -n "$FILE" ] || exit 0

# Only UI source under this project's web/ folder.
case $FILE in /*) ;; *) FILE=$PROJ/$FILE ;; esac
case $FILE in
  *.tsx|*.ts|*.jsx|*.js|*.mjs|*.cjs|*.css|*.svg) ;;
  *) exit 0 ;;
esac
[ -f "$FILE" ] || exit 0
REAL_PROJ=$(cd "$PROJ" 2>/dev/null && pwd -P) || exit 0
REAL_DIR=$(cd "$(dirname "$FILE")" 2>/dev/null && pwd -P) || exit 0
case $REAL_DIR/ in "$REAL_PROJ"/web/*) ;; *) exit 0 ;; esac

command -v node >/dev/null 2>&1 || warn_open "node is not installed"
[ -f "$CLI" ] || warn_open "scripts/vibecode/cli.mjs is missing"

ERR=$(node "$CLI" --file "$REAL_DIR/$(basename "$FILE")" 2>&1 >/dev/null); rc=$?
case $rc in
  0) exit 0 ;;
  2) printf '%s\nFix these in the file now. If one is a false alarm, say so in your report rather than working around the check.\n' "$ERR" >&2; exit 2 ;;
  *) warn_open "the check failed (exit $rc): $(printf '%s' "$ERR" | head -c 300)" ;;
esac
